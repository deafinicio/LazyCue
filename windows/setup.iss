[Setup]
AppId=OverlayStudio.Local
AppName=Overlay Studio
AppVersion=1.1.0
AppPublisher=Overlay Studio
AppPublisherURL=https://github.com/deafinicio/Obs-weboverlay
DefaultDirName={localappdata}\Programs\Overlay Studio
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\dist
OutputBaseFilename=OverlayStudio-Setup-1.1.0-x64
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
UninstallDisplayIcon={app}\OverlayStudio.exe
[Languages]
Name: "uk"; MessagesFile: "compiler:Languages\Ukrainian.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"
[Files]
Source: "..\bundle\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion
[Icons]
Name: "{autoprograms}\Overlay Studio"; Filename: "{app}\OverlayStudio.exe"
Name: "{autodesktop}\Overlay Studio"; Filename: "{app}\OverlayStudio.exe"
[Run]
Filename: "{app}\OverlayStudio.exe"; Description: "{cm:LaunchProgram,Overlay Studio}"; Flags: postinstall nowait skipifsilent
