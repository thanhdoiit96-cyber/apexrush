@echo off
setlocal
if not defined BLENDER set "BLENDER=%ProgramFiles%\Blender Foundation\Blender 5.3\blender.exe"
if not exist "%BLENDER%" set "BLENDER=%~d0\Blender Foundation\Blender 5.3\blender.exe"
if not exist "%BLENDER%" set "BLENDER=%~dp0..\.tools\blender-5.2.5-windows-x64\blender.exe"
if not exist "%BLENDER%" (
  echo Blender not found. Set BLENDER to the full path to blender.exe.
  echo Open your Blender installation and enable MCP for Blender.
  pause
  exit /b 1
)
set "DISABLE_TELEMETRY=true"
start "Blender MCP" "%BLENDER%"
