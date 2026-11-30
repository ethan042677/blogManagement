import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import { publicApi } from '../api/public'
import type { ArticleDetail } from '../types/public'
import { getVisitorId, hasLikedArticle, markArticleLiked } from '../utils/visitor'
import ClipboardJS from 'clipboard';


// 点赞、分享和评论定位属于读者动作，与文章加载状态分开维护。
export function useArticleActions(article: Ref<ArticleDetail | null>) {
  const liking = ref(false)
  const liked = ref(false)
  let shareClipboard: ClipboardJS | null = null

  // 详情页卸载时解绑分享按钮上的监听，避免残留。
  onBeforeUnmount(() => {
    shareClipboard?.destroy()
    shareClipboard = null
  })

  // 文章加载或切换后，按当前文章 ID 恢复按钮状态。
  watch(article, (value) => {
    liked.value = value ? hasLikedArticle(value.id) : false
  }, { immediate: true })

  async function likeArticle(): Promise<void> {
    if (!article.value || liking.value || liked.value) return
    liking.value = true
    try {
      const data = await publicApi.like(article.value.id, getVisitorId())
      // 接口成功返回后，用服务端结果更新数量、按钮和本地缓存。
      article.value.likes = data.likes
      liked.value = data.liked
      if (data.liked) markArticleLiked(article.value.id)
      if (data.alreadyLiked) {
        ElMessage.info('已经喜欢过了')
      } else {
        ElMessage.success('喜欢已记录')
      }
    } catch (caught) {
      ElMessage.error(caught instanceof Error ? caught.message : '操作失败')
    } finally {
      liking.value = false
    }
  }

  // 分享：首次点击时把 ClipboardJS 绑定到按钮本身，之后由它接管点击。
  function shareArticle(event: MouseEvent): void {
    if (!article.value || shareClipboard) return

    const trigger = event.currentTarget as HTMLElement

    // text 在每次复制时执行，复制的是当前页面的最新地址。
    shareClipboard = new ClipboardJS(trigger, {
      text: () => window.location.href,
    })
    shareClipboard.on('success', () => ElMessage.success('链接已复制'))
    shareClipboard.on('error', () => ElMessage.error('复制失败，请手动复制'))

    // 本次点击早于监听绑定，补一次合成点击让首次点击也能复制；
    // 合成点击再次进入本函数时会被上面的 shareClipboard 判断拦下。
    trigger.click()
  }

  function scrollToComments(): void {
    document.getElementById('comments')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return {
    likeArticle,
    liked,
    liking,
    scrollToComments,
    shareArticle,
  }
}
