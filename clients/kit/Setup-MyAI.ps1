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
      with folders for Taxes, Home, Real estate, Shop, Content, Personal and
      To sort.
    - Your rules (AGENTS.md) in the workspace and in Codex's home folder
      (%USERPROFILE%\.codex), so Codex follows them in every chat.
    - Your 7 job skills in %USERPROFILE%\.agents\skills, where Codex finds them.

  Works in Windows PowerShell 5.1 and PowerShell 7.

.PARAMETER HomeDir
  The user folder to set up. Defaults to your own (%USERPROFILE%). Tests pass a
  temporary folder.

.PARAMETER WorkspaceName
  The name of your workspace folder.

.PARAMETER NoPause
  Don't stop between steps and don't offer to open the download page. For tests.

.EXAMPLE
  Right-click Setup-MyAI.ps1 and choose "Run with PowerShell".
#>
[CmdletBinding()]
param(
  [string]$HomeDir = $env:USERPROFILE,
  [string]$WorkspaceName = 'My AI Workspace',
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
$Folders = @('Taxes', 'Home', 'Real estate', 'Shop', 'Content', 'Personal', 'To sort', (Join-Path 'To sort' 'To delete'))
$StoreUrl = 'https://get.microsoft.com/installer/download/9PLM9XGG6VKS?cid=website_cta_psi'
$Summary = New-Object System.Collections.Generic.List[string]

# Prints a step heading in plain words.
function Show-Step([int]$Number, [string]$Title) {
  Write-Host ''
  Write-Host ("Step {0} of 5: {1}" -f $Number, $Title) -ForegroundColor Green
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

Write-Host 'Welcome! This sets up your AI helper, step by step.' -ForegroundColor Green
Write-Host 'It only adds folders and files in your own user folder. It never deletes anything,'
Write-Host 'never asks for passwords and never sends anything over the internet.'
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
  Write-Host 'Found it. Good.'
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
foreach ($name in $Folders) {
  $path = Join-Path $Workspace $name
  if (-not (Test-Path -LiteralPath $path)) {
    New-Item -ItemType Directory -Path $path -Force | Out-Null
    $Summary.Add("Made folder: $path")
  }
}
Write-Host "Your workspace is at: $Workspace"
Wait-Next

# Step 3: rules.
Show-Step 3 'Give Codex your rules'
$rules = Join-Path $KitDir 'AGENTS.md'
Copy-KitFile $rules (Join-Path $Workspace 'AGENTS.md')
Copy-KitFile $rules (Join-Path $CodexHome 'AGENTS.md')
Write-Host 'Codex will now follow your rules in every chat: plain words, ask before changing or sending anything, keep your private things private.'
Wait-Next

# Step 4: skills.
Show-Step 4 'Give Codex your 7 job skills'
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
Wait-Next

# Step 5: first steps.
Show-Step 5 'Try it'
Write-Host '1. Open the ChatGPT app and choose Codex.'
Write-Host "2. Open your workspace folder as the project: $Workspace"
Write-Host "3. Under the message box, choose 'Ask for approval' so Codex checks with you before it changes anything."
Write-Host '4. Try one of these:'
Write-Host '   - "Help me make a checklist of my tax documents for this year."'
Write-Host '   - "Look at my Downloads folder and suggest a folder plan. Do not move anything yet."'
Write-Host '   - "Write a Facebook Marketplace listing for a wooden side table."'
Write-Host '   - "Give me 3 TikTok video ideas for this week."'
Write-Host '   - "Help me set up two-step login on my email, one step at a time."'

Write-Host ''
Write-Host 'What changed:' -ForegroundColor Green
foreach ($line in $Summary) { Write-Host "  $line" }
Write-Host ''
Write-Host 'All done. You can run this setup again any time; it only updates what changed.' -ForegroundColor Green
Wait-Next
