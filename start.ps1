#!/usr/bin/env pwsh
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Set-Location -Path $PSScriptRoot

$Port = if ($env:PORT) { $env:PORT } else { "3080" }
$Url  = "http://localhost:$Port"

Write-Host "======================================================================" -ForegroundColor Cyan
Write-Host "  IELTS 8.0 学术重塑院 — 从高中基础重塑到雅思 8.0 系统化本地学习平台" -ForegroundColor Yellow
Write-Host "  纯本地离线极速版 · 零第三方依赖 · 13本GitHub开源词库 · 四维写作诊断" -ForegroundColor Gray
Write-Host "======================================================================" -ForegroundColor Cyan
Write-Host ""

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "[错误] 未检测到 Node.js 环境！请先安装 Node.js v18 或 v20+ (https://nodejs.org/)。" -ForegroundColor Red
    Read-Host "按回车键退出"
    exit 1
}

$NodeVer = (& node -v)
Write-Host "[就绪] 已检测到 Node.js 版本: $NodeVer" -ForegroundColor Green
Write-Host "[启动] 正在启动本地服务: $Url" -ForegroundColor Green
Write-Host "[提示] 学习进度自动保存在 data/user_state.json；按 Ctrl+C 可关闭服务。" -ForegroundColor DarkGray
Write-Host ""

Start-Job -ScriptBlock {
    param($TargetUrl)
    Start-Sleep -Milliseconds 900
    Start-Process $TargetUrl
} -ArgumentList $Url | Out-Null

& node server/index.js
