$ErrorActionPreference = 'Stop'
$version = '44.13.3'
$archive = "electron-v$version-win32-x64.zip"
$release = "https://github.com/electron/electron/releases/download/v$version"
Invoke-WebRequest "$release/SHASUMS256.txt" -OutFile sums.txt
Invoke-WebRequest "$release/$archive" -OutFile $archive
$hash = (Get-FileHash $archive -Algorithm SHA256).Hash
if (!(Select-String -Path sums.txt -Pattern ("^" + $hash + "\s+\*?" + [regex]::Escape($archive) + "$"))) {throw 'Electron checksum mismatch'}
Expand-Archive $archive -DestinationPath bundle -Force
Rename-Item bundle/electron.exe LazyCue.exe
Remove-Item bundle/resources/default_app.asar
$dest = 'bundle/resources/app'
New-Item -Type Directory $dest | Out-Null
Copy-Item server.mjs,lib,public,package.json,package-lock.json,LICENSE,studio2 -Destination $dest -Recurse
Copy-Item windows/lazycue.ico "$dest/studio2/"
npm ci --prefix $dest --omit=dev --ignore-scripts
if ($LASTEXITCODE) {throw 'App dependencies missing'}
$manifest = Get-Content "$dest/package.json" -Raw | ConvertFrom-Json
$manifest | Add-Member -NotePropertyName main -NotePropertyValue 'studio2/main.mjs'
$manifest | Add-Member -NotePropertyName productName -NotePropertyValue 'LazyCue Studio 3 Alpha'
$manifest.name = 'lazycue-studio-3-alpha'
$manifest.version = '3.0.0-alpha.2'
$manifest | ConvertTo-Json -Depth 8 | Set-Content "$dest/package.json" -Encoding utf8NoBOM
$encoder = 'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1'
New-Item -Type Directory bundle/encoder | Out-Null
Invoke-WebRequest "$encoder/ffmpeg-win32-x64" -OutFile bundle/encoder/ffmpeg.exe
if ((Get-FileHash bundle/encoder/ffmpeg.exe).Hash -ne '04e1307997530f9cf2fe35cba2ca7e8875ca91da02f89d6c7243df819c94ad00') { throw 'FFmpeg checksum mismatch' }
foreach ($notice in 'LICENSE','README') {
    Invoke-WebRequest "$encoder/win32-x64.$notice" -OutFile "bundle/encoder/$notice.txt"
}
$protocols = & bundle/encoder/ffmpeg.exe -hide_banner -protocols
foreach ($proto in 'rtmp','rtmps','srt') {
    if (!($protocols -match "^\s+$proto$")) {throw "Missing protocol $proto"}
}
$choice = Get-Content studio2/audio-choice.js -Raw
$panel = (Get-Content studio2/scene-editor.cjs -Raw) + [Environment]::NewLine + (Get-Content studio2/panel.cjs -Raw)
Set-Content "$dest/studio2/panel.cjs" -Value ($choice + [Environment]::NewLine + $panel) -Encoding utf8NoBOM
# Driver availability is tested separately on the user's machine.
$codecs = & bundle/encoder/ffmpeg.exe -hide_banner -encoders
foreach ($codec in 'h264_amf','h264_nvenc','h264_qsv','libx264') {
    if (!($codecs -match "\s$codec\s")) {throw "Missing H.264 encoder $codec"}
    Write-Host "Included $codec"
}
