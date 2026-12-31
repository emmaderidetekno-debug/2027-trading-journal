@echo off
title ST. DERRICK'S FX - Journal Launcher
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js was not found on this computer.
  echo   Install Node.js 20 or newer, then run this file again.
  echo.
  pause
  exit /b 1
)
node start-journal.mjs
echo.
pause
