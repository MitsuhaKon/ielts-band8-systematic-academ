@echo off
chcp 65001 >nul 2>&1
setlocal
cd /d "%~dp0"

if "%PORT%"=="" set PORT=3080

echo ======================================================================
echo   IELTS Band 8.0 Systematic Academy (Local Offline Learning Platform)
echo   From High-School Foundation to IELTS 8.0  ^|  Zero External CDN
echo ======================================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js was not found in your PATH.
    echo Please install Node.js v18 or v20+ from https://nodejs.org/ and try again.
    echo.
    pause
    exit /b 1
)

for /f "delims=" %%v in ('node -v') do set NODE_VER=%%v
echo [OK] Detected Node.js %NODE_VER%
echo [OK] Starting local learning server at: http://localhost:%PORT%
echo [TIP] Press Ctrl+C in this window to stop the server.
echo.

start "" "http://localhost:%PORT%"
node server/index.js

if errorlevel 1 (
    echo.
    echo [WARN] Server exited unexpectedly. Check the error message above.
    pause
)
endlocal
