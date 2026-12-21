[Setup]
AppId=LazyCue.Studio2
AppName=LazyCue Studio 2
AppVersion=2.0.2
AppPublisher=LazyCue
AppPublisherURL=https://github.com/deafinicio/LazyCue
DefaultDirName={autopf}\LazyCue Studio 2
PrivilegesRequired=admin
CloseApplications=yes
RestartApplications=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\dist
OutputBaseFilename=LazyCue-Studio-2.0.2-x64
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
[Messages]
uk.FinishedLabel=Встановлення завершено. Відкрийте LazyCue Studio 2 через меню «Пуск» або ярлик на робочому столі.
en.FinishedLabel=Setup is complete. Open LazyCue Studio 2 from the Start menu or the desktop shortcut.
