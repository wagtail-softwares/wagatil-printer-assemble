@echo off
setlocal
echo ==========================================
echo   WAGTAIL SERVER - ALWAYS ON SETUP
echo ==========================================
echo.
echo Installing PM2 globally...
call npm install -g pm2
echo.
echo Installing PM2 Windows Startup helper...
call npm install -g pm2-windows-startup
echo.
echo Setting up startup hook...
call pm2-startup install
echo.
echo Starting all services (Backend + UI)...
cd /d "%~dp0server"
call pm2 stop all 2>nul
call pm2 delete all 2>nul
call pm2 start ecosystem.config.cjs
echo.
echo Saving configuration to persist after reboot...
call pm2 save
echo.
echo ==========================================
echo   SETUP COMPLETE! 
echo   Both UI and Server are running hidden.
echo   Opening the application...
start http://localhost:5173
echo.
echo   Closing this window in 5 seconds...
echo ==========================================
timeout /t 5
exit
