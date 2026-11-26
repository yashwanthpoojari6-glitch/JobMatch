@echo off
title JobMatch Dev Servers
echo.
echo ========================================
echo   JobMatch Local Dev — Starting Servers
echo ========================================
echo.

:: Start Backend (Node/Express on port 5000)
echo [1/2] Starting Backend on port 5000...
start "JobMatch Backend" cmd /k "cd /d "%~dp0backend" && node server.js"

:: Wait 2 seconds for backend to initialise
timeout /t 2 /nobreak >nul

:: Start Frontend (Vite on port 5173)
echo [2/2] Starting Frontend on port 5173...
start "JobMatch Frontend" cmd /k "cd /d "%~dp0client" && npm run dev"

echo.
echo ✅  Both servers are starting in separate windows.
echo.
echo   Backend  →  http://localhost:5000/api/health
echo   Frontend →  http://localhost:5173
echo.
echo Close this window anytime. Close the two server windows to stop.
pause
