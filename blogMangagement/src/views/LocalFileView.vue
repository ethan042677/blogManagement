<template>
    <yk-space size="l" dir="vertical" class="file-view">
        <!-- TopTitle （标题与搜索栏组件） -->
        <TopTitle  :is-search="false" :name="'本地文件'" style="margin-bottom: 8px;">
            <!-- 上传新文件 -->
            <template #custom>
                <yk-space align="center">
                    <yk-text type="third">每份 PDF 最大 20 MB，一次最多上传 20 份</yk-text>
                    <yk-button @click="localFilesRef?.chooseFiles()">上传PDF</yk-button>
                </yk-space>
            </template>
        </TopTitle>
        <!-- 分类组件 -->
        <Category ref="categoryRef" :classify="2" @nowCategory="changeCategory" />
        <!-- 本地文件组件 -->
        <LocalFiles ref="localFilesRef" :category-id="categoryId" @changed="categoryRef?.getCategory()" />
    </yk-space>
</template>
<script setup lang="ts">
import { ref } from 'vue';
import TopTitle from '../components/TopTitle.vue';
import Category from '../components/category/Category.vue';
import LocalFiles from '../components/localFiles/LocalFiles.vue';

// 当前文件分类
const categoryId = ref<number | string>(-1)
// 文件列表组件实例，用于触发文件选择
const localFilesRef = ref<InstanceType<typeof LocalFiles> | null>(null)
// 切换文件分类
const categoryRef = ref<InstanceType<typeof Category> | null>(null)
const changeCategory = ({ id, type }: { id: number | string; type: string }) => {
    categoryId.value = type === 'calculateUncategorized' ? 'uncategorized' : Number(id)
}
</script>

<style lang="less" scoped>

</style>
