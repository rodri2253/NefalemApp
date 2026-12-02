@echo off
title Nefalem App
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo No se encuentra Node.js. Instalalo desde https://nodejs.org y vuelve a intentarlo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Instalando dependencias por primera vez...
  call npm.cmd install --no-fund --no-audit
  if errorlevel 1 (
    echo Error instalando dependencias.
    pause
    exit /b 1
  )
)

echo Arrancando Nefalem App... se abrira en el navegador.
echo Para cerrarla, cierra esta ventana.
call npm.cmd run dev -- --open
pause
