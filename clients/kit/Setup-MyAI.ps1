<#
.SYNOPSIS
  Guided setup for your AI helper (Codex in the ChatGPT app on Windows).

.DESCRIPTION
  Walks you through setting up Codex with your own rules and job skills, one
  step at a time. It only creates folders and copies files into your own user
  folder. It never deletes anything, never asks for passwords and never sends
  anything over the internet. Running it again is safe: files that are already
  up to date are left alone, and any file it replaces is kept as a backup.

  What it sets up:
    - Your workspace folder (default: "My AI Workspace" in your user folder)
      with the folders for your workspace type:
        personal  Taxes, Home, Real estate, Shop, Content, Personal
        business  Ownership and compliance, Brand kit, Templates, Business
                  knowledge, Clients, Products and services, Marketing, Tools
        both      all of them
      Every type also gets Projects and To sort. The type is remembered in
      "My workspace type.txt" in the workspace; a later run without a choice
      keeps it. A new computer without a choice gets "personal".
    - "My filing system" in the workspace: what goes in which folder.
    - Your rules (AGENTS.md) in the workspace and in Codex's home folder
      (%USERPROFILE%\.codex), so Codex follows them in every chat.
    - "How my AI helper is set up" in the workspace: where everything lives
      and how to check or re-run the setup. Codex answers from it.
    - Your 9 job skills in %USERPROFILE%\.agents\skills, where Codex finds them.
      Skills you made yourself (folders that start with "my-") are left alone.

  Works in Windows PowerShell 5.1 and PowerShell 7.

.PARAMETER HomeDir
  The user folder to set up. Defaults to your own (%USERPROFILE%). Tests pass a
  temporary folder.

.PARAMETER WorkspaceName
  The name of your workspace folder.

.PARAMETER WorkspaceType
  Which folders to make: personal, business or both. Leave it out to keep the
  type an earlier run remembered (personal on a new computer). Folders are only
  ever added, never removed.

.PARAMETER NoPause
  Don't stop between steps and don't offer to open the download page. For tests.

.EXAMPLE
  Right-click Setup-MyAI.ps1 and choose "Run with PowerShell".
#>
[CmdletBinding()]
param(
  [string]$HomeDir = $env:USERPROFILE,
  [string]$WorkspaceName = 'My AI Workspace',
  [string]$WorkspaceType = '',
  [switch]$NoPause
)

$ErrorActionPreference = 'Stop'

# On any error, explain it in plain words and keep the window open, so a
# right-click "Run with PowerShell" run doesn't close before it can be read.
trap {
  Write-Host ''
  Write-Host ("Something went wrong: {0}" -f $_.Exception.Message) -ForegroundColor Red
  Write-Host 'Nothing was deleted. Take a screenshot of this window and send it to GemsForge.'
  if (-not $NoPause) { [void](Read-Host 'Press Enter to close') }
  break
}
$KitDir = Join-Path $PSScriptRoot 'codex'
$Stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
# The top-level folders of each workspace type. Every type also gets the shared
# ones. "My filing system.md" describes each folder; a test keeps that file,
# this list and Setup-MyAI.sh the same.
$PersonalFolders = @('Taxes', 'Home', 'Real estate', 'Shop', 'Content', 'Personal')
$BusinessFolders = @('Ownership and compliance', 'Brand kit', 'Templates', 'Business knowledge', 'Clients', 'Products and services', 'Marketing', 'Tools')
$SharedFolders = @('Projects', 'To sort', 'To sort/To delete')
$TypeFile = 'My workspace type.txt'
$Types = @('personal', 'business', 'both')
$StoreUrl = 'https://get.microsoft.com/installer/download/9PLM9XGG6VKS?cid=website_cta_psi'
$Summary = New-Object System.Collections.Generic.List[string]

# Prints a step heading in plain words.
function Show-Step([int]$Number, [string]$Title) {
  Write-Host ''
  Write-Host ("  ----------------------------------------------------------") -ForegroundColor DarkGreen
  Write-Host ("  Step {0} of 6   {1}" -f $Number, $Title) -ForegroundColor Green
  Write-Host ("  ----------------------------------------------------------") -ForegroundColor DarkGreen
}

# Prints a friendly "done" line for a step.
function Show-Done([string]$Text) {
  Write-Host ("  [ok] {0}" -f $Text) -ForegroundColor Cyan
}

