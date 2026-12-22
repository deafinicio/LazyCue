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
    Copy-Item ../../studio2/resize-area.inl .
    $start = $filter.IndexOf('void BGRResizeLinear()')
    $stop = $filter.IndexOf('void BGRMirrorHorizontal()')
    if ($start -lt 0 -or $stop -le $start) {throw 'Camera resize functions changed'}
    $filter = $filter.Substring(0,$start) + @'
void BGRResizeLinear() { Plan->rows<3>(BufIn,BufOut,RowStart,RowEnd); }
        void BGRAResizeLinear() { Plan->rows<4>(BufIn,BufOut,RowStart,RowEnd); }
'@ + [Environment]::NewLine + $filter.Substring($stop)
    $filter = $filter.Replace('#include <math.h>', '#include "resize-area.inl"')
    $filter = $filter.Replace('struct ProcessJob', "AreaPlan areaPlan;`n`tstruct ProcessJob")
    $filter = $filter.Replace('size_t Width, RowStart', 'const AreaPlan* Plan = nullptr; size_t Width, RowStart')
    $filter = $filter.Replace('//Multi-threaded image scaling', 'Job.Plan = &State->Owner->areaPlan; State->Owner->areaPlan.prepare(InWidth, InHeight, State->BufWidth, State->BufHeight);')
    if (!$filter.Contains('areaPlan.prepare') -or !$filter.Contains('AreaPlan areaPlan;')) {throw 'Camera scaling hooks missing'}
    Copy-Item resize-area.inl $dest
    cl /nologo /O2 /EHsc /MT ../../test/resize.cpp /Fe:resize-test.exe
    if ($LASTEXITCODE) {throw 'Scaler test build failed'}
    ./resize-test.exe
    if ($LASTEXITCODE) {throw 'Scaler test failed'}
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
