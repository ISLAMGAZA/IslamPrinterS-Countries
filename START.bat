@echo off
title Islam Printer S + Countries - Bridge
cd /d "%~dp0bridge"

REM --- Check Node.js ---
where node >nul 2>&1
if errorlevel 1 (
  if exist "C:\Program Files\nodejs\node.exe" set "PATH=C:\Program Files\nodejs;%PATH%"
)
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js not found. Install the LTS version from https://nodejs.org then run this file again.
  pause
  exit /b 1
)

REM --- Install bridge dependencies on first run ---
if not exist "node_modules" (
  echo Installing bridge dependencies ^(first run only^)...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

REM --- Is the server already running? ---
curl -s -o nul --max-time 10 http://localhost:8080/api/status
if not errorlevel 1 (
  echo Server already running - opening control panel...
  start http://localhost:8080/control
  exit /b 0
)

echo Starting Islam Printers bridge server...
start "Islam Printers Bridge" /min node server.js
echo Waiting for the bridge to be ready, then opening the web control panel...
set _tries=0
:waitloop
curl -s -o nul --max-time 2 http://localhost:8080/api/status
if not errorlevel 1 goto ready
set /a _tries+=1
if %_tries% GEQ 15 goto ready
timeout /t 1 /nobreak >nul
goto waitloop
:ready
start http://localhost:8080/control
echo.
echo Started. Control panel: http://localhost:8080/control
echo Printer S overlay:   http://localhost:8080/printerS
echo Countries overlay:   http://localhost:8080/countries
echo Keep the minimized server window open during streaming.
echo.
pause
