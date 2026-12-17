@echo off
setlocal
set "BLENDER=%~dp0..\.tools\blender-5.2.5-windows-x64\blender.exe"
if not exist "%BLENDER%" (
  echo Blender 5.2.5 was not found in the workspace tools folder.
  echo Open your Blender installation and enable MCP for Blender.
  pause
  exit /b 1
)
set "DISABLE_TELEMETRY=true"
start "Blender MCP" "%BLENDER%"
