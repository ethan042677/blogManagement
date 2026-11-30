<template>
    <div class="upload-gallery">
        <input ref="fileInput" class="upload-input" type="file" accept="image/jpeg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif" multiple @change="upload">
        <button class="upload-trigger" type="button" @click="fileInput?.click()">
            <IconPlusOutline />
            上传本地图片
        </button>
        <div class="upload-gallery-photos">
            <div class="upload-gallery-photos-item" v-for="item in photos" :key="item.id">
                <!-- 摄影图库的照片 -->
                <img :src="resolveAssetUrl(item.url)" :alt="item.fileName">
                <IconStarFill class="upload-gallery-photos-item-star" v-show="item.url === cover"/>
                <yk-space size="ss">
                    <!-- 点击将图片设置为封面，显示小星星图标 -->
                    <p class="upload-gallery-photos-item-tool" v-show="item.url !== cover" @click="changeCover(item.url)">设为封面</p>
                    <!-- 删除图标 -->
                    <IconDeleteOutline class="upload-gallery-photos-item-delete" @click="deletePhoto(item)"/>
                </yk-space>
            </div>
        </div>
    </div>
</template>

<script lang="ts" setup>
import { getCurrentInstance, ref } from 'vue'
import { fileApi } from '../../api'
import type { FileData } from '../../utils/interface'
import { resolveAssetUrl } from '../../utils/request'
import { isImage } from '../../utils/judgePdf'

const proxy:any = getCurrentInstance()?.proxy
// 通知父组件照片列表和封面变化
const emits = defineEmits<{
    change: [photos: FileData[]]
    coverChange: [cover: string]
}>()
// 隐藏的文件选择框
const fileInput = ref<HTMLInputElement>()
// 当前新建图库的照片列表
const photos = ref<FileData[]>([])
// 当前选中的封面地址
const cover = ref('')

// 把照片列表和封面同步给父组件
const notify = () => {
    emits('change', photos.value)
    emits('coverChange', cover.value)
}

// 将本次上传成功的图片追加到当前图库
const upload = async (event: Event) => {
    const input = event.target as HTMLInputElement
    const files = Array.from(input.files || [])
    if (!files.length) return;
    try {
        const uploaded = await fileApi.upload(files)
        photos.value = [...photos.value, ...uploaded.filter(isImage)]
        if (!cover.value) {
            cover.value = photos.value[0]?.url || ''
        }
        notify()
        proxy.$message({ type: 'primary', message: '图片上传成功' })
    } catch (error) {
        proxy.$message({ type: 'danger', message: error instanceof Error ? error.message : '上传失败' })
    } finally {
        input.value = ''
    }
}

// 设置封面：保存图片地址并通知父组件
const changeCover = (url:string) => {
    cover.value = url
    notify()
}

// 删除图片：同时删除数据库记录和本地文件
const deletePhoto = async (file:FileData) => {
    try {
        await fileApi.delete(file.id)
        photos.value = photos.value.filter((item) => item.id !== file.id)
        if (cover.value === file.url) {
            cover.value = photos.value[0]?.url || ''
        }
        notify()
        proxy.$message({ type: 'primary', message: '删除成功' })
    } catch (error) {
        proxy.$message({ type: 'danger', message: error instanceof Error ? error.message : '删除失败' })
    }
}
</script>

<style lang="less" scoped>
.upload-input {
    display: none;
}

.upload-trigger {
    width: 100%;
    height: 120px;
    border: 1px dashed @pcolor-3;
    border-radius: @radius-m;
    background: @pcolor-1;
    color: @pcolor;
    font: inherit;
    cursor: pointer;
}

.upload-gallery{
    background: @bg-color-l;
    border-radius: @radius-m;
    padding: @space-xl;
    width: 100%;

    &-photos{
        width: 100%;
        column-count: 3;
        column-gap: @space-xl;
        padding-top: 32px;

        &-item{
            position: relative;
            margin-bottom: @space-xl;
            border-radius: @radius-m;
            overflow: hidden;
            line-height: 0;

            img{
                width: 100%;
            }
            &-star{
                position: absolute;
                left: @space-l;
                top: @space-l;
                width: 24px;
                height: 24px;
                color: @wcolor;
            }
            .yk-space{
                position: absolute;
                top: @space-l;
                right: @space-l;
            }
            &-tool{
                line-height: 32px;
                border-radius: @radius-m;
                background: rgba(255, 255, 255, 0.86);
                padding: 0 @space-m;
                color: @pcolor;
                cursor: pointer;
            }
            &-delete{
                width: 32px;
                height: 32px;
                border-radius: @radius-m;
                background: rgba(255, 255, 255, 0.86);
                padding: 9px;
                color: @gray;
                cursor: pointer;
            }
        }
    }
}
</style>
