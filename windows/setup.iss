[Setup]
AppId=OverlayStudio.Local
AppName=CueWeft
AppVersion=1.2.0
AppPublisher=CueWeft
AppPublisherURL=https://github.com/deafinicio/Obs-weboverlay
DefaultDirName={localappdata}\Programs\Overlay Studio
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\dist
OutputBaseFilename=CueWeft-Setup-1.2.0-x64
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
UninstallDisplayIcon={app}\OverlayStudio.exe
[Languages]
Name: "uk"; MessagesFile: "compiler:Languages\Ukrainian.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"
[Files]
Source: "..\bundle\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion
[InstallDelete]
Type: files; Name: "{autoprograms}\Overlay Studio.lnk"
Type: files; Name: "{autodesktop}\Overlay Studio.lnk"
[Icons]
Name: "{autoprograms}\CueWeft"; Filename: "{app}\OverlayStudio.exe"
Name: "{autodesktop}\CueWeft"; Filename: "{app}\OverlayStudio.exe"
[Run]
Filename: "{app}\OverlayStudio.exe"; Description: "{cm:LaunchProgram,CueWeft}"; Flags: postinstall nowait skipifsilent
