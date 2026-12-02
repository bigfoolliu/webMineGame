# 扫雷游戏

基于 Vue 3、TypeScript 和 Three.js 的像素风扫雷游戏。棋盘采用 3D 渲染，并配有海洋背景、鱼群动画和电子音效。

## 功能

- 初级、中级和高级三种难度。
- 左键翻格、右键插旗；周围旗数与数字相同时，可再次点击数字格翻开周围格子。
- 显示本局得分、最高分、用时和最快通关时间。
- 按难度保存成绩到浏览器本地存储。
- 合成背景音乐和游戏音效；胜利时鱼群欢呼，失败时未标记的地雷落入海中。
- 棋盘会根据屏幕和可用空间调整大小；WebGL 不可用时可使用平面棋盘继续游戏。

## 快速开始

需要 Node.js 18 或更高版本，以及 npm。

```bash
npm install
npm run dev
```

开发服务器启动后，在浏览器中打开终端显示的本地地址。

## 项目脚本

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动本地开发服务器 |
| `npm run build` | 执行 Vue 类型检查并构建项目 |
| `npm run preview` | 本地预览构建结果 |

## 阿里云部署

部署到与 `homePage` 相同的阿里云轻量应用服务器，并通过 `/minesweeper/` 访问时，参阅[部署指南](docs/deployment/aliyun-lightweight.md)。

## 项目架构

```mermaid
flowchart TD
  Main[main.ts] --> App[App.vue 页面组合]
  App --> UI[扫雷组件]
  App --> Game[useMinesweeperGame 对局逻辑]
  App --> Fish[鱼群展示数据]
  Game --> Config[难度配置]
  Game --> Board[棋盘生成工具]
  Game --> Storage[成绩存储服务]
  Game --> Audio[音效服务]
  UI --> Types[游戏领域类型]
  UI --> Three[Three.js 3D 棋盘]
```

`App.vue` 负责页面布局和组件连接。`useMinesweeperGame` 管理对局状态、规则、计时和计分；组件负责展示及转发操作；音效、成绩存储和棋盘生成分别由独立模块处理。

## 目录结构

```text
src/
├── features/minesweeper/
│   ├── assets/       # 游戏背景、海浪和鱼的图像
│   ├── components/   # 棋盘、计分和难度选择组件
│   ├── composables/  # 对局状态和操作流程
│   ├── config/       # 难度参数
│   ├── data/         # 鱼群等展示数据
│   ├── services/     # 音效和成绩存储
│   ├── types/        # 游戏领域类型
│   ├── utils/        # 棋盘生成逻辑
│   └── index.ts      # 功能模块公开出口
├── styles/           # 全局样式
├── App.vue           # 页面组合与布局
└── main.ts           # Vue 应用入口
```

## 技术栈

- Vue 3：界面和响应式状态
- TypeScript：类型定义与检查
- Three.js：3D 棋盘渲染
- Vite：开发服务器和构建工具
