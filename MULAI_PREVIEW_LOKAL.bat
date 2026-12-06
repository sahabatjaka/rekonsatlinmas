@echo off
title SIREKON SATLINMAS 2026 - Preview & Cadangan Lokal
cd /d "%~dp0"

set "NODE_EXE=node"
where node >nul 2>nul
if errorlevel 1 (
  if exist "C:\Program Files\nodejs\node.exe" (
    set "NODE_EXE=C:\Program Files\nodejs\node.exe"
  ) else (
    echo [ERROR] Node.js tidak ditemukan di komputer ini.
    pause
    exit /b 1
  )
)

echo Menjalankan SIREKON SATLINMAS 2026 di http://localhost:3500 ...
echo Biarkan jendela ini tetap terbuka selama aplikasi digunakan.
"%NODE_EXE%" server/index.js --open
if errorlevel 1 (
  echo.
  echo [ERROR] Server gagal dijalankan. Periksa pesan di atas.
  pause
)
