<script setup lang="ts">
import type { ArticleHeading } from '../../utils/richText'

defineProps<{
  headings: ArticleHeading[]
  activeHeadingId: string
}>()
</script>

<template>
  <aside v-if="headings.length" class="toc" aria-label="文章目录">
    <span>本文目录</span>
    <a
      v-for="heading in headings"
      :key="heading.id"
      :href="`#${heading.id}`"
      :class="{ 'is-level-3': heading.level === 3, 'is-level-4': heading.level === 4, 'is-active': activeHeadingId === heading.id }"
      :aria-current="activeHeadingId === heading.id ? 'location' : undefined"
    >
      {{ heading.text }}
    </a>
  </aside>
</template>

<style scoped lang="less">
.toc {
  position: sticky;
  top: 100px;
  max-height: calc(100vh - 124px);
  overflow-y: auto;
  padding-top: 8px;
}

.toc span {
  display: block;
  margin-bottom: 10px;
  color: var(--muted);
  font-size: 10px;
  letter-spacing: 0.12em;
}

.toc a {
  display: block;
  padding: 8px 0;
  border-top: 1px solid var(--line);
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;
  overflow-wrap: anywhere;
  line-height: 1.5;
  text-decoration: none;
}

.toc a.is-level-3 { padding-left: 14px; font-size: 11px; font-weight: 400; }
.toc a.is-level-4 { padding-left: 28px; font-size: 11px; font-weight: 400; }
.toc a.is-active { color: var(--blue); font-weight: 700; }

.toc a:hover {
  color: var(--blue);
}

@media (max-width: 780px) {
  .toc {
    display: none;
  }
}
</style>
