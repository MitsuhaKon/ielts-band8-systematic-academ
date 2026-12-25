#!/usr/bin/env bash
# macOS 访达 (Finder) 双击一键启动入口 —— 适用于 Mac mini M4 等所有 Mac 电脑
DIR="$(cd "$(dirname "$0")" && pwd)"
exec /bin/bash "$DIR/start.sh"
