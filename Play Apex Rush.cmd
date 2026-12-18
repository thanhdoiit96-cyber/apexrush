@echo off
setlocal
if not defined NODE_USE_SYSTEM_CA set "NODE_USE_SYSTEM_CA=1"
cd /d "%~dp0"
title Apex Rush
if not exist "dist\index.html" (
  if not exist "node_modules\.bin\vite.cmd" call npm.cmd ci
  call npm.cmd run build
  if errorlevel 1 goto :failed
)
node tools\play.mjs --open
if errorlevel 1 goto :failed
exit /b 0
:failed
echo Could not launch Apex Rush. Please check the message above.
pause
exit /b 1
