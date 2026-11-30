<script setup lang="ts">
import ArticleBody from './ArticleBody.vue'
import ArticleToc from './ArticleToc.vue'
import ContentImage from '../ContentImage.vue'
import type { ArticleDetail } from '../../types/public'
import type { ArticleHeading } from '../../utils/richText'

defineProps<{
  article: ArticleDetail
  content: string
  headings: ArticleHeading[]
  activeHeadingId: string
}>()
</script>

<template>
  <div class="reader-cover mt-7">
    <ContentImage :src="article.cover" :alt="article.title" :tone="article.id" />
  </div>

  <div class="mx-auto max-w-[1120px]">
    <header class="mx-auto mt-8 text-center">
      <h1 class="editorial-title text-[clamp(34px,4.2vw,52px)] leading-[1.3]">
        {{ article.title }}
      </h1>
      <p class="mt-4 text-[13px] text-muted">
        {{ article.views }} 次阅读 · {{ article.likes }} 人喜欢
      </p>
    </header>

    <div class="reader-layout">
      <ArticleBody :content="content" />
      <ArticleToc :headings="headings" :active-heading-id="activeHeadingId" />
    </div>
  </div>
</template>

<style scoped lang="less">
.reader-cover {
  height: 336px;
  overflow: hidden;
  border-radius: 4px;
}

.reader-layout {
  width: 100%;
  margin: 32px auto 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 200px;
  gap: 56px;
  align-items: start;
}

@media (min-width: 781px) and (max-width: 1050px) {
  .reader-layout {
    grid-template-columns: minmax(0, 1fr) 180px;
    gap: 32px;
  }
}

@media (max-width: 780px) {
  .reader-cover {
    height: 300px;
  }

  .reader-layout {
    grid-template-columns: 1fr;
    gap: 24px;
  }
}

@media (max-width: 470px) {
  header {
    text-align: left;
  }

  .reader-cover {
    height: 230px;
  }
}
</style>