# Copies one file only when the target doesn't exist yet, so the owner's own
# edits (a project note, for example) are never replaced.
function Add-KitFile([string]$From, [string]$To) {
  if (Test-Path -LiteralPath $To) { return }
  $dir = Split-Path -Parent $To
  if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  Copy-Item -LiteralPath $From -Destination $To
  $Summary.Add("Added: $To")
}

# Waits for Enter unless -NoPause was given.
function Wait-Next {
  if (-not $NoPause) { [void](Read-Host 'Press Enter to continue') }
}

# Copies one file. Skips it when the target already matches; otherwise keeps
# the old target as "<name>.backup-<time>" before replacing it. Never deletes.
function Copy-KitFile([string]$From, [string]$To) {
  $dir = Split-Path -Parent $To
  if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  if (Test-Path -LiteralPath $To) {
    $same = (Get-FileHash -LiteralPath $From).Hash -eq (Get-FileHash -LiteralPath $To).Hash
    if ($same) { $Summary.Add("Already up to date: $To"); return }
    Copy-Item -LiteralPath $To -Destination ("{0}.backup-{1}" -f $To, $Stamp)
    $Summary.Add("Updated (old copy kept as backup): $To")
  } else {
    $Summary.Add("Added: $To")
  }
  Copy-Item -LiteralPath $From -Destination $To -Force
}

if (-not (Test-Path -LiteralPath (Join-Path $KitDir 'AGENTS.md'))) {
  throw "The kit files are missing. Keep Setup-MyAI.ps1 next to the 'codex' folder it came with."
}
if (-not $HomeDir -or -not (Test-Path -LiteralPath $HomeDir)) {
  throw "Couldn't find your user folder ($HomeDir)."
}
$WorkspaceType = "$WorkspaceType".Trim().ToLower()
if ($WorkspaceType -and ($Types -notcontains $WorkspaceType)) {
  throw "I don't know the workspace type '$WorkspaceType'. Use personal, business or both."
}

Write-Host ''
Write-Host '  ==========================================================' -ForegroundColor DarkGreen
Write-Host '     G E M S F O R G E      Your AI helper setup' -ForegroundColor Green
Write-Host '     https://gemsforge.com' -ForegroundColor Cyan
Write-Host '  ==========================================================' -ForegroundColor DarkGreen
Write-Host ''
Write-Host '  Hi! I will set up your AI helper in 6 short steps.' -ForegroundColor White
Write-Host '  I explain each step, then wait for you. You only press Enter.'
Write-Host ''
Write-Host '  My promises:' -ForegroundColor Yellow
Write-Host '    * I only add folders and files in your own user folder.'
Write-Host '    * I never delete anything.'
Write-Host '    * I never ask for a password.'
Write-Host '    * I never send anything over the internet.'
Write-Host ''
Wait-Next

# Step 1: is the ChatGPT app (which includes Codex) installed?
Show-Step 1 'Check that the ChatGPT app with Codex is installed'
$CodexHome = Join-Path $HomeDir '.codex'
$app = $null
if (Get-Command Get-AppxPackage -ErrorAction SilentlyContinue) {
  # PowerShell 7 can refuse Appx calls outright; treat that as "not found".
  try { $app = Get-AppxPackage -Name '*ChatGPT*' -ErrorAction SilentlyContinue | Select-Object -First 1 } catch { $app = $null }
}
if (-not $app) { $app = Get-Command codex -ErrorAction SilentlyContinue }
if ($app) {
  Show-Done 'Found the ChatGPT app.'
} else {
  Write-Host "I couldn't find the ChatGPT app yet. Install it from the Microsoft Store, sign in, open Codex once, then run this setup again."
  Write-Host "Download page: $StoreUrl"
  if (-not $NoPause) {
    $answer = Read-Host 'Open the download page now? (y/n)'
    if ($answer -match '^(y|yes)$') { Start-Process $StoreUrl }
  }
  $Summary.Add('ChatGPT app not found yet: install it, then run this setup again.')
}
Wait-Next

