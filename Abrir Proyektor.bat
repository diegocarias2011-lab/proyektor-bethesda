@echo off
title Proyektor - servidor local (no cierres esta ventana)
cd /d "%~dp0"
rem Abre Proyektor en http://localhost:8780/ . Mientras esta ventana este abierta,
rem las fotos que pongas en fondos\Favoritos aparecen solas, sin reiniciar.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0herramientas\servidor.ps1"
if errorlevel 1 (
  echo.
  echo No se pudo iniciar el servidor local. Se abre Proyektor sin servidor:
  echo las fotos nuevas de Favoritos apareceran al volver a abrir este archivo.
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0herramientas\actualizar-fondos.ps1"
  start "" "%~dp0index.html"
  pause
)
