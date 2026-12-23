[Setup]
AppId=LazyCue.Studio3Alpha
AppName=LazyCue Studio 3 Alpha
AppVersion=3.0.0-alpha.2
AppPublisher=LazyCue
AppPublisherURL=https://github.com/deafinicio/LazyCue
DefaultDirName={autopf}\LazyCue Studio 3 Alpha
PrivilegesRequired=admin
CloseApplications=yes
RestartApplications=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\dist
OutputBaseFilename=LazyCue-Studio-3.0.0-alpha.2-x64
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
SetupIconFile=..\windows\lazycue.ico
LicenseFile=..\LICENSE
UninstallDisplayIcon={app}\LazyCue.exe
[Languages]
Name: "uk"; MessagesFile: "compiler:Languages\Ukrainian.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"
[InstallDelete]
Type: files; Name: "{app}\camera\Sender.exe"
[Files]
Source: "..\bundle\*"; DestDir: "{app}"; Excludes: "LazyCueCamera.dll,smoke.log"; Flags: recursesubdirs ignoreversion
Source: "..\bundle\camera\LazyCueCamera.dll"; DestDir: "{app}\camera"; Flags: 64bit regserver ignoreversion
[Registry]
Root: HKLM; Subkey: "Software\Classes\CLSID\{{EFE17B07-E470-4544-9989-49A510D0FF05}"; ValueType: string; ValueData: "LazyCue MF"; Flags: uninsdeletekey; MinVersion: 10.0.22000
Root: HKLM; Subkey: "Software\Classes\CLSID\{{EFE17B07-E470-4544-9989-49A510D0FF05}\InprocServer32"; ValueType: string; ValueData: "{app}\mf\LazyCueMF.dll"; MinVersion: 10.0.22000
Root: HKLM; Subkey: "Software\Classes\CLSID\{{EFE17B07-E470-4544-9989-49A510D0FF05}\InprocServer32"; ValueType: string; ValueName: "ThreadingModel"; ValueData: "Both"; MinVersion: 10.0.22000
[Icons]
Name: "{autoprograms}\LazyCue Studio 3 Alpha"; Filename: "{app}\LazyCue.exe"
Name: "{autodesktop}\LazyCue Studio 3 Alpha"; Filename: "{app}\LazyCue.exe"
[Messages]
uk.FinishedLabel=Встановлення завершено. Відкрийте LazyCue Studio 3 Alpha через меню «Пуск» або ярлик на робочому столі.
en.FinishedLabel=Setup is complete. Open LazyCue Studio 3 Alpha from the Start menu or the desktop shortcut.
[CustomMessages]
uk.LanAccess=Дозволити LazyCue доступ із локальної підмережі у приватних мережах Windows (TCP 3000)
en.LanAccess=Allow LazyCue from the local subnet on Windows Private networks (TCP 3000)
uk.LanError=Не вдалося налаштувати правило LAN. Перевірте брандмауер Windows.
en.LanError=Could not configure LAN access. Check Windows Firewall.
[Tasks]
Name: lan; Description: "{cm:LanAccess}"

[Code]
const
  RuleName = 'LazyCue Studio 3 Alpha - Private LAN TCP 3000';

function Firewall(const Arguments: String): Boolean;
var
  ResultCode: Integer;
begin
  Result := Exec(ExpandConstant('{sys}\netsh.exe'), 'advfirewall firewall ' + Arguments,
    '', SW_HIDE, ewWaitUntilTerminated, ResultCode) and (ResultCode = 0);
end;

procedure RemoveLanRule;
begin
  Firewall('delete rule name="' + RuleName + '" program="' + ExpandConstant('{app}\LazyCue.exe') + '"');
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then begin
    RemoveLanRule;
    if WizardIsTaskSelected('lan') then begin
      if not Firewall('add rule name="' + RuleName + '" dir=in action=allow program="' +
        ExpandConstant('{app}\LazyCue.exe') + '" protocol=TCP localport=3000 remoteip=LocalSubnet profile=private enable=yes') then
        SuppressibleMsgBox(CustomMessage('LanError'), mbError, MB_OK, IDOK);
    end;
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usUninstall then RemoveLanRule;
end;
