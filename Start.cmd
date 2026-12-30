@echo off
setlocal EnableExtensions DisableDelayedExpansion
"%SystemRoot%\System32\chcp.com" 65001 >nul
pushd "%~dp0" || exit /b 2
set "NODE_OPTIONS="
set "NODE_PATH="
set "NODE_EXTRA_CA_CERTS="
set "OK_CHECK="
if /i "%~1"=="--check" set "OK_CHECK=1"
if not exist "panel.mjs" goto failed
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command ^
 "$ErrorActionPreference='Stop';" ^
 "$pf=if($env:ProgramW6432){$env:ProgramW6432}else{$env:ProgramFiles};" ^
 "$nodes=@((Join-Path $pf 'nodejs\node.exe'));" ^
 "$apps=Join-Path $pf 'WindowsApps\OpenAI.CodexPrimaryRuntime.*__3k8sg7r9htsxt\dependencies\node\bin\node.exe';" ^
 "$nodes+=@(Get-Command node.exe -All -CommandType Application -ErrorAction SilentlyContinue | Where-Object {$_.Source -like $apps} | ForEach-Object {$_.Source});" ^
 "try{$nodes+=@(Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' -ErrorAction SilentlyContinue | Where-Object {$_.PublisherId -eq '3k8sg7r9htsxt'} | ForEach-Object {Join-Path $_.InstallLocation 'dependencies\node\bin\node.exe'})}catch{};" ^
 "foreach($node in $nodes){if((Test-Path -LiteralPath $node -PathType Leaf) -and ((& $node -v) -match '^v24\.')){if($env:OK_CHECK){Write-Output 'Node 24 OK';exit 0};Start-Process -FilePath $node -ArgumentList 'panel.mjs' -WorkingDirectory (Get-Location).Path -WindowStyle Hidden;exit 0}};" ^
 "if(!$env:OK_CHECK){Add-Type -AssemblyName System.Windows.Forms; if([Windows.Forms.MessageBox]::Show('请安装 Node.js 24 x64 后重新打开。打开官方安装页面？ / Open the official Node 24 download page?','知迁 KnowFerry · Beta 1','YesNo') -eq 'Yes'){Start-Process 'https://nodejs.org/download/release/latest-v24.x/'}};exit 3"
set "result=%errorlevel%"
popd
if not "%result%"=="0" if not defined OK_CHECK pause
exit /b %result%
:failed
echo 请完整解压后再打开 Start.cmd / Extract all files before starting.
popd
if not defined OK_CHECK pause
exit /b 2

