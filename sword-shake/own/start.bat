@echo off
chcp 65001 > nul
cd /d "%~dp0"
if not exist node_modules (
  echo [1/2] 部品をダウンロードします（最初の1回だけ）...
  call npm install
)
echo [2/2] サーバーを起動します。止めるときはこの黒い窓を閉じるか Ctrl+C。
node server.js
pause
