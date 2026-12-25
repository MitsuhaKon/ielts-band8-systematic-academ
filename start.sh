#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# IELTS 8.0 学术重塑院 — macOS (Apple Silicon M1/M2/M3/M4 & Intel) & Linux 启动脚本
# 用法:
#   终端启动: ./start.sh   (或 bash start.sh)
#   自定义端口: PORT=3090 ./start.sh
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# 自动加载 Mac mini M4 (Apple Silicon Homebrew /opt/homebrew/bin) 及常见 Node 版本管理器路径
# 确保即使从 macOS 访达 (Finder) 双击 start.command 启动也能找到 node
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.volta/bin:$HOME/.local/share/fnm:$PATH"

if [ -s "$HOME/.nvm/nvm.sh" ]; then
  # shellcheck disable=SC1091
  . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true
fi

if command -v fnm >/dev/null 2>&1; then
  eval "$(fnm env 2>/dev/null)" || true
fi

PORT="${PORT:-3080}"
URL="http://localhost:${PORT}"

echo "======================================================================"
echo "  IELTS 8.0 学术重塑院 — 从高中基础重塑到雅思 8.0 本地学习系统 (macOS)"
echo "  原生支持 Apple Silicon (Mac mini M4 / arm64) · 零第三方依赖 · 离线版"
echo "======================================================================"
echo ""

OS_NAME="$(uname -s 2>/dev/null || echo unknown)"
ARCH_NAME="$(uname -m 2>/dev/null || echo unknown)"
echo "[环境] 操作系统: ${OS_NAME} | 芯片架构: ${ARCH_NAME}"

if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "[错误] 未检测到 Node.js 运行环境（需要 Node.js v18 或 v20+）！"
  echo "在 Mac mini (M4 芯片) 上推荐通过以下任一方式 1 分钟安装原生 arm64 版 Node.js："
  echo "  • 方式 1 (官方安装包，最简单)：浏览器打开 https://nodejs.org/ 下载 macOS (ARM64) .pkg 双击安装"
  echo "  • 方式 2 (Homebrew)：在终端执行  brew install node"
  echo ""
  if [ -t 0 ]; then
    read -r -p "按回车键退出..." _ || true
  fi
  exit 1
fi

NODE_VER="$(node -v)"
NODE_ARCH="$(node -p 'process.arch' 2>/dev/null || echo unknown)"
NODE_MAJOR="$(node -p 'parseInt(process.versions.node.split(".")[0], 10)' 2>/dev/null || echo 20)"

echo "[就绪] 已检测到 Node.js ${NODE_VER} (运行架构: ${NODE_ARCH})"
if [ "${ARCH_NAME}" = "arm64" ] && [ "${NODE_ARCH}" = "x64" ]; then
  echo "[提示] 当前 Node 为 Rosetta 转译 x64 版本，仍可正常运行；安装 arm64 原生版在 M4 上性能更佳。"
fi

if [ "${NODE_MAJOR}" -lt 18 ]; then
  echo "[错误] 当前 Node.js 版本 (${NODE_VER}) 过低，请升级至 Node.js v18 或 v20/v22 LTS。"
  exit 1
fi

# 检查端口是否已在运行（若已启动则直接唤起浏览器，避免 EADDRINUSE 报错）
if command -v lsof >/dev/null 2>&1 && lsof -iTCP:"${PORT}" -sTCP:LISTEN -t >/dev/null 2>&1; then
  EXIST_PID="$(lsof -iTCP:"${PORT}" -sTCP:LISTEN -t | head -n 1)"
  echo "[运行中] 检测到端口 ${PORT} 服务已在运行 (PID: ${EXIST_PID})，直接为您打开浏览器：${URL}"
  if command -v open >/dev/null 2>&1; then
    open "${URL}" || true
  fi
  exit 0
fi

echo "[启动] 正在启动本地学习服务器: ${URL}"
echo "[存档] 个人学习进度自动保存于: ${SCRIPT_DIR}/data/user_state.json"
echo "[提示] 学习期间请保持本终端窗口开启；按 Ctrl + C 可随时停止服务。"
echo ""

# 延迟 0.8 秒自动调用 macOS 默认浏览器 (Safari / Chrome / Edge / Arc) 打开系统页面
if [ "${NO_OPEN:-0}" != "1" ]; then
  (
    sleep 0.8
    if command -v open >/dev/null 2>&1; then
      open "${URL}" >/dev/null 2>&1 || true
    elif command -v xdg-open >/dev/null 2>&1; then
      xdg-open "${URL}" >/dev/null 2>&1 || true
    fi
  ) &
fi

exec node server/index.js
