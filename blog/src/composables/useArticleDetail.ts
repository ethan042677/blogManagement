import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import type { Option } from 'ropt-ts'
import { articleService } from '../services/articles'
import type { ArticleDetail } from '../types/public'
import type { ArticleHeading } from '../utils/richText'

/**
 * 将文章详情服务结果接入 Vue 页面状态。
 * 参数校验、请求及正文处理交给 articleService；这里处理路由变化、加载和响应时序。
 * 返回字段沿用既有接口，阅读组件、目录和文章动作无需因服务层重构而调整。
 */
export function useArticleDetail() {
  const route = useRoute()
  // 非单个字符串的路由参数按无效 ID 处理；转换后的 NaN、0、小数等由服务层统一校验。
  const articleId = computed(() => typeof route.params.id === 'string' ? Number(route.params.id) : NaN)
  const loading = ref(true)
  const error = ref('')
  // Option<T> 是 T | null 的空值约定，没有额外包装对象。
  // null 只表示当前没有可用文章；加载中与失败分别由 loading、error 区分。
  const article = ref<Option<ArticleDetail>>(null)
  const headings = ref<ArticleHeading[]>([])
  const renderedContent = ref('')
  // 多次加载可能并行返回，序号确保只有最后一次请求有权更新页面。
  let requestId = 0
  let disposed = false

  /** 首次进入、切换 ID 和手动重试共用同一条加载路径。 */
  async function loadArticle(): Promise<void> {
    if (disposed) return
    const current = ++requestId
    loading.value = true
    error.value = ''
    // 同时清空文章、正文和目录，防止新路由下残留上一篇的内容或交互目标。
    article.value = null
    headings.value = []
    renderedContent.value = ''

    const result = await articleService.detail(articleId.value)
    // 旧请求即使成功或失败，也不能覆盖当前文章，更不能提前关闭新请求的 loading。
    if (disposed || current !== requestId) return
    if (result.ok) {
      // 三项数据来自同一次正文处理，保证渲染的标题 ID 与目录引用保持一致。
      article.value = result.data.article
      renderedContent.value = result.data.html
      headings.value = result.data.headings
    } else {
      // 无效 ID、接口失败、正文处理失败都由服务层返回明确的业务错误。
      error.value = result.error.message
    }
    loading.value = false
  }

  // 详情路由可能复用同一组件，不能只依赖 onMounted；ID 一变就让旧请求失效。
  watch(articleId, loadArticle, { flush: 'sync' })
  onMounted(loadArticle)
  // 不取消底层请求，仅阻止它在页面离开后继续提交响应。
  onBeforeUnmount(() => { disposed = true; requestId += 1 })

  return {
    article,
    articleId,
    error,
    headings,
    loading,
    renderedContent,
    // 保留原有重试入口，页面按钮无需了解服务层的 Result 处理细节。
    reload: loadArticle,
  }
}
