@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
set "PYTHONUTF8=1"
uv.exe run --python 3.12 --with-requirements backend/requirements.txt python backend/scripts/studio_lab.py
if errorlevel 1 pause
endlocal
