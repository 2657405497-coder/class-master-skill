@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
echo 只在本目录准备 Windows x64 运行环境，不改系统设置，不读取班级数据。
echo 优先检查同目录的官方 ZIP。缺少时从 nodejs.org 下载并核对 SHA-256。
if exist "runtime\node.exe" goto check
if /i not "%PROCESSOR_ARCHITECTURE%"=="AMD64" if /i not "%PROCESSOR_ARCHITEW6432%"=="AMD64" goto platform
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command ^
 "$ErrorActionPreference='Stop';$ProgressPreference='SilentlyContinue';" ^
 "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12;" ^
 "$name='node-v24.24.0-win-x64';$work=Join-Path (Get-Location) ('prepare-'+[guid]::NewGuid());" ^
 "$null=New-Item -ItemType Directory -Path $work; $zip=Join-Path $work 'node.zip';" ^
 "$local=Join-Path (Get-Location) ($name+'.zip');if(Test-Path -LiteralPath $local -PathType Leaf){Copy-Item -LiteralPath $local -Destination $zip}else{Invoke-WebRequest -UseBasicParsing -Uri ('https://nodejs.org/dist/v24.24.0/'+$name+'.zip') -OutFile $zip -TimeoutSec 240};" ^
 "if ([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes($zip))).Replace('-','') -ne '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'){throw 'ZIP integrity check failed'};" ^
 "Add-Type -AssemblyName System.IO.Compression.FileSystem; $z=[IO.Compression.ZipFile]::OpenRead($zip);" ^
 "try{foreach($f in 'node.exe','LICENSE'){$dest=if($f -eq 'LICENSE'){'LICENSE.txt'}else{$f}; [IO.Compression.ZipFileExtensions]::ExtractToFile($z.GetEntry($name+'/'+$f),(Join-Path $work $dest))}}finally{$z.Dispose()};" ^
 "if([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes((Join-Path $work 'node.exe')))).Replace('-','') -ne '48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e'){throw 'Runtime integrity check failed'};" ^
 "Remove-Item -LiteralPath $zip; if(Test-Path -LiteralPath '.\runtime'){throw 'runtime folder already exists'}; Rename-Item -LiteralPath $work -NewName 'runtime'"
if errorlevel 1 goto failed
:check
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command "if([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes((Join-Path (Get-Location) 'runtime/node.exe')))).Replace('-','') -ne '48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e'){exit 1}"
if errorlevel 1 goto failed
call demo.cmd --check
if errorlevel 1 goto failed
echo 准备完成。双击 demo.cmd 试用，正式使用请双击 start.cmd。
set "rc=0"
goto done
:platform
echo 本工具只准备 Windows x64 运行环境。请按说明为其他系统安装对应的 Node.js。
goto stop
:failed
echo 运行环境准备未完成。请核对网络、下载来源和权限，已有 runtime 不会被覆盖。
echo 请勿关闭安全防护。可从下方官方地址下载原始 ZIP，放到本目录后重试。
echo https://nodejs.org/dist/v24.24.0/node-v24.24.0-win-x64.zip
:stop
set "rc=1"
:done
popd
if not "%~1"=="--quiet" pause
exit /b %rc%
