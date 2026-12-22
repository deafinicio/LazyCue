# Only run on a disposable Windows build runner.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true') { throw 'Requires disposable GitHub runner' }
$installer = (Get-ChildItem dist/*.exe -File | Select-Object -First 1).FullName
$dir = Join-Path $env:RUNNER_TEMP "LazyCue Studio 3 Alpha"
$key = 'Registry::HKEY_CLASSES_ROOT\CLSID\{94576A49-B520-44E3-8666-912BD3E70010}\InprocServer32'
if (Test-Path $key) { throw 'Unexpected existing class' }
$setup = Start-Process $installer -ArgumentList "/VERYSILENT /NORESTART /SUPPRESSMSGBOXES /DIR=""$dir""" -Wait -PassThru
if ($setup.ExitCode) { throw "Setup exit $($setup.ExitCode)" }
try {
    $name = 'LazyCue Studio 3 Alpha - Private LAN TCP 3000'
    $rule = Get-NetFirewallRule -DisplayName $name -ErrorAction Stop
    $portFilter = $rule | Get-NetFirewallPortFilter
    if ($rule.Profile -ne 'Private' -or $rule.Direction -ne 'Inbound' -or $rule.Action -ne 'Allow' -or
        $portFilter.LocalPort -ne '3000' -or $portFilter.Protocol -ne 'TCP' -or
        ($rule | Get-NetFirewallAddressFilter).RemoteAddress -notcontains 'LocalSubnet' -or
        ($rule | Get-NetFirewallApplicationFilter).Program -ne "$dir\LazyCue.exe") {throw 'Wrong LAN firewall scope'}
    # Check the same port update used by Settings before launching the installed app.
    foreach ($target in 38081,3000) {
        & "$env:SystemRoot\System32\netsh.exe" advfirewall firewall set rule "name=$name" "program=$dir\LazyCue.exe" dir=in protocol=TCP new "localport=$target" profile=private remoteip=LocalSubnet action=allow enable=yes
        if ($LASTEXITCODE) {throw 'Installer rule port update failed'}
        $changed = Get-NetFirewallRule -DisplayName $name -ErrorAction Stop
        if (($changed | Get-NetFirewallPortFilter).LocalPort -ne "$target" -or $changed.Profile -ne 'Private' -or
            ($changed | Get-NetFirewallAddressFilter).RemoteAddress -notcontains 'LocalSubnet') {throw 'LAN rule scope changed'}
    }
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
    if (Get-NetFirewallRule -DisplayName $name -ErrorAction SilentlyContinue) {throw 'LAN rule still present'}
    if ($remove.ExitCode -or (Test-Path $key)) { throw 'Camera was not removed' }
}
