// 静态引入图标，交给 Vite 打包并生成带 hash 的产物地址。
// 不能用运行时拼接的 './src/assets/...' 字符串：打包后 src 目录不会发布到服务器。
import { ref } from 'vue'
import { weatherApi } from '../api'
import sun from '../assets/weather/sun.svg'
import cloudy from '../assets/weather/cloudy.svg'
import overcast from '../assets/weather/overcast.svg'
import smog from '../assets/weather/smog.svg'
import rain from '../assets/weather/rain.svg'
import thunderstorm from '../assets/weather/thunderstorm.svg'
import snow from '../assets/weather/snow.svg'
import wind from '../assets/weather/wind.svg'

// 图标属于前端打包资源，只按名称映射外观；天气 ID 必须以数据库字典为准。
// 自增 ID 可能不连续，不能使用数组下标或固定的 0～7 代替真实 ID。
const weatherIcons: Record<string, string> = {
    '晴天': sun,
    '多云': cloudy,
    '阴天': overcast,
    '雾霾': smog,
    '下雨': rain,
    '雷雨': thunderstorm,
    '下雪': snow,
    '有风': wind,
}

type WeatherOption = { id: number; name: string; icon: string }

// 编辑器与日记列表共用同一份响应式字典，避免保存与回显采用不同的编号规则。
export const weatherList = ref<WeatherOption[]>([])
let pending: Promise<void> | null = null

// 合并同一时间的加载请求；请求失败后清除 pending，让页面的重试按钮能够再次请求。
export const loadWeather = (): Promise<void> => {
    if (pending) return pending
    pending = weatherApi.list().then((list) => {
        if (!list.length) throw new Error('天气列表为空，请检查后端天气字典')
        weatherList.value = list.map((item) => ({
            id: Number(item.id),
            name: item.name,
            // 不使用数据库里的相对 SVG 路径，它不是管理端构建后的静态资源地址。
            // 未配置本地图标的天气仍显示名称，不能误用晴天图标掩盖未知值。
            icon: Object.hasOwn(weatherIcons, item.name) ? weatherIcons[item.name]! : '',
        }))
    }).finally(() => {
        pending = null
    })
    return pending
}
