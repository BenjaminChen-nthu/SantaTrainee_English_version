@echo off
title Santa Trainee Local Preview
cd /d "%~dp0"
echo Starting local preview server...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start_server.ps1"
if errorlevel 1 (
    echo.
    echo [ERROR] Failed to start PowerShell server. Trying Python fallback...
    start "" "http://localhost:8000/"
    py -3 -m http.server 8000 || python -m http.server 8000
)
echo.
pause
