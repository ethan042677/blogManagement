<script setup lang="ts">
defineProps<{
  content: string
}>()
</script>

<template>
  <article class="article-content" v-html="content" />
</template>

<style scoped lang="less">
.article-content {
  min-width: 0;
  color: #343531;
  font-family: "Songti SC", "STSong", "Noto Serif SC", serif;
  font-size: 18px;
  line-height: 1.9;
  overflow-wrap: anywhere;

  :deep(p) { margin: 0 0 1em; }
  :deep(h1), :deep(h2), :deep(h3), :deep(h4), :deep(h5), :deep(h6) {
    margin: 1.6em 0 0.6em;
    color: var(--ink);
    font-family: "Microsoft YaHei", "PingFang SC", sans-serif;
    font-weight: 700;
    line-height: 1.45;
    scroll-margin-top: 100px;
  }
  :deep(h1) { font-size: 36px; }
  :deep(h2) { font-size: 30px; }
  :deep(h3) { font-size: 25px; }
  :deep(h4) { font-size: 21px; }
  :deep(h5) { font-size: 19px; }
  :deep(h6) { font-size: 18px; color: #565952; }
  :deep(> :first-child) { margin-top: 0; }

  :deep(ul), :deep(ol) { margin: 1em 0; padding-left: 1.6em; }
  :deep(ul) { list-style: disc; }
  :deep(ol) { list-style: decimal; }
  :deep(ul ul) { list-style: circle; }
  :deep(li) { margin: 0.35em 0; }
  :deep(li > ul), :deep(li > ol) { margin: 0.4em 0; }
  :deep(li > p) { margin-bottom: 0.5em; }
  :deep(input[type="checkbox"]) { margin-right: 0.5em; }

  :deep(blockquote) {
    margin: 1.5em 0;
    padding: 0.6em 1em;
    border-left: 3px solid var(--blue);
    background: #eeeee8;
    color: #565952;
  }
  :deep(blockquote > :last-child) { margin-bottom: 0; }
  :deep(img) { display: block; max-width: 100%; height: auto; margin: 24px 0; border-radius: 3px; }
  :deep(a) { color: var(--blue); text-decoration: underline; text-underline-offset: 3px; }
  :deep(hr) { margin: 2em 0; border: 0; border-top: 1px solid var(--line); }

  :deep(code) {
    border-radius: 3px;
    background: #eeeee8;
    padding: 0.15em 0.35em;
    font-family: "SFMono-Regular", Consolas, monospace;
    font-size: 0.9em;
  }
  :deep(pre) {
    max-width: 100%;
    overflow-x: auto;
    margin: 1.5em 0;
    border: 1px solid #dedfd8;
    border-radius: 6px;
    background: #f4f5f0;
    padding: 18px;
    color: #303b42;
    font-size: 15px;
    line-height: 1.75;
    tab-size: 4;
    white-space: pre;
    overflow-wrap: normal;
  }
  :deep(pre code) { background: transparent; padding: 0; font-size: inherit; white-space: inherit; }

  // 后端 Prism 生成 token，颜色仅作用于文章代码，避免影响页面其他组件。
  :deep(pre .token.comment), :deep(pre .token.prolog), :deep(pre .token.doctype) { color: #647267; font-style: italic; }
  :deep(pre .token.punctuation) { color: #535e68; }
  :deep(pre .token.keyword), :deep(pre .token.atrule) { color: #7145a0; }
  :deep(pre .token.string), :deep(pre .token.char), :deep(pre .token.attr-value), :deep(pre .token.builtin) { color: #32653b; }
  :deep(pre .token.number), :deep(pre .token.boolean), :deep(pre .token.constant) { color: #99501b; }
  :deep(pre .token.function), :deep(pre .token.class-name) { color: #245b96; }
  :deep(pre .token.operator), :deep(pre .token.entity), :deep(pre .token.url) { color: #765523; }
  :deep(pre .token.tag), :deep(pre .token.property), :deep(pre .token.symbol), :deep(pre .token.deleted) { color: #a23a50; }
  :deep(pre .token.selector), :deep(pre .token.attr-name), :deep(pre .token.inserted) { color: #32653b; }
  :deep(pre .token.regex), :deep(pre .token.variable) { color: #89501b; }
  :deep(pre .token.bold), :deep(pre .token.important) { font-weight: 700; }
  :deep(pre .token.italic) { font-style: italic; }

  :deep(table) { display: block; width: 100%; overflow-x: auto; margin: 1.5em 0; border-collapse: collapse; font-size: 16px; }
  :deep(th), :deep(td) { border: 1px solid var(--line); padding: 9px 12px; text-align: left; min-width: 100px; }
  :deep(th) { background: #eeeee8; font-weight: 700; }
}

@media (max-width: 470px) {
  .article-content {
    font-size: 17px;
    :deep(h1) { font-size: 28px; }
    :deep(h2) { font-size: 25px; }
    :deep(h3) { font-size: 21px; }
    :deep(pre) { padding: 14px; font-size: 14px; }
  }
}
</style>
