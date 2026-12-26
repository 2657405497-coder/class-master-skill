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
"%RUNTIME%" "skills\class-master\scripts\workbench.mjs" --demo %EXTRA%
set "rc=%errorlevel%"
:done
popd
if not "%rc%"=="0" if not "%~1"=="--check" pause
exit /b %rc%
