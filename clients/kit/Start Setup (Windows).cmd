@echo off
rem Double-click this file to start the setup. It opens the GemsForge setup window
rem (setup\Setup-Window.ps1), which runs Setup-MyAI.ps1 from this folder.
rem If the window cannot open, the classic setup opens in a PowerShell window instead.
title GemsForge - Your AI helper setup
start "" powershell -NoProfile -ExecutionPolicy Bypass -Sta -WindowStyle Hidden -File "%~dp0setup\Setup-Window.ps1"
