[Setup]
AppId=OverlayStudio.Local
AppName=LazyCue
AppVersion=1.7.0
AppPublisher=LazyCue
AppPublisherURL=https://github.com/deafinicio/LazyCue
DefaultDirName={localappdata}\Programs\LazyCue
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\dist
OutputBaseFilename=LazyCue-Setup-1.7.0-x64
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
SetupIconFile=lazycue.ico
LicenseFile=..\LICENSE
UninstallDisplayIcon={app}\LazyCue.exe
[Languages]
Name: "uk"; MessagesFile: "compiler:Languages\Ukrainian.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"
[Files]
Source: "..\bundle\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion
[InstallDelete]
Type: files; Name: "{app}\Overlazy.exe"
Type: files; Name: "{autoprograms}\Overlazy.lnk"
Type: files; Name: "{autodesktop}\Overlazy.lnk"
Type: files; Name: "{app}\OverlayStudio.exe"
Type: files; Name: "{autoprograms}\CueWeft.lnk"
Type: files; Name: "{autodesktop}\CueWeft.lnk"
Type: files; Name: "{autoprograms}\Overlay Studio.lnk"
Type: files; Name: "{autodesktop}\Overlay Studio.lnk"
[Icons]
Name: "{autoprograms}\LazyCue"; Filename: "{app}\LazyCue.exe"
Name: "{autodesktop}\LazyCue"; Filename: "{app}\LazyCue.exe"
[Run]
Filename: "{app}\LazyCue.exe"; Description: "{cm:LaunchProgram,LazyCue}"; Flags: postinstall nowait skipifsilent
