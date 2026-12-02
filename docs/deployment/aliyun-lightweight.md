# 部署到阿里云轻量应用服务器

本指南沿用 `homePage` 的部署方式：由 Nginx 提供静态文件，扫雷游戏挂载在主页的 `/minesweeper/` 子路径下。游戏构建文件先同步到主页仓库的 `public/minesweeper/`，再运行主页现有部署脚本；不需要单独启动 Node.js 服务，也不需要新增 Nginx 站点或开放端口。

## 前置条件

- 服务器已按 `homePage` 部署指南配置 Nginx，主页项目位于 `/var/www/homePage`。
- 服务器已安装 Node.js 18 或更高版本、npm 和 `rsync`。
- 执行部署的用户能写入扫雷项目目录及 `/var/www/homePage/public/`，并能运行主页的 `deploy.sh`。
- 阿里云轻量应用服务器防火墙已开放主页使用的 HTTP 端口（通常为 TCP 80）。

## 首次部署

将扫雷项目放到服务器的 `/var/www/webMineGame`，并确保项目中包含 `package-lock.json` 和可执行的 `deploy.sh`。然后执行：

```bash
cd /var/www/webMineGame
./deploy.sh
```

脚本会依次安装依赖、以 `/minesweeper/` 为资源基础路径构建游戏、同步文件到 `/var/www/homePage/public/minesweeper/`，并运行 `/var/www/homePage/deploy.sh` 重建主页和重载 Nginx。

部署完成后，通过主页已有的域名或公网 IP 访问：

```text
http://你的域名/minesweeper/
http://服务器公网IP/minesweeper/
```

如果扫雷项目不在默认目录，可指定项目路径；主页仍需位于 `homePage` 部署脚本要求的 `/var/www/homePage`：

```bash
MINESWEEPER_ROOT=/实际路径 ./deploy.sh
```

## 更新游戏

在服务器的项目目录更新代码后重新部署：

```bash
cd /var/www/webMineGame
git pull
./deploy.sh
```

主页每次构建时会把 `public/` 下的文件复制到 `dist/`。因此，如果后续清理了主页目录中的未跟踪文件，或希望重新发布游戏，请再次运行本项目的 `deploy.sh`。

## 访问异常时检查

- 确认 `/var/www/homePage/public/minesweeper/index.html` 存在。
- 浏览器开发者工具中的游戏脚本和样式请求应以 `/minesweeper/assets/` 开头。
- 确认主页 Nginx 根目录仍为 `/var/www/homePage/dist`，并已开放主页使用的 HTTP 端口。
