@echo off
rem Double-click to run Aqua Origin on this computer.
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. Get the LTS version from https://nodejs.org and run this again. & pause & exit /b 1)
if not exist node_modules\.bin\next.cmd call npm ci || (echo Install failed. Check your internet connection and free disk space. & pause & exit /b 1)
call npm run setup
call npm run build || (echo Build failed. & pause & exit /b 1)
echo.
echo Farmer app : http://localhost:3000
echo Admin      : http://localhost:3000/admin/login
echo Admin login details are in the file .env.local
echo Keep this window open. Press Ctrl+C to stop.
echo.
call npm start
pause
