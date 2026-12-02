@echo off
rem ================================================================
rem  Ontmoet de Oudegracht - starten op het digibord (Windows)
rem  Start MySQL (XAMPP) en PHP, en opent de app schermvullend (kioskmodus).
rem  Nodig: XAMPP met PHP 8.1 of hoger, en de database geimporteerd (zie README).
rem ================================================================

cd /d "%~dp0src"

rem MySQL van XAMPP starten als die nog niet draait
netstat -an | find ":3306 " | find "LISTENING" >nul
if errorlevel 1 (
  if exist C:\xampp\mysql_start.bat (
    start "MySQL" /min C:\xampp\mysql_start.bat
    timeout /t 5 /nobreak >nul
  ) else (
    echo MySQL draait niet. Start MySQL in het XAMPP Control Panel.
  )
)

rem PHP zoeken: eerst in het PATH, anders in XAMPP
set PHP=php
where php >nul 2>nul || set PHP=C:\xampp\php\php.exe
if not "%PHP%"=="php" if not exist "%PHP%" (
  echo PHP is niet gevonden. Installeer XAMPP en probeer het opnieuw.
  pause
  exit /b 1
)

start "Ontmoet de Oudegracht - server" /min "%PHP%" -S localhost:8000 -t public router.php

rem Even wachten tot de server draait
timeout /t 2 /nobreak >nul

set CHROME="%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist %CHROME% set CHROME="%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist %CHROME% set CHROME="%LocalAppData%\Google\Chrome\Application\chrome.exe"

if not exist %CHROME% (
  rem Geen Chrome gevonden: gebruik Microsoft Edge
  start "" msedge --kiosk http://localhost:8000/ --edge-kiosk-type=fullscreen --no-first-run
  goto :eof
)

start "" %CHROME% --kiosk --incognito --no-first-run --disable-pinch --overscroll-history-navigation=0 --autoplay-policy=no-user-gesture-required http://localhost:8000/
