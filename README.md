# 扫雷游戏 (Minesweeper)

一个基于 Vue 3 + TypeScript 的扫雷游戏实现，使用 Vite 作为构建工具。

## 项目结构

```
webMineGame/
├── dist/             # 构建输出目录
│   ├── assets/       # 静态资源
│   └── index.html    # 构建后的 HTML 文件
├── src/              # 源代码目录
│   ├── components/   # Vue 组件
│   ├── types/        # TypeScript 类型定义
│   ├── utils/        # 工具函数
│   ├── App.vue       # 根组件
│   ├── main.ts       # 应用入口
│   └── style.css     # 全局样式
├── index.html        # 模板 HTML 文件
├── package.json      # 项目配置和依赖
├── tsconfig.json     # TypeScript 配置
├── tsconfig.node.json # Node 环境 TypeScript 配置
└── vite.config.ts    # Vite 配置
```

## 项目架构

```mermaid
flowchart TD
  M[main.ts] --> A[App.vue：游戏状态与规则]
  A --> D[DifficultySelector.vue：难度选择]
  A --> C[GameControls.vue：计时与重置]
  A --> B[GameBoard.vue：棋盘展示]
  B --> CELL[Cell.vue：单元格容器]
  A --> G[boardGenerator.ts：生成棋盘与计算邻雷数]
  B -->|点击 / 右键事件| A
```

## 核心文件分析

### 1. 入口文件 (`main.ts`)

- 简单的应用初始化，创建 Vue 实例并挂载到 DOM
- 导入全局样式和根组件

### 2. 根组件 (`App.vue`)

- 游戏的主容器，包含所有子组件
- 管理游戏状态和核心逻辑：
  - 难度设置
  - 游戏状态管理
  - 棋盘状态
  - 计时器
  - 地雷计数
- 处理用户交互：
  - 单元格点击
  - 单元格右键标记
  - 难度更改
  - 游戏重置

### 3. 类型定义 (`types/index.ts`)

- 定义了游戏中使用的核心类型：
  - `Cell`：单元格类型，包含地雷状态、周围地雷数、是否揭示、是否标记
  - `Difficulty`：难度级别类型（easy/medium/hard）
  - `GameStatus`：游戏状态类型（ready/playing/gameover/win）
  - `DifficultyConfig`：难度配置接口

### 4. 工具函数 (`utils/boardGenerator.ts`)

- 提供棋盘生成功能：
  - `generateBoard`：生成指定大小和地雷数量的棋盘
  - `placeMines`：随机放置地雷
  - `calculateNearbyMines`：计算每个单元格周围的地雷数量
  - `countNearbyMines`：计算指定单元格周围的地雷数量

### 5. 组件 (`components/`)

- `Cell.vue`：单个单元格组件
- `DifficultySelector.vue`：难度选择器组件
- `GameBoard.vue`：游戏棋盘组件，管理所有单元格
- `GameControls.vue`：游戏控制组件，显示地雷计数、计时器和重置按钮

## 技术栈

| 技术/依赖       | 版本       | 用途                      |
|----------------|-----------|--------------------------|
| Vue            | ^3.5.13   | 前端框架，使用 Composition API |
| TypeScript     | ~5.6.2    | 类型系统                  |
| Vite           | ^6.0.5    | 构建工具                  |
| @vitejs/plugin-vue | ^5.2.1 | Vite 的 Vue 插件        |
| vue-tsc        | ^2.1.10   | Vue 的 TypeScript 编译器 |

## 核心功能实现

1. **棋盘生成**：
   - 根据难度级别生成不同大小的棋盘
   - 随机放置指定数量的地雷
   - 计算每个单元格周围的地雷数量

2. **游戏逻辑**：
   - 单元格点击揭示
   - 地雷标记/取消标记
   - 游戏状态检查（获胜/失败）
   - 计时器功能

3. **用户界面**：
   - 响应式设计
   - 难度选择
   - 游戏状态显示
   - 交互式单元格

## 项目特点

1. **类型安全**：充分利用 TypeScript 提供类型定义，提高代码可维护性和可靠性
2. **组件化**：将游戏拆分为多个职责单一的组件，提高代码复用性
3. **清晰的状态管理**：使用 Vue 3 的 Composition API 管理游戏状态
4. **模块化**：将逻辑拆分为工具函数和组件，保持代码结构清晰
5. **无外部依赖**：仅使用 Vue 3 和 TypeScript，没有其他第三方库，轻量简洁

