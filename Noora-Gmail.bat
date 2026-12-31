@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0backend\scripts\setup_gmail.ps1"
pause
endlocal
