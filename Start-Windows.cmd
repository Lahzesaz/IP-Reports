@echo off
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo IP Reports requires Node.js 22 or newer.
  pause
  exit /b 1
)
node.exe desktop\server.cjs
if errorlevel 1 pause
