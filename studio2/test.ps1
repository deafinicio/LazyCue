$ErrorActionPreference = 'Stop'
$filter = (Resolve-Path bundle/camera/LazyCueCamera.dll).Path
$registration = Start-Process regsvr32.exe -ArgumentList "/s ""$filter""" -PassThru -Wait
if ($registration.ExitCode) {throw 'DirectShow registration failed'}
try {
    $camera = Start-Process bundle/LazyCue.exe -ArgumentList '--studio-test --test-camera-input' -PassThru
    if (!$camera.WaitForExit(45000)) {
        Stop-Process -Id $camera.Id -Force
        throw 'Synthetic camera test timed out'
    }
    if ($camera.ExitCode -or !(Select-String -Path bundle/smoke.log -Pattern '^PASS CAMERA INPUT$')) {
        throw 'Synthetic camera did not reach Program'
    }
    $process = Start-Process bundle/LazyCue.exe -ArgumentList '--studio-test' -PassThru
    if (!$process.WaitForExit(60000)) {
        Stop-Process -Id $process.Id -Force
        throw 'Desktop start timeout'
    }
    if ($process.ExitCode -or !(Select-String -Path bundle/smoke.log -Pattern '^PASS$')) {
        throw "Studio test failed (code $($process.ExitCode))"
    }
} finally {
    if (Test-Path bundle/smoke.log) { Get-Content bundle/smoke.log }
    Start-Process regsvr32.exe -ArgumentList "/s /u ""$filter""" -Wait
}
