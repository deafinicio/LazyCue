$ErrorActionPreference = 'Stop'
$revision = '3ed54c325e0ad71afcf4f246c07e5e17b3d7f2d2'
$dest = Join-Path $PWD 'bundle\camera'
New-Item -Type Directory -Force $dest | Out-Null
git init -q camera-src
git -C camera-src fetch --depth 1 https://github.com/schellingb/UnityCapture.git $revision
if ($LASTEXITCODE) { throw 'Camera source unavailable' }
git -C camera-src checkout -q --detach $revision
if ($LASTEXITCODE -or (git -C camera-src rev-parse HEAD) -ne $revision) { throw 'Unexpected revision' }
Copy-Item studio2/d3d11-read.hpp,studio2/readback.cpp,studio2/sender.cpp,studio2/framebus.hpp,studio2/resize-area.inl camera-src/Source
Push-Location camera-src/Source
try {
    cl /nologo /std:c++17 /O2 /EHsc /MT ../../test/framebus.cpp /Fe:bus-test.exe
    if ($LASTEXITCODE) {throw "FrameBus test build failed"}
    ./bus-test.exe
    if ($LASTEXITCODE) {throw "FrameBus test failed"}
    node ../../studio2/patch-camera.mjs
    if ($LASTEXITCODE) {throw 'Camera patch failed'}
    Copy-Item readback.cpp,d3d11-read.hpp,framebus.hpp,resize-area.inl $dest
    cl /nologo /std:c++17 /O2 /EHsc /MT ../../test/d3d11.cpp /Fe:d3d-test.exe /link d3d11.lib dxgi.lib
    if ($LASTEXITCODE) {throw 'D3D11 test build failed'}
    ./d3d-test.exe
    if ($LASTEXITCODE) {throw 'D3D11 readback failed'}
    cl /nologo /O2 /EHsc /MT ../../test/resize.cpp /Fe:resize-test.exe
    if ($LASTEXITCODE) {throw 'Scaler test build failed'}
    ./resize-test.exe
    if ($LASTEXITCODE) {throw 'Scaler test failed'}
    Copy-Item UnityCaptureFilter.cpp,shared.inl,Streams.cpp,Streams.h,UnityCaptureFilter.def,sender.cpp $dest
    msbuild UnityCaptureFilter.vcxproj /m /p:Configuration=Release /p:Platform=x64 /p:PlatformToolset=v143 /p:WindowsTargetPlatformVersion=10.0 /verbosity:minimal
    if ($LASTEXITCODE) { throw 'Filter build failed' }
    Copy-Item Build/Release-UnityCaptureFilter64/UnityCaptureFilter64.dll "$dest\LazyCueCamera.dll"
    $v = node --version
    $archive = "node-$v-headers.tar.gz"
    Invoke-WebRequest "https://nodejs.org/dist/$v/SHASUMS256.txt" -OutFile hashes.txt
    Invoke-WebRequest "https://nodejs.org/dist/$v/$archive" -OutFile $archive
    $hash = (Get-FileHash $archive).Hash
    if (!(Select-String -Path hashes.txt -Pattern ("^" + $hash + "\s+" + [regex]::Escape($archive) + "$"))) {throw 'Header checksum mismatch'}
    tar -xzf $archive
    if ($LASTEXITCODE) {throw 'Missing Node-API headers'}
    cl /nologo /std:c++17 /LD /O2 /EHsc /MT /I"node-$v/include/node" readback.cpp /link d3d11.lib dxgi.lib /out:"$dest\Readback.node"
    if ($LASTEXITCODE) {throw 'D3D11 readback build failed'}
    cl /nologo /LD /O2 /EHsc /MT /I"node-$v/include/node" sender.cpp /link /out:"$dest\Publisher.node"
    if ($LASTEXITCODE) { throw 'Frame publisher build failed' }
} finally { Pop-Location }
