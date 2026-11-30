const path = require('path')
const crypto = require('crypto')
const sharp = require('sharp')
const FileType = require('file-type')
const { Op } = require('sequelize')
const formatDate = require('./formatDate')

const config = require('../config/default')
const {
    LocalFile,
    Category,
    Article,
} = require('../models/sequelize')

const {
    createPresignedPut,
    headObject,
    getObject,
    putBuffer,
    deleteObject,
    publicUrl,
} = require('../storage/rustfs')

const MIME_EXTENSION = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'application/pdf': 'pdf',
}

// 文章图片的临时对象路径携带 articleId。处理完成后据此把转码结果写入
// public/articles/{articleId}/images，从而和公共素材库使用不同前缀。
function articleIdFromStagingKey(key) {
    const match = String(key || '').match(/^staging\/articles\/(\d+)\//)
    return match ? Number(match[1]) : null
}
//预设三个宽度
const IMAGE_WIDTHS = [480, 1280, 1920]
//报错
function httpError(status, message) {
    const error = new Error(message)
    error.status = status
    return error
}
//日期
function monthPath() {
    const now = new Date()
    const month = String(now.getUTCMonth() + 1).padStart(2, '0')
    return `${now.getUTCFullYear()}-${month}`
}
//文件返回格式
function parseVariants(variants) {
    //variants不存在时
    if(!variants) return []
    //如果variants已经是数组，直接返回variants
    if(Array.isArray(variants)) return variants;
    //variants存在，并且不是数组
    try {
        const parsed = JSON.parse(variants)
        // 如果是json，直接返回，如果不是json，返回空数组
        return Array.isArray(parsed) ? parsed : []
    } catch (error) {
        //解析失败（可能并不是json字符串,或者类json格式）
        return []
    }
}
// 将Sequelize 实例统一成普通对象
function serializeFile(file){
    // 如果file是sequelize实例
    const data = typeof file.toJSON === 'function' ? file.toJSON() : {...file}
    data.variants = parseVariants(data.variants).map(variant => {
        return {
            ...variant,
            //有key,说明已经存入RustFS中，拼接成前端可访问的url
            url:variant.key ? publicUrl(variant.key) : ''
        }
    })
    return data
}

const MAX_COVER_BYTES = 2 * 1024 * 1024

function stagingCoverKey(key) {
    return path.posix.join(path.posix.dirname(key), 'cover.webp')
}

function storageKeys(file) {
    const key = file.storageKey
    if (!key) return []
    if (key.startsWith('staging/') && file.mimeType === 'application/pdf') {
        return [key, stagingCoverKey(key)]
    }
    return [key]
}

//生成预签名URL
async function presignUpload(body) {
    //获取文件名
    const originalName = path.basename(String(body.fileName||''))
    const mimeType = String(body.mimeType || '').toLowerCase()
    const size = Number(body.size)
    const categoryId = Number(body.categoryId)
    // usage=article 表示该文件从文章编辑器上传。这个标记只用于生成对象路径，
    // 不新增数据库列；现有 local_file.storage_key 已经足以记录资源归属。
    const articleScoped = body.usage === 'article'
    const articleId = Number(body.articleId)
    //文件实际扩展名
    const extension = MIME_EXTENSION[mimeType]

    if(!originalName) throw httpError(400,'文件名不能为空')
    if(!extension) throw httpError(400,'只允许上传PDF和图片')
    if(!Number.isInteger(size) || size < 0) throw httpError(400,'文件大小不合法')
    if(size > config.rustfs.MAX_FILE_SIZE) throw httpError(400,'文件大小超过限制')
    if(articleScoped){
        // 文章只保存 Markdown，图片作为独立资源引用，不接受 PDF。
        if(extension === 'pdf') throw httpError(400,'文章只允许上传图片，不支持 PDF')
        if(!Number.isInteger(articleId) || articleId <= 0) throw httpError(400,'文章编号不合法')
        const article = await Article.findOne({
            where: { id: articleId, classify: 0 },
            attributes: ['id'],
        })
        if(!article) throw httpError(400,'文章不存在')
    }
    if (extension === 'pdf' && (!Number.isSafeInteger(body.coverSize) ||
        body.coverSize <= 0 || body.coverSize > MAX_COVER_BYTES)) {
        throw httpError(400, 'PDF 封面大小不合法')
    }
    if(Number.isInteger(categoryId) && categoryId >= 0){
        const category = await Category.findByPk(categoryId)
        if(!category) throw httpError(400,'文件分类不存在')
    }

    //解析路径
    const parsed = path.parse(originalName)
    //生成文件路径
    // 两个前缀必须在 staging 阶段就区分，异步处理时才能把转码结果写回正确位置。
    const storageKey = articleScoped
        ? `staging/articles/${articleId}/${crypto.randomUUID()}/original.${extension}`
        : `staging/${monthPath()}/${crypto.randomUUID()}/original.${extension}`
    // 在数据表中建立存储记录
    const file = await LocalFile.create({
        url: '',                          // NOT NULL 约束，pending 占位
        fileName: parsed.name.slice(0, 100),
        format: extension,
        categoryId: !articleScoped && categoryId >= 0 ? categoryId : null,
        moment: formatDate(), // 字符串
        storageBucket: config.rustfs.BUCKET,
        storageKey,
        mimeType,
        sizeBytes: size,
        status: 'pending',
        etag: null,
        variants: null,
        errorMessage: null,
        updatedAt: new Date(),            // Date 对象
    })

    // 生成临时URL签名
    try {
        const uploadUrl = await createPresignedPut({ key: storageKey, mimeType, size })
        return {
            id: file.id,
            method: 'PUT',
            url: uploadUrl,
            ...(extension === 'pdf' && { coverUrl: await createPresignedPut({
                key: stagingCoverKey(storageKey), mimeType: 'image/webp', size: body.coverSize,
            }) }),
            headers: { 'Content-Type': mimeType },
            expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        }
    } catch (error) {
        await file.destroy().catch(() => {})
        throw error
    }
}

//浏览器完成上传后，确认是否真的存入RustFS
async function confirmUpload (id){
    //查ID
    const fileId = Number(id)
    if(!Number.isInteger(fileId)) throw httpError(400,"文件ID不合法")
    //查记录
    const file = await LocalFile.findByPk(fileId)
    if(!file) throw httpError(400,'上传记录不存在')
    //状态幂等分支，提前返回
    if(file.status === 'ready'){
        return {
            id:file.id,
            status:file.status,
            file:serializeFile(file)
        }
    }
    //处理中
    if(file.status === 'processing'){
        return {
            id:file.id,
            status:file.status,
            file:null
        }
    }
    //上传失败
    if(file.status === 'failed'){
        throw httpError(409, file.errorMessage || '上传失败')
    }

    //headObject 校验元信息
    let head;
    try {
        head = await headObject(file.storageKey) 
    } catch (error) {
        throw httpError(409, 'RustFS 中尚未找到上传文件')
    }
    //文件大小校验
    if(Number(head.ContentLength) !== Number(file.sizeBytes)){
        file.status = 'failed'
        file.errorMessage = '文件大小与声明不一致'
        file.updatedAt = new Date()
        await file.save()//写入数据库
        await Promise.all(storageKeys(file).map(deleteObject))
        throw httpError(400,file.errorMessage)
    }
    //文件扩展名校验
    const actualMime = String(head.ContentType || '').split(';')[0].toLowerCase()
    if(actualMime && actualMime !== file.mimeType){
        file.status = 'failed'
        file.errorMessage = '文件扩展与声明不一致'
        file.updatedAt = new Date()
        await file.save()//写入数据库
        await Promise.all(storageKeys(file).map(deleteObject))
        throw httpError(400,file.errorMessage)
    }
    // ？处理并发抢占文件处理权
    const [affected] = await LocalFile.update(
        { status: 'processing', etag: head.ETag || null, updatedAt: new Date() },
        { where: { id: fileId, status: 'pending' } }
    )
    if (affected === 0) {
        const latest = await LocalFile.findByPk(fileId)
        return { id: latest.id, status: latest.status, file: latest.status === 'ready' ? serializeFile(latest) : null }
    }
    //入队
    enqueueProcessing(fileId)

    return {
        id: file.id,
        status: 'processing',
        file: null,
    }
}
// 查询处理状态
async function getUploadStatus(id) {
    const fileId = Number(id)
    if (!Number.isInteger(fileId)) throw httpError(400, '文件 ID 不合法')
    const file = await LocalFile.findByPk(fileId)
    if (!file) throw httpError(404, '上传记录不存在')
    return {
        id: file.id,
        status: file.status,
        errorMessage: file.errorMessage,
        file: file.status === 'ready' ? serializeFile(file) : null
    }
}
//处理PDF
async function savePdf(file, buffer, createdKeys) {
    // 文章作用域在预签名阶段已经拒绝 PDF；这里再检查一次，防止旧签名或异常请求绕过。
    if(articleIdFromStagingKey(file.storageKey)){
        throw new Error('文章只允许上传图片，不支持 PDF')
    }
    //路径
    const directory = `public/files/${monthPath()}/${file.id}`
    const key = `${directory}/original.pdf`
    const coverKey = `${directory}/cover.webp`
    const response = await getObject(stagingCoverKey(file.storageKey))
    if (!response.ContentLength || response.ContentLength > MAX_COVER_BYTES) {
        response.Body.destroy()
        throw new Error('PDF 封面大小不合法')
    }
    const cover = await streamToBuffer(response.Body)
    const { format, width, height } = await sharp(cover).metadata()
    if (format !== 'webp' || !width || !height || Math.max(width, height) !== 640) {
        throw new Error('PDF 封面格式或尺寸不合法')
    }
    // 回写服务端
    const result = await putBuffer({
        key,
        body:buffer,
        contentType:'application/pdf'
    })
    createdKeys.push(key)
    await putBuffer({ key: coverKey, body: cover, contentType: 'image/webp' })
    createdKeys.push(coverKey)
    //修改内存中的file,最后在processFile()中统一处理
    file.url = publicUrl(key)
    file.storageKey = key
    file.format = 'pdf'
    file.mimeType = 'application/pdf'
    file.sizeBytes = buffer.length
    file.variants = [{
        name: 'cover', key: coverKey, mimeType: 'image/webp',
        width, height, sizeBytes: cover.length,
    }]
    file.etag = result.ETag || null
}
//图片转webp格式，减小存储开销
async function saveImage (file,buffer,detectedMime) {
    if(detectedMime !== file.mimeType) throw new Error('图片实际类型与声明类型不符')
    //解码，返回图片大小,宽高等格式信息
    const metadata = await sharp(buffer,{
        limitInputPixels: 100_000_000,
    }).metadata()
    if(!metadata.width || !metadata.height) throw new Error('无法读取图片尺寸')
    //过滤掉预设宽度数组中比实际大的宽度值，并保存当前宽度值，去重得到新的宽度数组并排序
    const widths = [
                        ...new Set([
                            ...IMAGE_WIDTHS.filter(width => width < metadata.width),
                            metadata.width
                        ])
                ].sort((a,b) => a - b)
    //收集变体，方便读取不同尺寸的图片
    const variants = [];
    //记录已经写入的key
    const createdKeys = [];
    // staging key 是识别文章归属的唯一依据；在 processFile 删除它之前读取一次。
    const articleId = articleIdFromStagingKey(file.storageKey)
    try {
        //逐宽度转码
        for(const width of widths){
            const output = await sharp(buffer)
                .rotate()
                .resize({ width, withoutEnlargement: true })
                .webp({ quality: 82 })
                .toBuffer({ resolveWithObject: true })

            //生成路径
            const key = articleId
                ? `public/articles/${articleId}/images/${file.id}/${width}.webp`
                : `public/images/${monthPath()}/${file.id}/${width}.webp`
            //写入服务器
            const result = await putBuffer({
                    key,
                    body: output.data,
                    contentType: 'image/webp',
                })
            //记录
            createdKeys.push(key)
            //以供判断
            function variantName(width, originalWidth) {
                if (width === originalWidth) return 'original'
                if (width <= 480) return 'thumb'
                if (width <= 1280) return 'medium'
                return 'large'
            }
            //收集变体
            variants.push({
                    name: variantName(width,metadata.width),
                    key,
                    mimeType: 'image/webp',
                    width: output.info.width,
                    height: output.info.height,
                    sizeBytes: output.data.length,
                    etag: result.ETag || null,
                })
        }
    } catch (error) {
        //失败则清除
        await Promise.allSettled(createdKeys.map((key) => deleteObject(key)))
        throw error
    }
    //优先取原大，没有就取最大尺寸，实际有BUG，但是不影响前端取
    const canonical = variants.find((item) => item.name === 'medium') || variants[variants.length - 1]
    //写入内存中的file,即更新数据库记录
    file.url = publicUrl(canonical.key)
    file.storageKey = canonical.key
    file.format = 'webp'
    file.mimeType = 'image/webp'
    file.sizeBytes = canonical.sizeBytes
    file.etag = canonical.etag || null
    file.variants = variants
    //返回所有写入的key
    return createdKeys
}

//将可读流拼成buffer
async function streamToBuffer(stream) {
    const chucks = []
    try{
        for await (const chuck of stream){
            chucks.push(chuck)
        }
        //合并为一个新Buffer
        return Buffer.concat(chucks)
    }finally{
        //无论成功和失败都销毁stream，释放内存
        stream.destroy?.()
    }
}

/**
 * 读staging -> 校验 -> 转存 -> 标记 -> 删staging
 * @param {*} fileId 
 */
async function processFile(fileId) {
    //读指定file，不存在或者状态为ready直接返回
    const file = await LocalFile.findByPk(fileId)
    if(!file || file.status === 'ready') return ;
    
    const temporaryKeys = storageKeys(file)
    const stagingKey = file.storageKey//暂存区对象的key，即待处理文件
    const createdKeys = []//回滚清单，以备失败时精准清除

    try {
        if(!stagingKey) throw new Error('缺少 staging storageKey')
        //读取指定对象，判断流大小，合规再转buffer
        const response = await getObject(stagingKey)
        if(Number(response.ContentLength) > config.rustfs.MAX_FILE_SIZE) throw new Error('文件超出大小限制')
        
        const buffer = await streamToBuffer(response.Body)
        //双重检验，防止篡改文件大小
        if(buffer.length > config.rustfs.MAX_FILE_SIZE) throw new Error('文件超出大小限制')
        //使用file-type匹配真实文件格式
        const detected = await FileType.fromBuffer(buffer)
        if(!detected) throw new Error('无法识别真实类型')
        
        const ALLOWED_MIME = new Set(
            ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/avif',]
        )
        if(!ALLOWED_MIME.has(detected.mime)) throw new Error('只能上传指定格式的文件')
        //分流转存
        if (detected.mime !== file.mimeType) throw new Error('文件实际类型与声明不符')
        if(detected.mime === 'application/pdf'){
            await savePdf(file, buffer, createdKeys)
        }else{
            createdKeys.push(...await saveImage(file,buffer,detected.mime))
        }
        //提交成功
        file.status = 'ready'
        file.errorMessage = null
        file.updatedAt = new Date()

        await file.save()
    } catch (error) {
        await Promise.allSettled(createdKeys.map(deleteObject))
        //提交失败
        file.status = 'failed'
        file.errorMessage = String(error.message).slice(0, 1000)
        file.updatedAt = new Date()
        //错误信息写入LocalFile
        await file.save().catch((err) => {
            console.error('[processFile] 置 failed 保存失败', fileId, err.message)
        })
        throw error
    } finally {
        await Promise.all(temporaryKeys.map(key => deleteObject(key).catch(err => {
            console.error('[processFile] 删 staging 失败', key, err.message)
        })))
    }
}
//.then()立即执行
let processingChain = Promise.resolve()
//处理队列
function enqueueProcessing (fileId) {
    processingChain = processingChain.then(() => processFile(fileId)).catch(error => {
        console.error(`文件处理失败 ${fileId}:`, error.message)
    })
}
//服务重启时：查询processing的记录，重新入队
async function recoverProcessingFiles() {
    const files = await LocalFile.findAll({
        where: { status: 'processing' },
        attributes: ['id'],
    })
    files.forEach(file => {
        enqueueProcessing(file.id)
    })
}

// 删除文章时仅清理该文章前缀下的图片，不会误删公共素材库或其他文章资源。
// local_file 仍保留原表结构，删除后需要同步移除这些上传记录，避免孤儿行。
async function deleteArticleFiles(articleId) {
    const normalizedId = Number(articleId)
    if (!Number.isInteger(normalizedId) || normalizedId <= 0) return
    const files = await LocalFile.findAll({
        where: {
            [Op.or]: [
                { storageKey: { [Op.like]: `staging/articles/${normalizedId}/%` } },
                { storageKey: { [Op.like]: `public/articles/${normalizedId}/%` } },
            ],
        },
    })
    if (!files.length) return
    await deleteStoredFiles(files)
    await LocalFile.destroy({ where: { id: { [Op.in]: files.map((file) => file.id) } } })
}
//批量清理函数
async function deleteStoredFiles(files) {
    //待清理集合
    const keys = new Set()
    for(const file of files){
        storageKeys(file).forEach(key => keys.add(key))
        for(const variant of parseVariants(file.variants)){
                if(variant.key){
                    keys.add(variant.key)
                }
        }
    }
    await Promise.all(
        [...keys].map(key => deleteObject(key))
    )
}

module.exports = {
    presignUpload,
    confirmUpload,
    getUploadStatus,
    recoverProcessingFiles,
    serializeFile,
    deleteStoredFiles,
    deleteArticleFiles,
}
