import DOMPurify from 'dompurify'

export interface ArticleHeading {
  id: string
  text: string
  level: 2 | 3 | 4
}

// 正文来自后台富文本编辑器，进入 v-html 前先移除脚本、内联事件和危险标签。
export function sanitizeRichText(value?: string): string {
  if (!value) return ''
  return DOMPurify.sanitize(value, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
    FORBID_ATTR: ['style', 'onerror', 'onload', 'onclick'],
  })
}

// 为正文标题自动补充稳定 id，并保留 h2～h4 层级供桌面目录和移动端抽屉复用。
export function addHeadingIds(
  html: string,
): { html: string; headings: ArticleHeading[] } {
  if (!html) return { html: '', headings: [] }
  const container = document.createElement('div')
  container.innerHTML = html
  // 先保留正文所有已有 id，避免自动 id 与后面的节点冲突。
  const usedIds = new Set([...container.querySelectorAll('[id]')].map(node => node.id))
  const seenIds = new Set<string>()
  let sequence = 0
  for (const node of container.querySelectorAll<HTMLElement>('[id], h2, h3, h4')) {
    if (node.id && !seenIds.has(node.id)) {
      seenIds.add(node.id)
      continue
    }
    if (!node.matches('h2, h3, h4') && !node.id) continue
    let id: string
    do { id = `article-section-${++sequence}` } while (usedIds.has(id))
    node.id = id
    usedIds.add(id)
    seenIds.add(id)
  }
  const headings = [...container.querySelectorAll<HTMLElement>('h2, h3, h4')].map((heading, index) => {
    const level = Number(heading.tagName.slice(1)) as ArticleHeading['level']
    return { id: heading.id, text: heading.textContent?.trim() || `章节 ${index + 1}`, level }
  })
  return { html: container.innerHTML, headings }
}
