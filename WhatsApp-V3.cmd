@echo off
setlocal
cd /d "%~dp0" || exit /b 1
title WhatsApp V3 - Keep this window open
echo WhatsApp V3 - Starting...
if not exist "runtime.tgz" goto extract
if not exist "bridge.js" goto extract
echo Checking Node.js and application files ...
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; if ((Get-FileHash -LiteralPath 'runtime.tgz' -Algorithm SHA256).Hash -ne '90283d97fbcf182930d297bce08dfb7209e7433495a66aa5ae02eab7b23ec7ab'){throw 'Damaged archive. Download and extract again.'}; $f='node-v24.22.3-win-x64.exe'; if (!(Test-Path -LiteralPath $f)){Invoke-WebRequest -UseBasicParsing 'https://nodejs.org/dist/v24.22.3/win-x64/node.exe' -OutFile ($f+'.download'); if ((Get-FileHash -LiteralPath ($f+'.download')).Hash -ne '86fc4785327db5f5c7558dc6156c543b433c313e813a222e088086222ab4afa6'){throw 'Download failed verification'}; Move-Item -LiteralPath ($f+'.download') -Destination $f}; if ((Get-FileHash -LiteralPath $f).Hash -ne '86fc4785327db5f5c7558dc6156c543b433c313e813a222e088086222ab4afa6'){throw 'Node verification failed'}"
if errorlevel 1 goto failed
if exist "node_modules\.90283d97fbcf182930d297bce08dfb7209e7433495a66aa5ae02eab7b23ec7ab" goto launch
echo Unpacking dependencies ...
"%SystemRoot%\System32\tar.exe" -xzf runtime.tgz
if errorlevel 1 goto failed
echo ready>node_modules\.90283d97fbcf182930d297bce08dfb7209e7433495a66aa5ae02eab7b23ec7ab
:launch
echo Opening your browser. Keep this window open.
".\node-v24.22.3-win-x64.exe" bridge.js --desktop
goto failed
:extract
echo Please select Extract All on the ZIP first, then run WhatsApp-V3.cmd from the extracted folder.
:failed
pause
