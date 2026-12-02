import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

// 配置 Vue 单文件组件的开发与构建插件。
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')

  return {
    // 支持根路径开发，也支持挂载在主页的子路径下部署。
    base: env.VITE_BASE_PATH || '/',
    plugins: [vue()],
  }
})
