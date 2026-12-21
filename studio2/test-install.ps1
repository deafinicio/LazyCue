# Only run on a disposable Windows build runner.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true') { throw 'Requires disposable GitHub runner' }
$installer = (Get-ChildItem dist/*.exe -File | Select-Object -First 1).FullName
$dir = Join-Path $env:RUNNER_TEMP "LazyCue Studio 2"
$key = 'Registry::HKEY_CLASSES_ROOT\CLSID\{96948BD4-640C-4A80-8666-912BD3E70010}\InprocServer32'
if (Test-Path $key) { throw 'Unexpected existing class' }
$setup = Start-Process $installer -ArgumentList "/VERYSILENT /NORESTART /SUPPRESSMSGBOXES /DIR=""$dir""" -Wait -PassThru
if ($setup.ExitCode) { throw "Setup exit $($setup.ExitCode)" }
try {
    $dll = (Get-Item $key).GetValue('')
    if ($dll -ne "$dir\camera\LazyCueCamera.dll" -or !(Test-Path $dll)) { throw 'Wrong COM server' }
    $app = Start-Process "$dir\LazyCue.exe" -ArgumentList '--studio-test' -PassThru
    if (!$app.WaitForExit(60000)) {
        Stop-Process -Id $app.Id -Force
        throw 'Installed app timed out'
    }
    Get-Content "$dir\smoke.log"
    if ($app.ExitCode -or !(Select-String -Path "$dir\smoke.log" -Pattern '^PASS$')) {throw 'Installed app failed'}
} finally {
    $remove = Start-Process "$dir\unins000.exe" -ArgumentList '/VERYSILENT /NORESTART /SUPPRESSMSGBOXES' -Wait -PassThru
    if ($remove.ExitCode -or (Test-Path $key)) { throw 'Camera was not removed' }
}
