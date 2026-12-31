; GemsForge "My AI Kit" installer for Windows (Inno Setup 6).
;
; What it does: copies the kit into the user's own app folder
; (%LOCALAPPDATA%\GemsForge\My AI Kit) and runs the kit's own setup script,
; Setup-MyAI.ps1 -NoPause, which makes "My AI Workspace", adds the rules
; (AGENTS.md) and the 10 skills, and never deletes anything.
;
; Workspace type: a wizard page asks personal, business or both and passes the
; answer to the script as -WorkspaceType. A silent install passes nothing, so
; the script keeps the remembered type (personal on a new computer), unless
; the install is started with /WORKSPACETYPE=personal|business|both.
;
; Where the workspace is: the script finds it (the order is in its own notes),
; also when it was moved, and writes the place to "My workspace location.txt"
; beside the rules. The installer reads that file for the workspace type, the
; Start-menu shortcut and "Open my workspace folder". /WORKSPACE=<folder> names
; the workspace by hand and is passed on as -WorkspaceFolder. When the script
; finds several workspaces or none on a computer that was set up before, stops
; looking before it has seen every folder, or is given a folder that isn't a
; workspace, it changes nothing: the wizard then asks for the folder (again,
; when the folder picked isn't a workspace), and a silent install finishes
; with "Setup script result: failed" and the reason in its log.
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
WelcomeLabel2=This sets up Codex, the AI helper in the ChatGPT app, with your own rules and 10 job skills.%n%nIt takes about a minute. It only adds folders and files in your own user folder, or in the workspace folder you choose yourself. It never deletes anything, never asks for a password and never sends anything over the internet.
FinishedHeadingLabel=All done! Your AI helper is set up.
FinishedLabel=Next: open the ChatGPT app, choose Codex, and open your folder "My AI Workspace" itself as the project. Under the message box, choose "Ask for approval", then choose "Review hooks" and trust your guard. Then send your first message: "Check my setup".%n%nThe guide below walks you through setting up your workspace, one step at a time.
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
Name: "{userprograms}\GemsForge\My AI Workspace"; Filename: "{code:WorkspaceDir}"

[Run]
Filename: "{app}\Start-Here.html"; Description: "Open the guide (Start Here)"; Flags: postinstall shellexec skipifsilent nowait
Filename: "{code:WorkspaceDir}"; Description: "Open my workspace folder"; Flags: postinstall shellexec skipifsilent nowait unchecked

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

var
  TypePage: TInputOptionWizardPage;
  // The workspace folder named by hand: /WORKSPACE=, or the folder picked when the wizard had to ask.
  NamedWorkspace: String;

// The usual place for the workspace.
function UsualWorkspace(): String;
begin
  Result := ExpandConstant('{%USERPROFILE}\My AI Workspace');
end;

// Where the workspace is: the folder named by hand, else the place the setup
// script remembered in "My workspace location.txt" beside the rules (when that
// folder is still there), else the usual place. Used for the workspace type,
// the Start-menu shortcut and "Open my workspace folder".
function WorkspaceDir(Param: String): String;
var
  Lines: TArrayOfString;
begin
  Result := NamedWorkspace;
  if Result <> '' then Exit;
  if LoadStringsFromFile(ExpandConstant('{%USERPROFILE}\.codex\My workspace location.txt'), Lines) then
    if GetArrayLength(Lines) > 0 then
      Result := Trim(Lines[0]);
  if (Result = '') or not DirExists(Result) then Result := UsualWorkspace();
end;

// True for the three workspace types Setup-MyAI.ps1 knows.
function IsWorkspaceType(Value: String): Boolean;
begin
  Result := (Value = 'personal') or (Value = 'business') or (Value = 'both');
end;

// The type an earlier run remembered: the first line of "My workspace type.txt"
// in the workspace. Empty when there is none or it isn't one of the three words.
function RememberedType(): String;
var
  Lines: TArrayOfString;
begin
  Result := '';
  if LoadStringsFromFile(WorkspaceDir('') + '\My workspace type.txt', Lines) then
    if GetArrayLength(Lines) > 0 then
      Result := Lowercase(Trim(Lines[0]));
  if not IsWorkspaceType(Result) then Result := '';
end;

// Adds the "What is this workspace for?" page after "What this setup does".
// It starts on the remembered type, or on personal.
procedure InitializeWizard();
var
  Remembered: String;
begin
  NamedWorkspace := RemoveBackslashUnlessRoot(Trim(ExpandConstant('{param:WORKSPACE|}')));
  TypePage := CreateInputOptionPage(wpInfoBefore, 'What is this workspace for?',
    'Pick one. You can change it later by running this setup again.',
    'Folders are only ever added, never removed.', True, False);
  TypePage.Add('Personal: my own taxes, home, real estate, shop, content and personal files');
  TypePage.Add('Business: my business files and my clients'' files');
  TypePage.Add('Both: all of them');
  Remembered := RememberedType();
  if Remembered = 'business' then
    TypePage.SelectedValueIndex := 1
  else if Remembered = 'both' then
    TypePage.SelectedValueIndex := 2
  else
    TypePage.SelectedValueIndex := 0;
end;

// The type to pass to the setup script: /WORKSPACETYPE= when given and valid,
// nothing in a silent install (the script keeps the remembered type), else the
// wizard page's answer. When the page is still on Personal and no remembered
// type could be read, nothing is passed either: the script then keeps the type
// of a workspace it finds (one that was moved), or uses personal.
function ChosenType(): String;
begin
  Result := Lowercase(ExpandConstant('{param:WORKSPACETYPE|}'));
  if Result <> '' then begin
    if not IsWorkspaceType(Result) then begin
      Log('Unknown /WORKSPACETYPE ignored: ' + Result);
      Result := '';
    end;
    Exit;
  end;
  if WizardSilent then Exit;
  if (TypePage.SelectedValueIndex = 0) and (RememberedType() = '') then Exit;
  case TypePage.SelectedValueIndex of
    1: Result := 'business';
    2: Result := 'both';
  else
    Result := 'personal';
  end;
end;

// The plain reason the setup script gave when it stopped: the text after
// "Something went wrong: " in its log. Empty when there is none.
function StopReason(LogFile: String): String;
var
  Lines: TArrayOfString;
  I, P: Integer;
begin
  Result := '';
  if not LoadStringsFromFile(LogFile, Lines) then Exit;
  for I := 0 to GetArrayLength(Lines) - 1 do begin
    P := Pos('Something went wrong: ', Lines[I]);
    if P > 0 then Result := Trim(Copy(Lines[I], P + 22, Length(Lines[I])));
  end;
end;

// Runs the setup script once and says whether it finished. Folder, when not
// empty, is passed as -WorkspaceFolder.
function RunSetupScript(Folder: String): Boolean;
var
  ResultCode: Integer;
  PowerShell, Script, LogFile, Rules, Params, WorkspaceType: String;
begin
  // {sysnative}: the 64-bit Windows PowerShell on 64-bit Windows (Setup itself is 32-bit).
  if IsWin64 then
    PowerShell := ExpandConstant('{sysnative}\WindowsPowerShell\v1.0\powershell.exe')
  else
    PowerShell := ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe');
  Script := ExpandConstant('{app}\Setup-MyAI.ps1');
  LogFile := ExpandConstant('{app}\setup-log.txt');
  Rules := ExpandConstant('{%USERPROFILE}\.codex\AGENTS.md');
  // Clearing PSModulePath first lets Windows PowerShell use its own modules even
  // when Setup was started from PowerShell 7, whose module paths break
  // built-in commands such as Get-FileHash in Windows PowerShell 5.1.
  WorkspaceType := ChosenType();
  if WorkspaceType <> '' then WorkspaceType := ' -WorkspaceType ' + WorkspaceType;
  if Folder <> '' then begin
    // A folder that ends in a backslash (the top of a drive, which the script
    // refuses) gets a second one, so the backslash can't swallow the closing quote.
    if Copy(Folder, Length(Folder), 1) = '\' then Folder := Folder + '\';
    WorkspaceType := WorkspaceType + ' -WorkspaceFolder "' + Folder + '"';
  end;
  Params := '/c "set "PSModulePath=" & "' + PowerShell + '" -NoProfile -ExecutionPolicy Bypass -File "' + Script + '" -NoPause' + WorkspaceType + ' > "' + LogFile + '" 2>&1"';
  Log('Running: cmd.exe ' + Params);
  if not Exec(ExpandConstant('{cmd}'), Params, ExpandConstant('{app}'), SW_HIDE, ewWaitUntilTerminated, ResultCode) then
    ResultCode := -1;
  Log('Setup script exit code: ' + IntToStr(ResultCode));
  Result := SetupSucceeded(LogFile, Rules);
end;

// True when the script stopped with a question the wizard can ask: which
// workspace, whether to make a new one, or another folder than the one given.
function NeedsFolder(Reason: String): Boolean;
begin
  Result := (Pos('I found more than one workspace', Reason) = 1) or (Pos('I stopped looking after', Reason) = 1)
    or (Pos('This computer was set up before', Reason) = 1) or (Pos('That folder isn''t a workspace', Reason) = 1);
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  LogFile, Reason, Folder: String;
  Ok: Boolean;
  Answer, Tries: Integer;
begin
  if CurStep <> ssPostInstall then Exit;
  LogFile := ExpandConstant('{app}\setup-log.txt');
  WizardForm.StatusLabel.Caption := 'Setting up your workspace, rules and skills...';
  Ok := RunSetupScript(NamedWorkspace);
  Reason := StopReason(LogFile);
  // The script changed nothing because it needs an answer (see NeedsFolder).
  // With a person at the wizard, ask for the folder and run it once more; a
  // folder that isn't a workspace is asked for again. A silent install never asks.
  Tries := 0;
  while (not Ok) and (not WizardSilent) and NeedsFolder(Reason) and (Tries < 5) do begin
    Tries := Tries + 1;
    Log('Setup script needs the workspace folder: ' + Reason);
    if Pos('That folder isn''t a workspace', Reason) = 1 then
      Answer := MsgBox('That folder isn''t a workspace, so I changed nothing yet.' + #13#10#13#10 +
        'Click OK and choose the folder My AI Workspace itself.', mbConfirmation, MB_OKCANCEL)
    else if Pos('I found more than one workspace', Reason) = 1 then
      Answer := MsgBox('I found more than one folder called My AI Workspace, so I changed nothing yet.' + #13#10#13#10 +
        'Click OK and choose the one you use.', mbConfirmation, MB_OKCANCEL)
    else if Pos('I stopped looking after', Reason) = 1 then
      Answer := MsgBox('I found a folder called My AI Workspace, but I stopped looking before I had seen every folder, so I changed nothing yet.' + #13#10#13#10 +
        'Click OK and choose the one you use.', mbConfirmation, MB_OKCANCEL)
    else
      Answer := MsgBox('This computer was set up before, but I couldn''t find your folder My AI Workspace, so I changed nothing yet.' + #13#10#13#10 +
        'Click Yes to choose the folder yourself (if you moved it).' + #13#10 +
        'Click No to make a new, empty workspace in your user folder.', mbConfirmation, MB_YESNOCANCEL);
    Folder := '';
    if (Answer = IDOK) or (Answer = IDYES) then begin
      Folder := UsualWorkspace();
      if not BrowseForFolder('Choose your workspace folder (My AI Workspace).', Folder, False) then Folder := '';
    end else if Answer = IDNO then
      Folder := UsualWorkspace();
    if Folder = '' then Break;
    NamedWorkspace := RemoveBackslashUnlessRoot(Folder);
    Ok := RunSetupScript(NamedWorkspace);
    Reason := StopReason(LogFile);
    if not Ok then NamedWorkspace := '';
  end;
  if Ok then begin
    Log('Setup script result: ok');
    // The Start-menu shortcut was made before the script ran. Point it at the
    // place the script used, which can be a workspace that was moved.
    try
      CreateShellLink(ExpandConstant('{userprograms}\GemsForge\My AI Workspace.lnk'), '', WorkspaceDir(''), '', '', '', 0, SW_SHOWNORMAL);
    except
      Log('Could not update the workspace shortcut: ' + GetExceptionMessage);
    end;
  end else begin
    Log('Setup script result: failed');
    if Reason <> '' then begin
      Log('Setup script reason: ' + Reason);
      Reason := Reason + #13#10#13#10;
    end;
    SuppressibleMsgBox('The setup of your AI helper didn''t finish. Nothing was deleted.' + #13#10#13#10 + Reason +
      'Please send this file to GemsForge:' + #13#10 + LogFile, mbError, MB_OK, IDOK);
  end;
end;
