@echo off
title CampusVLab - Full-Stack Virtual Laboratory Launcher
cd /d "%~dp0"
echo ============================================================
echo   CampusVLab - Full-Stack Virtual CS Laboratory
echo   Backend : Python HTTP Server (http://127.0.0.1:8000)
echo   Database: SQLite (data\campusvlab.db)
echo ============================================================
echo.

where python >nul 2>nul
if %errorlevel%==0 (
  set "PYCMD=python"
) else (
  where py >nul 2>nul
  if %errorlevel%==0 (
    set "PYCMD=py"
  ) else (
    echo [ERROR] Python 3 is not installed or not in PATH.
    pause
    exit /b 1
  )
)

echo Starting CampusVLab server and initializing SQLite database...
start "CampusVLab Server (Keep Open)" cmd /k "%PYCMD% server.py"
timeout /t 2 /nobreak >nul

echo Opening http://127.0.0.1:8000 in your default web browser...
start "" "http://127.0.0.1:8000"
exit
