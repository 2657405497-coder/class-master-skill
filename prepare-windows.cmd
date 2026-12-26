@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
if exist "runtime\node.exe" goto check
echo 首次启动，正在从本地文件准备并校验 Windows x64 运行环境，无需联网。
if /i not "%PROCESSOR_ARCHITECTURE%"=="AMD64" if /i not "%PROCESSOR_ARCHITEW6432%"=="AMD64" goto platform
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command ^
 "$ErrorActionPreference='Stop';$ProgressPreference='SilentlyContinue';" ^
 "$name='node-v24.24.0-win-x64';$work=Join-Path (Get-Location) ('prepare-'+[guid]::NewGuid());" ^
 "$null=New-Item -ItemType Directory -Path $work; $zip=Join-Path $work 'node.zip';" ^
 "$stream=[IO.File]::Open($zip,'CreateNew','Write');try{for($i=1;$i -le 13;$i++){" ^
 "$part=Join-Path (Get-Location) ('windows-runtime/'+$name+'.zip.'+$i.ToString('000'));" ^
 "$segment=[IO.File]::ReadAllBytes($part);$stream.Write($segment,0,$segment.Length)}}finally{$stream.Dispose()};" ^
 "if ([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes($zip))).Replace('-','') -ne '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'){throw 'ZIP integrity check failed'};" ^
 "Add-Type -AssemblyName System.IO.Compression.FileSystem; $z=[IO.Compression.ZipFile]::OpenRead($zip);" ^
 "try{foreach($f in 'node.exe','LICENSE'){$dest=if($f -eq 'LICENSE'){'LICENSE.txt'}else{$f}; [IO.Compression.ZipFileExtensions]::ExtractToFile($z.GetEntry($name+'/'+$f),(Join-Path $work $dest))}}finally{$z.Dispose()};" ^
 "if([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes((Join-Path $work 'node.exe')))).Replace('-','') -ne '48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e'){throw 'Runtime integrity check failed'};" ^
 "Remove-Item -LiteralPath $zip; if(Test-Path -LiteralPath '.\runtime'){throw 'runtime folder already exists'}; Rename-Item -LiteralPath $work -NewName 'runtime'"
if errorlevel 1 goto failed
:check
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command "if([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes((Join-Path (Get-Location) 'runtime/node.exe')))).Replace('-','') -ne '48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e'){exit 1}"
if errorlevel 1 goto failed
if /i "%~1"=="--verify" goto verified
call demo.cmd --check
if errorlevel 1 goto failed
echo 准备完成。双击 demo.cmd 试用，正式使用请双击 start.cmd。
:verified
set "rc=0"
goto done
:platform
echo 本工具只准备 Windows x64 运行环境。请按说明为其他系统安装对应的 Node.js。
goto stop
:failed
echo 运行环境未通过检查。请从仓库重新下载 Windows x64 离线包，全部解压到新文件夹。
echo 请勿修改、缺漏 windows-runtime 内的文件，也请勿关闭系统安全防护。
:stop
set "rc=1"
:done
popd
if not "%~1"=="--quiet" if not "%~1"=="--verify" pause
exit /b %rc%
