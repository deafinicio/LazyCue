$ErrorActionPreference = 'Stop'
$revision = '3ed54c325e0ad71afcf4f246c07e5e17b3d7f2d2'
$dest = Join-Path $PWD 'bundle\camera'
New-Item -Type Directory -Force $dest | Out-Null
git init -q camera-src
git -C camera-src fetch --depth 1 https://github.com/schellingb/UnityCapture.git $revision
if ($LASTEXITCODE) { throw 'Camera source unavailable' }
git -C camera-src checkout -q --detach $revision
if ($LASTEXITCODE -or (git -C camera-src rev-parse HEAD) -ne $revision) { throw 'Unexpected revision' }
Copy-Item studio2/sender.cpp camera-src/Source
Push-Location camera-src/Source
try {
    # Dedicated device class, property page and named objects, independent of Unity.
    $filter = Get-Content -Raw UnityCaptureFilter.cpp
    $filter = $filter.Replace('0x5c2cd55c, 0x92ad, 0x4999','0x96948bd4, 0x640c, 0x4a80').Replace('Unity Video Capture','LazyCue Virtual Camera')
    Set-Content UnityCaptureFilter.cpp $filter -Encoding utf8
    $shared = (Get-Content -Raw shared.inl).Replace('UnityCapture_', 'LazyCueStudio2_')
    # Wait on the same auto-reset event the DirectShow filter signals for each read.
    if (!$shared.Contains('bool SendIsReady()')) {throw 'Camera request API changed'}
    $shared = $shared.Replace('bool SendIsReady()', 'bool WaitForRequest() { return WaitForSingleObject(m_hWantFrameEvent, 200) == WAIT_OBJECT_0; } bool SendIsReady()')
    Set-Content shared.inl $shared -Encoding utf8
    Copy-Item UnityCaptureFilter.cpp,shared.inl,Streams.cpp,Streams.h,UnityCaptureFilter.def,sender.cpp $dest
    msbuild UnityCaptureFilter.vcxproj /m /p:Configuration=Release /p:Platform=x64 /p:PlatformToolset=v143 /p:WindowsTargetPlatformVersion=10.0 /verbosity:minimal
    if ($LASTEXITCODE) { throw 'Filter build failed' }
    Copy-Item Build/Release-UnityCaptureFilter64/UnityCaptureFilter64.dll "$dest\LazyCueCamera.dll"
    cl /nologo /O2 /MT sender.cpp /link /out:"$dest\Sender.exe"
    if ($LASTEXITCODE) { throw 'Frame sender build failed' }
} finally { Pop-Location }
