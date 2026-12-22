$ErrorActionPreference = 'Stop'
$revision = '626f8b19c5f367602f2e89c6b314573d3776c9df'
$root = $PWD.Path
$dest = Join-Path $root 'bundle\mf'
New-Item -Type Directory -Force $dest | Out-Null
git init -q mf-src
git -C mf-src fetch --depth 1 https://github.com/microsoft/Windows-Camera.git $revision
if ($LASTEXITCODE) { throw 'Camera sample unavailable' }
git -C mf-src checkout -q --detach $revision
if ($LASTEXITCODE -or (git -C mf-src rev-parse HEAD) -ne $revision) { throw 'Camera sample mismatch' }
Copy-Item mf-src/LICENSE "$dest\LICENSE.txt"
cl /nologo /std:c++17 /O2 /EHsc /MT test/compute.cpp /Fe:compute-test.exe
if ($LASTEXITCODE) { throw "NV12 test compile failed" }
./compute-test.exe
if ($LASTEXITCODE) { throw "NV12 comparison failed" }
cl /nologo /std:c++20 /EHsc /O2 /MT /DUNICODE /D_UNICODE studio2/mf/bridge.cpp /link mfplat.lib mfuuid.lib mfsensorgroup.lib ole32.lib advapi32.lib /out:"$dest\Bridge.exe"
if ($LASTEXITCODE) { throw 'MF session host build failed' }
Push-Location mf-src/Samples/VirtualCamera/VirtualCameraMediaSource
try {
    nuget install Microsoft.Windows.ImplementationLibrary -Version 1.0.250325.1 -OutputDirectory packages -ExcludeVersion -NonInteractive
    if ($LASTEXITCODE) { throw 'WIL restore failed' }
    Copy-Item "$root/studio2/mf/link.hpp" .
    node "$root/studio2/mf/patch.mjs"
    if ($LASTEXITCODE) { throw 'Sample adaptation failed' }
    $sources = (Get-ChildItem *.cpp).Name
    cl /MP2 /nologo /std:c++20 /EHsc /O2 /MT /LD /bigobj /DUNICODE /D_UNICODE /DWIN32_LEAN_AND_MEAN /Ipackages/Microsoft.Windows.ImplementationLibrary/include $sources /link /def:VirtualCameraMediaSource.def ole32.lib shlwapi.lib /out:"$dest\LazyCueMF.dll"
    if ($LASTEXITCODE) { throw 'MF component build failed' }
    Copy-Item *.cpp,*.h,*.def $dest
    Get-ChildItem packages/Microsoft.Windows.ImplementationLibrary/LICENSE* | Select-Object -First 1 | ForEach-Object {Copy-Item $_.FullName "$dest\WIL-LICENSE.txt"}
} finally { Pop-Location }
