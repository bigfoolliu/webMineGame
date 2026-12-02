import { createApp } from 'vue'
import './styles/global.css'
import App from './App.vue'

// 全局样式和根页面只在应用入口组装一次。
createApp(App).mount('#app')
