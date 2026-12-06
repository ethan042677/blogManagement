import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { articleService } from '../services/articles'
import type { ArticleSummary, Category } from '../types/public'

/**
 * 文章列表的页面状态与动作入口。
 * 服务层返回 Result，这里负责将结果转换为列表、加载状态和展示文案；
 * 视图只绑定这些响应式字段，不直接处理请求和分页推进。
 */
export function useArticles() {
  const route = useRoute()
  const router = useRouter()
  // 重置查询与追加分页分别使用加载标记，追加时可以保留已有文章。
  const loading = ref(true)
  const loadingMore = ref(false)
  const error = ref('')
  const articles = ref<ArticleSummary[]>([])
  const categories = ref<Category[]>([])
  // null 对应“全部”；search 是输入框草稿，不会在每次输入时直接触发请求。
  const activeCategory = ref<number | null>(null)
  const search = ref(String(route.query.search || ''))
  const count = ref(0)
  // page 只记录已成功提交的页码；0 表示当前筛选条件下还没有成功加载第一页。
  const page = ref(0)
  const pageSize = 8
  // 第一页成功且已加载条数小于服务端总数时，才允许继续分页。
  const hasMore = computed(() => page.value > 0 && articles.value.length < count.value)
  // 分页沿用已提交的搜索词，避免用户编辑输入框后，下一页混入另一组查询结果。
  let submittedSearch = search.value.trim()
  // 每次发起有效请求都递增序号；只有最新序号的响应可以提交状态。
  let requestId = 0
  // 卸载不会取消网络请求，通过此标记阻止响应继续回写页面状态。
  let disposed = false

  /** reset=true 从第一页重查；false 在同一组筛选条件下追加下一页。 */
  async function load(reset = true): Promise<void> {
    // 追加请求需串行，且必须确实有下一页；重置请求可以打断旧查询的状态提交。
    if (disposed || (!reset && (loading.value || loadingMore.value || !hasMore.value))) return
    const current = ++requestId
    // 先计算待请求页码，成功后才写入 page；失败重试仍会请求同一页。
    const nextPage = reset ? 1 : page.value + 1
    if (reset) {
      // 筛选或搜索变化后清空旧结果，避免展示或追加上一组条件的数据。
      loading.value = true
      loadingMore.value = false
      articles.value = []
      count.value = 0
      page.value = 0
    } else {
      // 追加时保留 articles、count 和 page，失败后读者仍能浏览已有文章并重试。
      loadingMore.value = true
    }
    error.value = ''

    const result = await articleService.list({
      page: nextPage,
      pageSize,
      categoryId: activeCategory.value,
      search: submittedSearch,
    })
    // 等待期间可能发生筛选、搜索或卸载；旧响应的数据、错误和 loading 都不能提交。
    // 这里忽略旧响应而非取消请求；尤其不能让旧请求提前结束新请求的加载状态。
    if (disposed || current !== requestId) return
    if (result.ok) {
      // 按 ok 判别字段收窄 Result 后，data 才是可用的分页结果。
      articles.value = reset ? result.data.list : [...articles.value, ...result.data.list]
      count.value = result.data.count
      page.value = nextPage
    } else {
      // 服务层已经完成异常转换，这里只消费业务错误并保留当前成功页码。
      error.value = result.error.message
    }
    loading.value = false
    loadingMore.value = false
  }

  /** 分类切换立即重查第一页，搜索条件仍使用已提交值。 */
  function chooseCategory(id: number | null): Promise<void> {
    activeCategory.value = id
    return load()
  }

  /** 搜索以 URL 为已提交状态来源，使刷新、分享及浏览器前进后退保持一致。 */
  async function applySearch(): Promise<void> {
    const value = search.value.trim()
    if (String(route.query.search || '') === value) {
      // URL 没有变化不会触发 watcher，因此重复提交同一搜索词时主动重新查询。
      submittedSearch = value
      await load()
    } else {
      // URL 变化后的请求统一交给 watcher，避免这里和 watcher 各发一次请求。
      // 清空输入时移除搜索参数；replace 不为每次搜索新增历史记录。
      await router.replace({ query: value ? { search: value } : {} })
    }
  }

  // 同时处理搜索提交和浏览器导航；同步执行可及时使旧请求失去提交资格。
  watch(() => route.query.search, (value) => {
    search.value = String(value || '')
    submittedSearch = search.value.trim()
    void load()
  }, { flush: 'sync' })

  /** 分类只影响筛选入口展示，失败时独立降级，不覆盖文章列表的错误状态。 */
  async function loadCategories(): Promise<void> {
    const result = await articleService.categories()
    if (!disposed) categories.value = result.ok ? result.data : []
  }

  onMounted(() => {
    // 两个请求独立启动，分类加载缓慢或失败都不会阻塞文章列表。
    void loadCategories()
    void load()
  })
  // 使未完成请求失效；watch 由 Vue 随组件卸载自动停止。
  onBeforeUnmount(() => { disposed = true; requestId += 1 })

  return {
    activeCategory, articles, categories, count, error, hasMore, loading,
    loadingMore, page, search, applySearch, chooseCategory,
    // 只暴露明确的页面动作，视图无需自行决定 reset 参数或修改页码。
    loadMore: () => load(false),
    reload: () => load(),
  }
}
