<template>
    <yk-space dir="vertical" size="l">
        <!-- 头部 -->
        <TopTitle :is-search="true" :name="'随笔随记'" style="margin-bottom: 8px;" @search="searchTerm = $event"/>
        <!-- 天气加载失败时允许重试；字典就绪前编辑器不能提交，避免保存无效的默认 ID。 -->
        <yk-space v-if="weatherError" align="center">
            <yk-text type="danger">{{ weatherError }}</yk-text>
            <yk-button type="secondary" :disabled="weatherLoading" @click="fetchWeather">重新加载天气</yk-button>
        </yk-space>
        <yk-space style="width:100%" size="l">
            <Diary ref="diaryRef" :search-term="searchTerm" />
            <DiaryEditor style="flex: none;width: 600px;" :weather-ready="!weatherLoading && !weatherError" @created="diaryRef?.refresh()" />
        </yk-space>
    </yk-space>
</template>

<script lang="ts" setup>
import { ref,onMounted } from 'vue';
import { loadWeather } from '../utils/weather';
import TopTitle from '../components/TopTitle.vue';
import Diary from '../components/diary/Diary.vue';
import DiaryEditor from '../components/diary/DiaryEditor.vue';

// 日记列表组件实例，新建成功后调用刷新
const diaryRef = ref<InstanceType<typeof Diary> | null>(null)
// 当前搜索词
const searchTerm = ref('')
const weatherLoading = ref(true)
const weatherError = ref('')

// 页面统一加载字典，列表图标和编辑器选项都会随着共享 weatherList 自动更新。
const fetchWeather = async () => {
    weatherLoading.value = true
    weatherError.value = ''
    try {
        await loadWeather()
    } catch (error) {
        weatherError.value = error instanceof Error ? error.message : '加载天气失败'
    } finally {
        weatherLoading.value = false
    }
}

onMounted(fetchWeather)
</script>

<style scoped lang="less">

</style>
