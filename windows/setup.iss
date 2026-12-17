[Setup]
AppId=OverlayStudio.Local
AppName=Overlazy
AppVersion=1.5.0
AppPublisher=Overlazy
AppPublisherURL=https://github.com/deafinicio/Overlazy
DefaultDirName={localappdata}\Programs\Overlazy
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\dist
OutputBaseFilename=Overlazy-Setup-1.5.0-x64
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
SetupIconFile=overlazy.ico
LicenseFile=..\LICENSE
UninstallDisplayIcon={app}\Overlazy.exe
[Languages]
Name: "uk"; MessagesFile: "compiler:Languages\Ukrainian.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"
[Files]
Source: "..\bundle\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion
[InstallDelete]
Type: files; Name: "{app}\OverlayStudio.exe"
Type: files; Name: "{autoprograms}\CueWeft.lnk"
Type: files; Name: "{autodesktop}\CueWeft.lnk"
Type: files; Name: "{autoprograms}\Overlay Studio.lnk"
Type: files; Name: "{autodesktop}\Overlay Studio.lnk"
[Icons]
Name: "{autoprograms}\Overlazy"; Filename: "{app}\Overlazy.exe"
Name: "{autodesktop}\Overlazy"; Filename: "{app}\Overlazy.exe"
[Run]
Filename: "{app}\Overlazy.exe"; Description: "{cm:LaunchProgram,Overlazy}"; Flags: postinstall nowait skipifsilent
