<script setup lang="ts">
import { ElAlert, ElButton, ElInput } from 'element-plus'
import ArticleFeed from '../components/ArticleFeed.vue'
import PageIntro from '../components/PageIntro.vue'
import { useArticles } from '../composables/useArticles'

// 页面只负责展示与事件绑定；筛选、分页、URL 同步和错误状态由 composable 维护。
const {
  activeCategory, articles, categories, count, error, hasMore, loading,
  loadingMore, search, applySearch, chooseCategory, loadMore, reload,
} = useArticles()
</script>

<template>
  <div class="page-shell">
    <PageIntro
      eyebrow="writing · personal essays"
      before="情以物迁，"
      highlight="辞以情发。"
      description=""
    />

    <div class="flex flex-wrap items-center gap-2 py-5 max-w-[1000px]">
      <!-- 全部按钮：没有选中具体分类时默认高亮全部按钮 -->
      <button
        type="button"
        class="filter-pill"
        :class="{ active: activeCategory === null }"
        @click="chooseCategory(null)"
      >
        全部
      </button>
      <!-- 具体分类按钮 -->
      <button
        v-for="category in categories"
        :key="category.id"
        type="button"
        class="filter-pill"
        :class="{ active: activeCategory === category.id }"
        @click="chooseCategory(category.id)"
      >
        {{ category.name }} {{ category.count }}
      </button>
      <!-- v-model 编辑搜索草稿；回车或清空时才提交到 URL，并触发第一页查询。 -->
      <el-input
        v-model="search"
        class="search-field ml-auto"
        clearable
        placeholder="搜索文章"
        @keyup.enter="applySearch"
        @clear="applySearch"
      />
    </div>

    <p class="reading-column m-0 pb-2 text-right text-[10px] text-muted" aria-live="polite">
      {{ activeCategory === null ? '全部文章' : categories.find(item => item.id === activeCategory)?.name }} · {{ count }} 篇
    </p>

    <!-- 首次加载失败时显示重试入口；分页失败则保留已有内容与原来的加载更多按钮。 -->
    <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" />
    <el-button v-if="error && !articles.length" class="mt-4" @click="reload">重新加载</el-button>
    <!-- 无错误时交给 Feed 展示列表、空态或骨架；有错误但仍有文章时继续展示已加载结果。
         Feed 只发出 load-more 事件，不直接修改页码；页码在请求成功后由 composable 提交。 -->
    <ArticleFeed
      v-if="!error || articles.length"
      :articles="articles"
      :loading="loading || loadingMore"
      :has-more="hasMore"
      empty-text="没有找到符合条件的文章"
      @load-more="loadMore"
    />
  </div>
</template>

<style scoped lang="less">
.filter-pill {
  min-height: 32px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: transparent;
  color: var(--muted);
  font-size: 10px;
}

.filter-pill:hover {
  border-color: var(--ink);
  color: var(--ink);
}

.filter-pill.active {
  border-color: var(--ink);
  background: var(--ink);
  color: var(--paper);
  font-weight: 700;
}

.search-field {
  width: min(100%, 180px);
}

@media (max-width: 470px) {
  .search-field {
    width: 100%;
    margin-left: 0;
  }
}
</style>
