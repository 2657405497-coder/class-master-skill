@echo off
setlocal
pushd "%~dp0" || exit /b 1
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 22 or newer from https://nodejs.org/ and retry.
  pause
  popd
  exit /b 1
)
node.exe skills\class-master\scripts\workbench.mjs --demo
set "rc=%errorlevel%"
popd
if not "%rc%"=="0" pause
exit /b %rc%
