@echo off
setlocal
cd /d "%~dp0" || exit /b 1
title WhatsApp - Keep this window open
set "NODE=node-v24.22.3-win-x64"
if exist "%NODE%\node.exe" goto ready
echo Downloading and verifying Node.js ...
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; $f='%NODE%.zip'; Invoke-WebRequest -UseBasicParsing ('https://nodejs.org/dist/v24.22.3/'+$f) -OutFile $f; if ((Get-FileHash $f -Algorithm SHA256).Hash -ne 'e612af99f626ab415ea225af6bce5c971feb448cb5cae250bb1c3fa50c5f7d9f'){throw 'Checksum mismatch'}; Expand-Archive -LiteralPath $f -DestinationPath ."
if errorlevel 1 goto failed
:ready
set "PATH=%CD%\%NODE%;%PATH%"
if exist "node_modules\.installed" goto launch
echo Installing dependencies ...
call "%NODE%\npm.cmd" ci --ignore-scripts --no-audit --no-fund
if errorlevel 1 goto failed
echo ready>node_modules\.installed
:launch
echo Opening your browser. Keep this window open.
"%NODE%\node.exe" bridge.js --desktop
:failed
pause
