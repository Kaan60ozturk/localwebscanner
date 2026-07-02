@echo off
REM ============================================================
REM  EvRadar - double-click launcher for Windows
REM  First run installs dependencies (needs internet once),
REM  then builds and opens EvRadar in your browser.
REM ============================================================
title EvRadar
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed.
  echo   Please install it from https://nodejs.org  (LTS version^)
  echo   then double-click this file again.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo.
  echo   First run: installing EvRadar ... this can take a minute.
  echo.
  call npm install --no-fund --no-audit
  if errorlevel 1 (
    echo   Install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

echo.
echo   Starting EvRadar - your browser will open shortly...
echo   (Keep this window open. Close it to stop EvRadar.^)
echo.
call npm start
pause
