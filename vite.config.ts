import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 配置 Vue 单文件组件的开发与构建插件。
export default defineConfig({
  plugins: [vue()],
})