# Step 2: workspace folders.
Show-Step 2 "Make your workspace folder, '$WorkspaceName'"
$Workspace = Join-Path $HomeDir $WorkspaceName
# The workspace type: what was asked for now, else what an earlier run
# remembered, else personal. Only one of the three words counts as remembered.
$TypePath = Join-Path $Workspace $TypeFile
# Only the letters of the first line count, so a file saved by a text editor
# with extra marks or spaces is still understood. A file that can't be read or
# understood is said in one plain line; the setup carries on.
$Remembered = ''
$TypeNote = ''
if (Test-Path -LiteralPath $TypePath) {
  try { $Remembered = ("$(Get-Content -LiteralPath $TypePath -TotalCount 1 -ErrorAction Stop)" -replace '[^A-Za-z]', '').ToLower() } catch { $Remembered = '' }
  if ($Types -notcontains $Remembered) { $Remembered = ''; $TypeNote = "I couldn't understand '$TypeFile'" }
}
$Asked = $WorkspaceType
if (-not $WorkspaceType) { $WorkspaceType = $Remembered }
if (-not $WorkspaceType) { $WorkspaceType = 'personal' }
if ($TypeNote) { Write-Host "  $TypeNote, so I used: $WorkspaceType." }
if (-not $Asked -and -not $NoPause) {
  Write-Host '  What is this workspace for?'
  Write-Host '    1  Personal: my own taxes, home, real estate, shop, content and personal files.'
  Write-Host "    2  Business: my business files and my clients' files."
  Write-Host '    3  Both: all of them.'
  Write-Host '  You can change this later by running the setup again. Folders are only ever added, never removed.'
  $answer = Read-Host "Type 1, 2 or 3, then press Enter (Enter alone keeps '$WorkspaceType')"
  switch ("$answer".Trim()) { '1' { $WorkspaceType = 'personal' } '2' { $WorkspaceType = 'business' } '3' { $WorkspaceType = 'both' } }
}
$TopFolders = @()
if ($WorkspaceType -ne 'business') { $TopFolders += $PersonalFolders }
if ($WorkspaceType -ne 'personal') { $TopFolders += $BusinessFolders }
$TopFolders += $SharedFolders
foreach ($name in $TopFolders) {
  $path = Join-Path $Workspace ($name -replace '/', [IO.Path]::DirectorySeparatorChar)
  if (-not (Test-Path -LiteralPath $path)) {
    New-Item -ItemType Directory -Path $path -Force | Out-Null
    $Summary.Add("Made folder: $path")
  }
}
# Remember the type for the next run and for "Check my setup". One word, so
# anyone can read it. Written only when it changed.
if ($Remembered -ne $WorkspaceType) {
  try {
    [IO.File]::WriteAllText($TypePath, "$WorkspaceType`n", (New-Object Text.ASCIIEncoding))
    $Summary.Add("Remembered your workspace type ($WorkspaceType): $TypePath")
  } catch {
    Write-Host "  I couldn't save your workspace type in '$TypeFile'. Your folders are fine; the next setup will ask again or use personal."
  }
}
Show-Done "Your workspace is at: $Workspace"
Write-Host "  Workspace type: $WorkspaceType. I only add folders; I never remove one."
Write-Host '  This is the one folder Codex works in. Find it in File Explorer under your name.'
Wait-Next

# Step 3: rules.
Show-Step 3 'Give Codex your rules'
$rules = Join-Path $KitDir 'AGENTS.md'
Copy-KitFile $rules (Join-Path $Workspace 'AGENTS.md')
Copy-KitFile $rules (Join-Path $CodexHome 'AGENTS.md')
# The setup facts Codex answers from. Kit-owned, like the rules: a newer kit
# replaces it and keeps the old copy as a backup.
$SetupGuide = 'How my AI helper is set up.md'
Copy-KitFile (Join-Path $KitDir $SetupGuide) (Join-Path $Workspace $SetupGuide)
# The filing map Codex reads before it files anything. Kit-owned too.
$FilingMap = 'My filing system.md'
Copy-KitFile (Join-Path $KitDir $FilingMap) (Join-Path $Workspace $FilingMap)
Show-Done 'Codex has your rules.'
Write-Host '  In every chat it will use plain words, ask before it changes or sends anything,'
Write-Host '  and keep your private things private.'
Wait-Next

