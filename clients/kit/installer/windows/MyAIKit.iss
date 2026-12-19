; GemsForge "My AI Kit" installer for Windows (Inno Setup 6).
;
; What it does: copies the kit into the user's own app folder
; (%LOCALAPPDATA%\GemsForge\My AI Kit) and runs the kit's own setup script,
; Setup-MyAI.ps1 -NoPause, which makes "My AI Workspace", adds the rules
; (AGENTS.md) and the 8 skills, and never deletes anything.
;
; Per-user install: no admin prompt. Uninstalling removes only the kit copy
; above, never the workspace, the rules or the skills (those are the client's).
;
; Build: iscc /DAppVersion=<the number in clients\kit\VERSION> MyAIKit.iss  (the CI workflow passes it)
; Output: ..\..\..\..\dist\client-kit\GemsForge-My-AI-Kit-Setup.exe
; Unsigned by owner decision (16 Dec 2026, story GemsForge/platform#162).

#ifndef AppVersion
  #error Pass the kit version: iscc /DAppVersion=<the number in clients\kit\VERSION> MyAIKit.iss
#endif
#define KitDir "..\.."

[Setup]
AppId={{6C3F2B7E-4A1D-4E8B-9F21-6B1A9C0D7E42}
AppName=GemsForge My AI Kit
AppVersion={#AppVersion}
AppVerName=GemsForge My AI Kit {#AppVersion}
AppPublisher=GemsForge LLC
AppPublisherURL=https://gemsforge.com
AppSupportURL=https://gemsforge.com
DefaultDirName={localappdata}\GemsForge\My AI Kit
DefaultGroupName=GemsForge
DisableWelcomePage=no
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=no
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=
WizardStyle=modern
WizardImageFile=wizard-large.bmp
WizardSmallImageFile=wizard-small.bmp
SetupIconFile=gemsforge.ico
UninstallDisplayIcon={app}\setup\gemsforge.ico
UninstallDisplayName=GemsForge My AI Kit
InfoBeforeFile=info-before.txt
OutputDir=..\..\..\..\dist\client-kit
OutputBaseFilename=GemsForge-My-AI-Kit-Setup
Compression=lzma2
SolidCompression=yes
SetupLogging=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Messages]
WelcomeLabel1=Welcome! Let's set up your AI helper.
WelcomeLabel2=This sets up Codex, the AI helper in the ChatGPT app, with your own rules and 8 job skills.%n%nIt takes about a minute. It only adds folders and files in your own user folder. It never deletes anything, never asks for a password and never sends anything over the internet.
FinishedHeadingLabel=All done! Your AI helper is set up.
FinishedLabel=Next: open the ChatGPT app, choose Codex, and open your folder "My AI Workspace" as the project. Under the message box, choose "Ask for approval".%n%nThe guide below walks you through it with pictures.
ClickFinish=Click Finish to close.

[Files]
Source: "{#KitDir}\Setup-MyAI.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#KitDir}\Start-Here.html"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#KitDir}\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#KitDir}\codex\*"; DestDir: "{app}\codex"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#KitDir}\setup\*"; DestDir: "{app}\setup"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "gemsforge.ico"; DestDir: "{app}\setup"; Flags: ignoreversion

[Icons]
Name: "{userprograms}\GemsForge\My AI helper guide"; Filename: "{app}\Start-Here.html"
Name: "{userprograms}\GemsForge\My AI Workspace"; Filename: "{%USERPROFILE}\My AI Workspace"

[Run]
Filename: "{app}\Start-Here.html"; Description: "Open the guide (Start Here)"; Flags: postinstall shellexec skipifsilent nowait
Filename: "{%USERPROFILE}\My AI Workspace"; Description: "Open my workspace folder"; Flags: postinstall shellexec skipifsilent nowait unchecked

[UninstallDelete]
Type: files; Name: "{app}\setup-log.txt"

[Code]
// Runs the kit's own setup script after the files are copied. Its output goes
// to {app}\setup-log.txt. Success is judged from what the script did, not from
// its exit code (Windows PowerShell can report 1 after a run that completed):
// the log must end with the script's "All done!" line and the rules file must
// exist. Otherwise setup says so in plain words and points to the log.
function SetupSucceeded(LogFile, Rules: String): Boolean;
var
  Output: AnsiString;
begin
  Result := FileExists(Rules) and LoadStringFromFile(LogFile, Output) and (Pos('All done!', String(Output)) > 0);
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  ResultCode: Integer;
  PowerShell, Script, LogFile, Rules, Params: String;
begin
  if CurStep <> ssPostInstall then Exit;
  // {sysnative}: the 64-bit Windows PowerShell on 64-bit Windows (Setup itself is 32-bit).
  if IsWin64 then
    PowerShell := ExpandConstant('{sysnative}\WindowsPowerShell\v1.0\powershell.exe')
  else
    PowerShell := ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe');
  Script := ExpandConstant('{app}\Setup-MyAI.ps1');
  LogFile := ExpandConstant('{app}\setup-log.txt');
  Rules := ExpandConstant('{%USERPROFILE}\.codex\AGENTS.md');
  WizardForm.StatusLabel.Caption := 'Setting up your workspace, rules and skills...';
  // Clearing PSModulePath first lets Windows PowerShell use its own modules even
  // when Setup was started from PowerShell 7, whose module paths break
  // built-in commands such as Get-FileHash in Windows PowerShell 5.1.
  Params := '/c "set "PSModulePath=" & "' + PowerShell + '" -NoProfile -ExecutionPolicy Bypass -File "' + Script + '" -NoPause > "' + LogFile + '" 2>&1"';
  Log('Running: cmd.exe ' + Params);
  if not Exec(ExpandConstant('{cmd}'), Params, ExpandConstant('{app}'), SW_HIDE, ewWaitUntilTerminated, ResultCode) then
    ResultCode := -1;
  Log('Setup script exit code: ' + IntToStr(ResultCode));
  if SetupSucceeded(LogFile, Rules) then
    Log('Setup script result: ok')
  else begin
    Log('Setup script result: failed');
    SuppressibleMsgBox('Something went wrong while setting up your AI helper. Nothing was deleted.' + #13#10#13#10 +
      'Please send this file to GemsForge:' + #13#10 + LogFile, mbError, MB_OK, IDOK);
  end;
end;
