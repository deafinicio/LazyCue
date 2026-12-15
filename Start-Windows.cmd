@echo off
chcp 65001 >nul
cd /d "%~dp0"
title SPACE - OBS Overlay Studio
if exist "runtime\node.exe" (
  "runtime\node.exe" server.mjs --open
) else (
  where node >nul 2>nul
  if errorlevel 1 (
    echo Потрібен Node.js 22 або новіший: https://nodejs.org/
    echo Після встановлення запустіть цей файл ще раз.
    pause
    exit /b 1
  )
  node server.mjs --open
)
if errorlevel 1 pause
