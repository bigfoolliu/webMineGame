#!/usr/bin/env bash
set -Eeuo pipefail

PROJECT_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
EXPECTED_ROOT="${MINESWEEPER_ROOT:-/var/www/webMineGame}"
HOME_PAGE_ROOT="/var/www/homePage"
PUBLIC_TARGET="$HOME_PAGE_ROOT/public/minesweeper"

if [[ "$PROJECT_ROOT" != "$EXPECTED_ROOT" ]]; then
  echo "错误：扫雷项目应位于 $EXPECTED_ROOT，当前路径为 $PROJECT_ROOT。" >&2
  exit 1
fi

if [[ ! -f "$HOME_PAGE_ROOT/package.json" || ! -f "$HOME_PAGE_ROOT/deploy.sh" ]]; then
  echo "错误：找不到主页项目或部署脚本：$HOME_PAGE_ROOT" >&2
  exit 1
fi

for command_name in npm rsync; do
  if ! command -v "$command_name" >/dev/null 2>&1; then
    echo "错误：未找到 $command_name，请先安装后重试。" >&2
    exit 1
  fi
done

cd "$PROJECT_ROOT"
npm ci
VITE_BASE_PATH=/minesweeper/ npm run build

mkdir -p -- "$PUBLIC_TARGET"
rsync -a --delete -- "$PROJECT_ROOT/dist/" "$PUBLIC_TARGET/"

bash "$HOME_PAGE_ROOT/deploy.sh"

echo "部署完成：游戏已挂载到主页的 /minesweeper/ 路径。"