## 构建与开发

### 环境要求

- Node.js 16.0 或更高版本
- npm 7.0 或更高版本

### 安装步骤

1. **克隆项目**

   ```bash
   git clone <项目仓库地址>
   cd webMineGame
   ```

2. **安装依赖**

   ```bash
   npm install
   ```

### 开发模式

1. **启动开发服务器**

   ```bash
   npm run dev
   ```

2. **访问开发服务器**

   开发服务器启动后，会在终端显示访问地址，通常是 `http://localhost:5173`。在浏览器中打开该地址即可访问游戏。

3. **开发过程**

   - 代码修改会实时反映在浏览器中（热更新）
   - 控制台会显示 TypeScript 类型检查和编译错误

### 构建

1. **构建生产版本**

   ```bash
   npm run build
   ```

2. **构建结果**

   构建完成后，生成的文件会保存在 `dist` 目录中，包括：
   - `index.html` - 主 HTML 文件
   - `assets/` - 包含编译后的 JavaScript 和 CSS 文件

3. **预览构建结果**

   ```bash
   npm run preview
   ```

   预览服务器会在终端显示访问地址，通常是 `http://localhost:4173`。

### 部署

#### 部署到 GitHub Pages

1. **修改 Vite 配置**

   在 `vite.config.ts` 文件中添加以下配置（如果你的仓库是 `username/repo-name` 形式）：

   ```typescript
   import { defineConfig } from 'vite'
   import vue from '@vitejs/plugin-vue'

   // https://vite.dev/config/
export default defineConfig({
   plugins: [vue()],
   base: '/repo-name/' // 替换为你的仓库名称
   })
   ```

2. **构建项目**

   ```bash
   npm run build
   ```

3. **部署到 GitHub Pages**

   - 方法一：使用 `gh-pages` 包

     ```bash
     # 安装 gh-pages 包
     npm install -D gh-pages

     # 添加 deploy 脚本到 package.json
     # "deploy": "gh-pages -d dist"

     # 运行部署命令
     npm run deploy
     ```

   - 方法二：手动部署

     1. 将 `dist` 目录中的所有文件复制到 `gh-pages` 分支
     2. 推送到 GitHub

#### 部署到 Netlify

1. **登录 Netlify**

   访问 [Netlify](https://www.netlify.com/) 并登录。

2. **新建站点**

   - 点击 "Add new site" -> "Import an existing project"
   - 选择你的 GitHub 仓库
   - 配置构建设置：
     - 构建命令：`npm run build`
     - 发布目录：`dist`

3. **部署**

   点击 "Deploy site" 按钮开始部署。

#### 部署到 Vercel

1. **登录 Vercel**

   访问 [Vercel](https://vercel.com/) 并登录。

2. **新建项目**

   - 点击 "New Project"
   - 选择你的 GitHub 仓库
   - 配置构建设置：
     - 构建命令：`npm run build`
     - 输出目录：`dist`

3. **部署**

   点击 "Deploy" 按钮开始部署。

#### 本地部署

1. **构建项目**

   ```bash
   npm run build
   ```

2. **使用静态文件服务器**

   - 使用 `serve` 包

     ```bash
     # 安装 serve 包
     npm install -g serve

     # 启动服务器
     serve -s dist
     ```

   - 使用 Python 内置服务器

     ```bash
     # Python 3
     python3 -m http.server 8000 --directory dist

     # Python 2
     python -m SimpleHTTPServer 8000
     # 然后在浏览器中访问 http://localhost:8000
     ```

   - 使用 Node.js 内置服务器

     ```bash
     # 在 dist 目录中创建 server.js 文件
     echo "const http = require('http'); const fs = require('fs'); const path = require('path'); const server = http.createServer((req, res) => { const filePath = path.join(__dirname, req.url === '/' ? 'index.html' : req.url); const extname = path.extname(filePath); let contentType = 'text/html'; switch (extname) { case '.js': contentType = 'text/javascript'; break; case '.css': contentType = 'text/css'; break; } fs.readFile(filePath, (err, content) => { if (err) { res.writeHead(404); res.end('File not found'); } else { res.writeHead(200, { 'Content-Type': contentType }); res.end(content, 'utf-8'); } }); }); server.listen(8000, () => console.log('Server running at http://localhost:8000/'));" > dist/server.js

     # 启动服务器
     node dist/server.js
     ```
