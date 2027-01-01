@echo off
title Instalar Proyektor
cd /d "%~dp0"
rem Instala Proyektor como aplicacion (icono en el escritorio y avisos de actualizacion).
rem Se hace una sola vez. No toca tus fotos de Favoritos.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0herramientas\instalar.ps1"
if errorlevel 1 pause