# Step 4: skills. Only the kit's own skill folders are copied, file by file.
# A skill the owner made lives in the same place in a folder that starts with
# "my-"; no kit skill uses that start, so it is never replaced or removed.
Show-Step 4 'Give Codex your 9 job skills'
$SkillsFrom = Join-Path (Join-Path $KitDir '.agents') 'skills'
$SkillsTo = Join-Path (Join-Path $HomeDir '.agents') 'skills'
Get-ChildItem -LiteralPath $SkillsFrom -Directory | ForEach-Object {
  $skill = $_
  Get-ChildItem -LiteralPath $skill.FullName -File -Recurse | ForEach-Object {
    $relative = $_.FullName.Substring($skill.FullName.Length).TrimStart('\', '/')
    Copy-KitFile $_.FullName (Join-Path (Join-Path $SkillsTo $skill.Name) $relative)
  }
  Write-Host ("  - {0}" -f $skill.Name)
}

Show-Done 'Codex has your 9 job skills.'
Wait-Next

# Step 5: a starter project (added only when missing; never replaces the owner's notes).
# A starter file is added only when its top folder belongs to the workspace
# type. The note in Clients is the kit's own (it holds the rules for client
# files), so a newer kit replaces it and keeps the old copy as a backup. It is
# kept current whenever a Clients folder exists, whatever the type is now.
Show-Step 5 'Set up your first project'
$StarterFrom = Join-Path $KitDir 'workspace'
if (Test-Path -LiteralPath $StarterFrom) {
  Get-ChildItem -LiteralPath $StarterFrom -File -Recurse | ForEach-Object {
    $relative = $_.FullName.Substring($StarterFrom.Length).TrimStart('\', '/')
    $parts = @($relative -split '[\\/]')
    if (($parts -join '/') -eq 'Clients/Read me first.md') {
      if (Test-Path -LiteralPath (Join-Path $Workspace 'Clients') -PathType Container) { Copy-KitFile $_.FullName (Join-Path $Workspace $relative) }
      return
    }
    if ($TopFolders -notcontains $parts[0]) { return }
    Add-KitFile $_.FullName (Join-Path $Workspace $relative)
  }
}
Show-Done "Your first project is ready in: $(Join-Path $Workspace 'Projects')"
Write-Host "  It has a project note for Codex to read, and a short guide called 'How projects work'."
if ($WorkspaceType -ne 'business') {
  Write-Host "  You also get an empty accounts list in Personal and a shop catalog in Shop. Codex keeps them up to date."
}
if (Test-Path -LiteralPath (Join-Path $Workspace 'Clients') -PathType Container) {
  Write-Host "  Your Clients folder has a note called 'Read me first'. Read it before you put a client's file there."
}
Wait-Next

# Step 6: first steps.
Show-Step 6 'Try it'
Write-Host '1. Open the ChatGPT app and choose Codex.'
Write-Host "2. Open your workspace folder itself as the project, not the folder above it: $Workspace"
Write-Host "3. Under the message box, choose 'Ask for approval' so Codex checks with you before it changes anything."
Write-Host '4. Send your first message: "Check my setup". Codex only looks and tells you what it found.'
Write-Host '5. Then try one of these:'
Write-Host '   - "Help me make a checklist of my tax documents for this year."'
Write-Host '   - "Look at my Downloads folder and suggest a folder plan. Do not move anything yet."'
Write-Host '   - "Write a Facebook Marketplace listing for a wooden side table."'
Write-Host '   - "Give me 3 TikTok video ideas for this week."'
Write-Host '   - "Help me set up two-step login on my email, one step at a time."'
Write-Host '   - "Help me connect my Google Calendar to ChatGPT and add it to my accounts list."'

Write-Host ''
Write-Host 'What changed:' -ForegroundColor Green
foreach ($line in $Summary) { Write-Host "  $line" }
Write-Host ''
Write-Host '  All done! You can run this setup again any time; it only updates what changed.' -ForegroundColor Green

# Offer to open the workspace folder and the ChatGPT app. Skipped with -NoPause.
if (-not $NoPause) {
  $answer = Read-Host 'Open your workspace folder and the ChatGPT app now? (y/n)'
  if ($answer -match '^(y|yes)$') {
    try { Start-Process explorer.exe -ArgumentList ('"{0}"' -f $Workspace) } catch { Write-Host "Couldn't open the folder. Find it at: $Workspace" }
    $opened = $false
    try {
      $start = Get-StartApps | Where-Object { $_.Name -like 'ChatGPT*' } | Select-Object -First 1
      if ($start) { Start-Process ("shell:AppsFolder\{0}" -f $start.AppID); $opened = $true }
    } catch { $opened = $false }
    if (-not $opened) { Write-Host "I couldn't open ChatGPT for you. Open it from the Start menu, then choose Codex." }
  }
}
Wait-Next
