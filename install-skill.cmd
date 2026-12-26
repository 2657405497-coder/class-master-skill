@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
set "RUNTIME="
set "ELECTRON_RUN_AS_NODE="
set "NODE_OPTIONS="
call .\prepare-windows.cmd --verify
if errorlevel 1 goto failed
set "RUNTIME=%CD%\runtime\node.exe"
if exist "%RUNTIME%" goto run
:failed
set "rc=1"
goto done
:run
set "EXTRA="
if /i "%~1"=="--check" set "EXTRA=--check"
if /i "%~1"=="--no-open" set "EXTRA=--no-open"
"%RUNTIME%" "install-skill.mjs"
set "rc=%errorlevel%"
:done
popd
if not "%~1"=="--quiet" pause
exit /b %rc%
