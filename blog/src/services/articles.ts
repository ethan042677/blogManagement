import { Err, Ok, safeRun, type Result } from 'ropt-ts'
import { publicApi, type FeedQuery } from '../api/public'
import type { ArticleDetail, ArticleSummary, Category, Paginated } from '../types/public'
import { addHeadingIds, sanitizeRichText, type ArticleHeading } from '../utils/richText'

/**
 * 文章业务对外暴露的错误类型。
 * validation：请求前发现参数不合法；request：公开接口抛错或 Promise 被拒绝；
 * content：请求成功，但正文清洗或标题解析失败。
 * kind 用于区分错误来源，message 供页面直接展示。
 */
export interface ArticleError {
  kind: 'validation' | 'request' | 'content'
  message: string
}

/** 详情页所需的完整结果，保证文章、渲染正文和目录来自同一次处理。 */
export interface PreparedArticle {
  // 保留原始详情对象及字段，兼容既有阅读组件和文章动作的入参。
  article: ArticleDetail
  // 页面用于 v-html 的处理后内容，与原始 article.content 分开保存。
  html: string
  // 目录与 html 中的标题 ID 一一对应，页面无需再次解析正文。
  headings: ArticleHeading[]
}

// ID、页码、每页数量都要求正的安全整数，排除 NaN、Infinity、小数及精度溢出。
function isPositiveInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0
}

/** 用 Err 表达预期的参数错误，让无效 ID 在网络请求前就结束流程。 */
function validateId(id: number): Result<number, ArticleError> {
  return isPositiveInteger(id)
    ? Ok(id)
    : Err({ kind: 'validation', message: '文章 ID 无效' })
}

/** 校验列表查询并补齐默认值；返回规范化参数，避免调用方各自处理。 */
function validateQuery(query: FeedQuery): Result<FeedQuery, ArticleError> {
  const { page = 1, pageSize = 8, categoryId = null } = query
  // null 表示全部分类；指定分类时，分类 ID 也必须是正的安全整数。
  if (!isPositiveInteger(page) || !isPositiveInteger(pageSize)
    || (categoryId !== null && !isPositiveInteger(categoryId))) {
    return Err({ kind: 'validation', message: '文章查询参数无效' })
  }
  // 空搜索词转换为 undefined，交给 Axios 按未指定搜索条件发出请求。
  return Ok({ page, pageSize, categoryId, search: query.search?.trim() || undefined })
}

/**
 * 将现有 publicApi 的异常约定适配成文章模块使用的 Result。
 * 接收尚未执行的函数，而非已创建的 Promise，使 safeRun 同时覆盖调用时抛错和异步拒绝。
 * 不改动公共 HTTP/API 的返回类型，其他模块仍按原有方式调用它们。
 */
async function request<T>(run: () => Promise<T>, fallback: string): Promise<Result<T, ArticleError>> {
  const result = await safeRun(run)
  // safeRun 的错误为 unknown：优先保留已有 Error 文案，其他异常值使用业务兜底提示。
  // 当前公共拦截器只保留错误消息，因此这里不根据已丢失的 HTTP 状态细分错误。
  return result.ok ? Ok(result.data) : Err({
    kind: 'request',
    message: result.error instanceof Error && result.error.message ? result.error.message : fallback,
  })
}

/** 在服务层完成正文处理，使 Vue composable 只负责提交状态。 */
function prepareArticle(article: ArticleDetail): Result<PreparedArticle, ArticleError> {
  // ropt-ts 的 map/andThen 不捕获回调异常；同步 DOM 操作仍需显式 safeRun。
  const result = safeRun(() => {
    const clean = sanitizeRichText(article.content)
    // 摘要也来自外部数据，拼成 HTML 后同样需要清洗，不能直接作为安全回退内容。
    const fallback = sanitizeRichText(`<p>${article.introduction || '这篇文章还没有正文。'}</p>`)
    // 先确定最终正文，再统一补标题 ID、生成目录，避免目录与实际渲染内容不一致。
    const processed = addHeadingIds(clean || fallback)
    return { article, html: processed.html, headings: processed.headings }
  })
  return result.ok ? Ok(result.data) : Err({ kind: 'content', message: '文章正文处理失败' })
}

/** 仅封装文章列表、分类和详情读取；点赞、评论等业务继续使用原有实现。 */
export const articleService = {
  async list(query: FeedQuery): Promise<Result<Paginated<ArticleSummary>, ArticleError>> {
    const validated = validateQuery(query)
    // 重建 Err 以切换成功值的泛型：校验的成功值是 FeedQuery，本方法则是分页数据。
    // 直接返回 validated 会保留其 Result 方法签名，产生不兼容的成功类型。
    if (!validated.ok) return Err(validated.error)
    return request(() => publicApi.articles(validated.data), '文章加载失败')
  },

  categories(): Promise<Result<Category[], ArticleError>> {
    // classify=0 只查询文章分类；是否降级为空列表由页面状态层决定。
    return request(() => publicApi.categories(0), '分类加载失败')
  },

  async detail(id: number): Promise<Result<PreparedArticle, ArticleError>> {
    const validated = validateId(id)
    if (!validated.ok) return Err(validated.error)
    const result = await request(() => publicApi.article(validated.data), '文章加载失败')
    // 异步请求先 await，再用同步 andThen 串联正文处理。
    // 请求为 Err 时短路返回原错误，只有 Ok 才会进入 prepareArticle。
    return result.andThen(prepareArticle)
  },
}
