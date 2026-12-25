[Setup]
AppId={{6E0B7C52-3C0B-4E53-9C39-4D1B0B7A6C11}
AppName=MeisterCut
AppVersion=2.0.0
AppPublisher=meistergames
DefaultDirName={localappdata}\Programs\MeisterCut
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DisableProgramGroupPage=yes
DisableDirPage=yes
DisableReadyPage=yes
OutputDir=..\cikti
OutputBaseFilename=MeisterCut-Kurulum
SetupIconFile=simge.ico
UninstallDisplayIcon={app}\MeisterCut.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
[Languages]
Name: "tr"; MessagesFile: "compiler:Languages\Turkish.isl"
[InstallDelete]
Type: filesandordirs; Name: "{app}\_internal"
[Files]
Source: "..\dist\MeisterCut\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion
[Icons]
Name: "{autoprograms}\MeisterCut"; Filename: "{app}\MeisterCut.exe"
Name: "{autodesktop}\MeisterCut"; Filename: "{app}\MeisterCut.exe"
[Run]
Filename: "{app}\MeisterCut.exe"; Description: "MeisterCut'ı aç"; Flags: nowait postinstall skipifsilent
[UninstallDelete]
Type: filesandordirs; Name: "{userappdata}\MeisterCut\pencere"
