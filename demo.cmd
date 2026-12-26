@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
set "RUNTIME="
set "ELECTRON_RUN_AS_NODE="
set "NODE_OPTIONS="
if exist "runtime\node.exe" set "RUNTIME=%CD%\runtime\node.exe"
if defined RUNTIME goto run
for %%N in (node.exe) do set "RUNTIME=%%~$PATH:N"
if defined RUNTIME goto run
echo 未找到 Node.js 运行环境。
echo Windows x64 电脑请使用完整的免安装包，或联网双击 prepare-windows.cmd 一次。
echo 不会自动下载。也可以自行安装 Node.js 22 或更新版本。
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
