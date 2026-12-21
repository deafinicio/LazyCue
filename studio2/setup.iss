[Setup]
AppId=LazyCue.Studio2
AppName=LazyCue Studio 2
AppVersion=2.0.0-alpha.3
AppPublisher=LazyCue
AppPublisherURL=https://github.com/deafinicio/LazyCue
DefaultDirName={autopf}\LazyCue Studio 2
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\dist
OutputBaseFilename=LazyCue-Studio-2.0.0-alpha.3-x64
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
SetupIconFile=..\windows\lazycue.ico
LicenseFile=..\LICENSE
UninstallDisplayIcon={app}\LazyCue.exe
[Languages]
Name: "uk"; MessagesFile: "compiler:Languages\Ukrainian.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"
[Files]
Source: "..\bundle\*"; DestDir: "{app}"; Excludes: "LazyCueCamera.dll,smoke.log"; Flags: recursesubdirs ignoreversion
Source: "..\bundle\camera\LazyCueCamera.dll"; DestDir: "{app}\camera"; Flags: 64bit regserver ignoreversion
[Icons]
Name: "{autoprograms}\LazyCue Studio 2"; Filename: "{app}\LazyCue.exe"
Name: "{autodesktop}\LazyCue Studio 2"; Filename: "{app}\LazyCue.exe"
[Run]
Filename: "{app}\LazyCue.exe"; Description: "{cm:LaunchProgram,LazyCue Studio 2}"; Flags: postinstall nowait skipifsilent runasoriginaluser
