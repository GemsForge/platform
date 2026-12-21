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
    - Your workspace folder ("My AI Workspace" in your user folder, or where
      it is now if it was moved; see "Where your workspace is" below) with the
      folders for your workspace type:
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
    - The guard (PLAT-246) in %USERPROFILE%\.codex\hooks, run from hooks.json
      before every action: it stops a delete, a send or a client's file you
      didn't name. And the boundary: two marked blocks in Codex's config.toml so
      Codex works only in the workspace. A config.toml that already chooses its
      own sandbox or permissions is left alone.
    - Your 9 job skills in %USERPROFILE%\.agents\skills, where Codex finds them.
      Skills you made yourself (folders that start with "my-") are left alone.

  Where your workspace is. The setup never moves, copies, renames or deletes a
  workspace. It works out where yours is, in this order:
    1. The folder named with -WorkspaceFolder. It must be a workspace: it
       holds one of the kit's own files, or holds "My AI Workspace" (that one
       is used), or is itself named "My AI Workspace", or is empty. Any other
       folder, your whole user folder and the top of a drive are refused
       before anything changes. This is the one folder that may be outside
       your user folder.
    2. The place an earlier run remembered, if that folder is still there and
       still looks like a workspace. Every run writes it, as one line, to
       "My workspace location.txt" in %USERPROFILE%\.codex.
    3. A new computer: the usual place, "My AI Workspace" in your user folder.
    4. A computer that was set up before, with no remembered place: it looks
       for a folder named "My AI Workspace" that holds one of the kit's own
       files. First in your cloud-drive folders (OneDrive and the like), then
       Documents and Desktop, then the other folders in your user folder (not
       AppData, not hidden or system ones), at most 4 folders down and at most
       4,000 folders in all. It matches names only, never opens a file, stays
       inside your user folder and follows no links.
         - The usual place is there and nothing else was found: the usual place.
         - Exactly one found and the usual place isn't there: it uses the one
           found and says where.
         - More than one (the usual place counts), none, or it stopped at
           4,000 folders: it asks. With -NoPause it can't ask, so it changes
           nothing, says why and ends with code 3.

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

.PARAMETER WorkspaceFolder
  The full path of your workspace folder, for a workspace that was moved. It
  must be there already (only the usual place may be new) and it must be a
  workspace; see "Where your workspace is". Leave it out and the setup finds
  the workspace itself.

.PARAMETER NoPause
  Don't stop between steps and don't offer to open the download page. For tests.
  Tests also set the GEMSFORGE_LOOK_LIMIT variable: how many folders the look
  may see.

.EXAMPLE
  Right-click Setup-MyAI.ps1 and choose "Run with PowerShell".
#>
[CmdletBinding()]
param(
  [string]$HomeDir = $env:USERPROFILE,
  [string]$WorkspaceName = 'My AI Workspace',
  [string]$WorkspaceType = '',
  [string]$WorkspaceFolder = '',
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
# The kit's own files in the top of a workspace: how the setup tells a
# workspace from any other folder.
$Markers = @($TypeFile, 'My filing system.md', 'How my AI helper is set up.md')
# Where the workspace is, for the next run and for "Check my setup": one line
# in a file beside the rules.
$LocationName = 'My workspace location.txt'
# How many folders down the setup looks for a workspace that was moved, and
# how many folders it sees at most before it stops looking. Tests lower the
# second number with GEMSFORGE_LOOK_LIMIT; it is not an option for people.
$LookDepth = 4
$LookLimit = 4000
if ("$env:GEMSFORGE_LOOK_LIMIT" -match '^[0-9]+$') { $LookLimit = [int]$env:GEMSFORGE_LOOK_LIMIT }
$StoreUrl = 'https://get.microsoft.com/installer/download/9PLM9XGG6VKS?cid=website_cta_psi'
$Summary = New-Object System.Collections.Generic.List[string]
# The guard hook's files, copied to the hooks folder in Codex's home folder,
# and the hook settings that run it (PLAT-246).
$HookFiles = @('client-guard.ps1', 'client-guard-rules.json')
$HooksTemplate = [IO.File]::ReadAllText((Join-Path (Join-Path $KitDir 'hooks') 'hooks.template.json'))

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

# Writes text as a kit file, the same way as Copy-KitFile (skip when the same,
# else back up the old copy). Used for the files the setup fills in itself.
function Copy-KitText([string]$Text, [string]$To) {
  $dir = Split-Path -Parent $To
  if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  $utf8 = New-Object Text.UTF8Encoding $false
  if (Test-Path -LiteralPath $To) {
    if ([IO.File]::ReadAllText($To) -ceq $Text) { $Summary.Add("Already up to date: $To"); return }
    Copy-Item -LiteralPath $To -Destination ("{0}.backup-{1}" -f $To, $Stamp)
    $Summary.Add("Updated (old copy kept as backup): $To")
  } else {
    $Summary.Add("Added: $To")
  }
  [IO.File]::WriteAllText($To, $Text, $utf8)
}

# A string as it goes inside JSON quotes.
function ConvertTo-JsonText([string]$Text) { return $Text.Replace('\', '\\').Replace('"', '\"') }

# The boundary (PLAT-246) in Codex's settings file, config.toml. The kit's two
# marked blocks from boundary.toml are put back at the top and the end; every
# other line stays as it was. A file that already chooses its own sandbox or
# permissions is left alone: returns 'own'. Otherwise 'set'.
function Set-Boundary([string]$ConfigFile, [string]$WorkspacePath) {
  $parts = [IO.File]::ReadAllText((Join-Path (Join-Path $KitDir 'hooks') 'boundary.toml')) -split "(?m)^---\r?\n"
  $place = $WorkspacePath.Replace('\', '\\').Replace('"', '\"')
  $top = $parts[0].Replace("`r", '')
  $bottom = $parts[1].Replace("`r", '').Replace('__WORKSPACE__', $place)
  $old = ''
  if (Test-Path -LiteralPath $ConfigFile -PathType Leaf) { $old = [IO.File]::ReadAllText($ConfigFile) }
  $rest = [regex]::Replace($old, '(?ms)^# >>> GemsForge kit: (boundary choice|boundary profile)\b.*?^# <<< GemsForge kit: \1[^\n]*(\n|$)', '')
  if ($rest -match '(?m)^\s*(default_permissions|sandbox_mode)\s*=' -or $rest -match '(?m)^\s*\[(permissions\.gemsforge-workspace|sandbox_workspace_write)') { return 'own' }
  $rest = $rest.Trim("`r", "`n")
  $new = $top
  if ($rest) { $new += "`n$rest`n" }
  $new += "`n$bottom"
  Copy-KitText $new $ConfigFile
  return 'set'
}

# True when a folder holds one of the kit's own files. Names only; no file is opened.
function Test-Workspace([string]$Path) {
  foreach ($marker in $Markers) {
    if (Test-Path -LiteralPath (Join-Path $Path $marker) -PathType Leaf) { return $true }
  }
  return $false
}

# True for a link to another place (a symbolic link or a junction). A cloud
# drive's own folders are not links, so they are still looked in.
function Test-Link($Item) {
  if (-not ($Item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { return $false }
  try { return [bool]$Item.LinkType } catch { return $false }
}

# True when this computer was set up before: an earlier run left the location
# file or one of the kit's own skills. The owner's own Codex rules don't count.
function Test-KitWasHere {
  if (Test-Path -LiteralPath $LocationFile -PathType Leaf) { return $true }
  $installed = Join-Path (Join-Path $HomeDir '.agents') 'skills'
  foreach ($skill in @(Get-ChildItem -LiteralPath (Join-Path (Join-Path $KitDir '.agents') 'skills') -Directory)) {
    if (Test-Path -LiteralPath (Join-Path (Join-Path $installed $skill.Name) 'SKILL.md') -PathType Leaf) { return $true }
  }
  return $false
}

# The folders the setup looks in for a workspace that was moved, in the order
# it looks: cloud-drive folders first, then Documents and Desktop, then the
# other folders in the user folder (a library synced from SharePoint or Teams
# is one of those). Only real folders inside the user folder; not hidden or
# system ones, not AppData, and not the usual place.
function Get-LookRoots {
  $roots = New-Object System.Collections.Generic.List[string]
  $skip = [IO.FileAttributes]::Hidden -bor [IO.FileAttributes]::System
  $names = @($env:OneDrive, $env:OneDriveCommercial, $env:OneDriveConsumer)
  foreach ($pattern in @('OneDrive*', 'Dropbox*', 'Google Drive*', 'iCloudDrive*')) {
    $names += @(Get-ChildItem -LiteralPath $HomeFull -Directory -Filter $pattern -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
  }
  $names += @((Join-Path $HomeFull 'Documents'), (Join-Path $HomeFull 'Desktop'))
  $names += @(Get-ChildItem -LiteralPath $HomeFull -Directory -Force -ErrorAction SilentlyContinue | Where-Object {
      -not $_.Name.StartsWith('.') -and -not ($_.Attributes -band $skip) -and (@('AppData', 'Library', $WorkspaceName) -notcontains $_.Name)
    } | ForEach-Object { $_.FullName })
  $inside = $HomeFull.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
  foreach ($name in $names) {
    if (-not $name -or -not (Test-Path -LiteralPath $name -PathType Container)) { continue }
    $item = Get-Item -LiteralPath $name -Force
    if (-not $item.FullName.StartsWith($inside, [StringComparison]::OrdinalIgnoreCase)) { continue }
    if (Test-Link $item) { continue }
    if ($roots -notcontains $item.FullName) { $roots.Add($item.FullName) }
  }
  return $roots
}

# Looks for a workspace that was moved and returns each one found. It matches
# the folder name and the kit's own file names; it never opens a file, follows
# no links, skips hidden and system folders, goes at most $LookDepth folders
# down and doesn't look inside a workspace it found. It finishes one folder
# from Get-LookRoots before the next, and looks in at most $LookLimit folders
# (the folders at the deepest level are only seen by name, so they don't
# count): $script:LookStopped is true when it stopped there, so the list may
# not be complete.
function Find-Workspaces {
  $found = New-Object System.Collections.Generic.List[string]
  $skip = [IO.FileAttributes]::Hidden -bor [IO.FileAttributes]::System
  $script:LookStopped = $false
  $seen = 0
  foreach ($root in @(Get-LookRoots)) {
    if ($script:LookStopped) { break }
    $queue = New-Object System.Collections.Queue
    $queue.Enqueue([pscustomobject]@{ Path = $root; Depth = 0 })
    while ($queue.Count -gt 0 -and -not $script:LookStopped) {
      $here = $queue.Dequeue()
      $children = @()
      try { $children = @(Get-ChildItem -LiteralPath $here.Path -Directory -Force -ErrorAction Stop | Sort-Object Name) } catch { $children = @() }
      foreach ($child in $children) {
        if ($child.Name.StartsWith('.') -or ($child.Attributes -band $skip) -or (Test-Link $child)) { continue }
        if ($child.Name -eq $WorkspaceName) {
          $seen++
          if ((Test-Workspace $child.FullName) -and ($found -notcontains $child.FullName)) { $found.Add($child.FullName) }
        } elseif ($here.Depth + 1 -lt $LookDepth) {
          $seen++
          $queue.Enqueue([pscustomobject]@{ Path = $child.FullName; Depth = $here.Depth + 1 })
        }
        # One more than it may look in means there was more.
        if ($seen -gt $LookLimit) { $script:LookStopped = $true; break }
      }
    }
  }
  return $found
}

# The real place of a folder, with every link and junction followed and a
# substituted drive letter (subst) replaced by the folder it stands for.
function Get-RealPath([string]$Path) {
  $full = [IO.Path]::GetFullPath($Path)
  if ($env:OS -eq 'Windows_NT') {
    try {
      foreach ($line in @(& subst.exe 2>$null)) {
        if ("$line" -match '^([A-Za-z]:)\\: => (.+)$' -and $full.StartsWith($Matches[1], [StringComparison]::OrdinalIgnoreCase)) {
          $full = [IO.Path]::GetFullPath((Join-Path $Matches[2] $full.Substring(2).TrimStart('\')))
          break
        }
      }
    } catch { }
  }
  for ($round = 0; $round -lt 40; $round++) {
    $root = [IO.Path]::GetPathRoot($full)
    $parts = @($full.Substring($root.Length).Split([char[]]@('\', '/'), [StringSplitOptions]::RemoveEmptyEntries))
    $here = $root
    $next = ''
    for ($i = 0; $i -lt $parts.Count; $i++) {
      $here = Join-Path $here $parts[$i]
      $item = $null
      try { $item = Get-Item -LiteralPath $here -Force -ErrorAction Stop } catch { $item = $null }
      if (-not $item -or -not (Test-Link $item)) { continue }
      $target = "$(@($item.Target)[0])" -replace '^\\\?\?\\', ''
      if (-not $target) { continue }
      if (-not [IO.Path]::IsPathRooted($target)) { $target = Join-Path (Split-Path -Parent $here) $target }
      for ($j = $i + 1; $j -lt $parts.Count; $j++) { $target = Join-Path $target $parts[$j] }
      $next = [IO.Path]::GetFullPath($target)
      break
    }
    if (-not $next) { break }
    $full = $next
  }
  $root = [IO.Path]::GetPathRoot($full)
  if ($full.Length -gt $root.Length) { $full = $full.TrimEnd('\', '/') }
  return $full
}

# True when a folder is the whole user folder or the top of a drive, by its
# real place, so a link, a junction or a substituted drive letter that leads
# to either one counts too.
function Test-HomeOrTop([string]$Path) {
  $real = Get-RealPath $Path
  if ($real -eq [IO.Path]::GetPathRoot($real)) { return $true }
  return [string]::Equals($real, $HomeReal, $PathCompare)
}

# True when a remembered place can still be used: it looks like a workspace
# (one of the kit's own files, or the workspace's name) and isn't the whole
# user folder. Anything else in the location file is ignored.
function Test-Remembered([string]$Path) {
  try {
    if (-not $Path -or -not [IO.Path]::IsPathRooted($Path) -or -not (Test-Path -LiteralPath $Path -PathType Container)) { return $false }
    if (Test-HomeOrTop $Path) { return $false }
    return (Test-Workspace $Path) -or ((Split-Path -Leaf $Path.TrimEnd('\', '/')) -eq $WorkspaceName)
  } catch { return $false }
}

# Checks a folder named as the workspace and returns its full path. It must be
# there already (only the usual place may be new) and it must be a workspace:
# it holds one of the kit's own files, or it holds the workspace (then the
# workspace inside it is used), or it is named like the workspace, or it is
# empty. Any other folder is refused before anything changes, and so are the
# whole user folder and the top of a drive.
function Resolve-NamedFolder([string]$Named) {
  if (-not (Test-Path -LiteralPath $Named -PathType Container)) {
    if ($Named -eq $Usual) { return $Usual }
    throw "I couldn't find the folder you chose ($Named). Check it and run the setup again."
  }
  $full = (Resolve-Path -LiteralPath $Named).ProviderPath
  if ($full.Length -gt [IO.Path]::GetPathRoot($full).Length) { $full = $full.TrimEnd('\', '/') }
  $refused = "That folder isn't a workspace. Choose the folder $WorkspaceName itself. You chose: $full"
  if (Test-HomeOrTop $full) { Stop-WithoutAsking $refused }
  if (Test-Workspace $full) { return $full }
  $inner = Join-Path $full $WorkspaceName
  if (Test-Path -LiteralPath $inner -PathType Container) {
    if (Test-HomeOrTop $inner) { Stop-WithoutAsking $refused }
    Write-Host '  The folder you chose holds your workspace, so I used the workspace inside it.'
    return $inner
  }
  if ((Split-Path -Leaf $full) -eq $WorkspaceName) { return $full }
  $empty = $false
  try { $empty = @(Get-ChildItem -LiteralPath $full -Force -ErrorAction Stop | Select-Object -First 1).Count -eq 0 } catch { $empty = $false }
  if ($empty) { return $full }
  Stop-WithoutAsking $refused
}

# Lets you choose a folder: the Windows folder chooser, or, where there is
# none, the folder's full path typed in. Returns nothing when you cancel.
function Select-Folder {
  if ($env:OS -eq 'Windows_NT') {
    try {
      Add-Type -AssemblyName System.Windows.Forms
      $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
      $dialog.Description = "Choose your workspace folder ($WorkspaceName)."
      $dialog.ShowNewFolderButton = $false
      if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { return $dialog.SelectedPath }
      return ''
    } catch { }
  }
  return "$(Read-Host 'Type or paste the full path of your workspace folder, then press Enter')".Trim().Trim('"')
}

# Stops a run before anything changed, when it can't ask or was given a folder
# that isn't a workspace: says why in the same words as any other error, and
# ends with code 3.
function Stop-WithoutAsking([string]$Why) {
  Write-Host ''
  Write-Host ("Something went wrong: {0}" -f $Why) -ForegroundColor Red
  Write-Host 'Nothing was deleted. Take a screenshot of this window and send it to GemsForge.'
  if (-not $NoPause) { [void](Read-Host 'Press Enter to close') }
  exit 3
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
$HomeFull = (Resolve-Path -LiteralPath $HomeDir).ProviderPath
$PathCompare = [StringComparison]::Ordinal
if ($env:OS -eq 'Windows_NT') { $PathCompare = [StringComparison]::OrdinalIgnoreCase }
$HomeReal = Get-RealPath $HomeFull
$Usual = Join-Path $HomeDir $WorkspaceName
$CodexHome = Join-Path $HomeDir '.codex'
$LocationFile = Join-Path $CodexHome $LocationName
$Workspace = ''
# A folder named by hand is checked now, before anything is shown or changed.
$WorkspaceFolder = "$WorkspaceFolder".Trim().Trim('"')
if ($WorkspaceFolder) { $Workspace = Resolve-NamedFolder $WorkspaceFolder }
# Then the place an earlier run remembered, if it can still be used.
$Saved = ''
if (Test-Path -LiteralPath $LocationFile -PathType Leaf) {
  try { $Saved = "$(Get-Content -LiteralPath $LocationFile -TotalCount 1 -Encoding UTF8 -ErrorAction Stop)".Trim() } catch { $Saved = '' }
}
if (-not $Workspace -and (Test-Remembered $Saved)) { $Workspace = $Saved }
# The first promise. A workspace folder that was named, now or in an earlier
# run, can be outside the user folder; then the promise names it.
$Promise = 'I only add folders and files in your own user folder.'
if ($Workspace -and (Test-Path -LiteralPath $Workspace -PathType Container)) {
  $inside = $HomeReal.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
  if (-not ((Get-RealPath $Workspace) + [IO.Path]::DirectorySeparatorChar).StartsWith($inside, $PathCompare)) {
    $Promise = "I only add folders and files in your own user folder and in the workspace folder you chose: $Workspace."
  }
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
Write-Host "    * $Promise"
Write-Host '    * I never delete anything.'
Write-Host '    * I never ask for a password.'
Write-Host '    * I never send anything over the internet.'
Write-Host ''
Wait-Next

# Step 1: is the ChatGPT app (which includes Codex) installed?
Show-Step 1 'Check that the ChatGPT app with Codex is installed'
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
# Where the workspace is (the order is in the notes at the top of this file).
# A named or remembered place is already known. Nothing has been changed yet,
# so stopping here leaves everything as it was.
if (-not $Workspace -and -not (Test-KitWasHere)) { $Workspace = $Usual }
if (-not $Workspace) {
  # Set up before, and no place remembered: look once, also when the usual
  # place is there, because an older setup may have made a second, empty
  # workspace there after the real one was moved.
  $Found = @(Find-Workspaces)
  $Stopped = $script:LookStopped
  $LimitWords = $LookLimit.ToString('N0', [Globalization.CultureInfo]::InvariantCulture)
  $UsualIsThere = Test-Path -LiteralPath $Usual -PathType Container
  $List = @()
  if ($UsualIsThere -and $Found.Count -eq 0) {
    $Workspace = $Usual
    if ($Stopped) { Write-Host "  I stopped looking after $LimitWords folders and found no other workspace, so I used the usual place." }
  } elseif ($UsualIsThere) {
    $List = @($Usual) + $Found
  } elseif ($Found.Count -eq 1 -and -not $Stopped) {
    $Workspace = $Found[0]
    Write-Host "  I found your workspace here: $Workspace"
  } elseif ($Found.Count -ge 1) {
    $List = $Found
  }
  if ($List.Count -gt 0) {
    if ($List.Count -gt 1) {
      Write-Host '  I found more than one workspace:'
      $Why = "I found more than one workspace and I can't ask which one to use, so I changed nothing. Run the setup yourself and pick one, or ask GemsForge."
    } else {
      Write-Host "  I found one workspace, but I stopped looking after $LimitWords folders, so there may be another:"
      $Why = "I stopped looking after $LimitWords folders, so I can't be sure I found the right workspace, and I can't ask, so I changed nothing. Run the setup yourself and pick one, or ask GemsForge."
    }
    for ($i = 0; $i -lt $List.Count; $i++) { Write-Host ("    {0}  Workspace found: {1}" -f ($i + 1), $List[$i]) }
    if ($List.Count -gt 1 -and $Stopped) { Write-Host "  I stopped looking after $LimitWords folders, so there may be more." }
    if ($NoPause) { Stop-WithoutAsking $Why }
    $answer = "$(Read-Host 'Type the number of the one to use, or c to choose a folder yourself, then press Enter (Enter alone stops the setup)')".Trim()
    if ($answer -match '^[cC]$') {
      $picked = Select-Folder
      if ($picked) { $Workspace = Resolve-NamedFolder $picked }
    } elseif ($answer -match '^[0-9]+$' -and [int]$answer -ge 1 -and [int]$answer -le $List.Count) {
      $Workspace = $List[[int]$answer - 1]
    }
  } elseif (-not $Workspace) {
    if (-not $Stopped) {
      Write-Host "  This computer was set up before, but I couldn't find your workspace folder, '$WorkspaceName'."
      Write-Host "  I looked in the usual place, your cloud-drive folders, Documents, Desktop and the other folders in your user folder, $LookDepth folders down."
      $Why = "This computer was set up before, but I couldn't find your workspace folder and I can't ask what to do, so I changed nothing. If you moved it, run the setup yourself and choose the folder, or ask GemsForge."
    } else {
      Write-Host "  This computer was set up before, but I stopped looking for your workspace folder, '$WorkspaceName', after $LimitWords folders without finding it."
      $Why = "This computer was set up before, but I stopped looking for your workspace folder after $LimitWords folders without finding it, and I can't ask what to do, so I changed nothing. If you moved it, run the setup yourself and choose the folder, or ask GemsForge."
    }
    if ($NoPause) { Stop-WithoutAsking $Why }
    $answer = "$(Read-Host "Type c to choose your workspace folder yourself, or y to make a new, empty workspace in $Usual, then press Enter (Enter alone stops the setup)")".Trim()
    if ($answer -match '^[cC]$') {
      $picked = Select-Folder
      if ($picked) { $Workspace = Resolve-NamedFolder $picked }
    } elseif ($answer -match '^(y|yes)$') {
      $Workspace = $Usual
    }
  }
  if (-not $Workspace) {
    Write-Host '  Setup stopped. Nothing changed.'
    if (-not $NoPause) { [void](Read-Host 'Press Enter to close') }
    exit 0
  }
}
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
# Remember the place for the next run and for "Check my setup". One line, so
# anyone can read it. Written only when it changed. The file starts with a
# byte order mark so the Windows installer reads a name with accents correctly.
if ($Saved -ne $Workspace) {
  try {
    if (-not (Test-Path -LiteralPath $CodexHome)) { New-Item -ItemType Directory -Path $CodexHome -Force | Out-Null }
    [IO.File]::WriteAllText($LocationFile, "$Workspace`n", (New-Object Text.UTF8Encoding $true))
    $Summary.Add("Remembered where your workspace is: $LocationFile")
  } catch {
    Write-Host "  I couldn't save where your workspace is in '$LocationName'. Your folders are fine; the next setup will look for it again."
  }
}
Show-Done "Your workspace is at: $Workspace"
Write-Host "  Workspace type: $WorkspaceType. I only add folders; I never remove one."
if ($Workspace -eq $Usual) {
  Write-Host '  This is the one folder Codex works in. Find it in File Explorer under your name.'
} else {
  Write-Host "  This is the one folder Codex works in. It isn't in the usual place, so I updated it where it is and made no new one."
}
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
# The guard hook (PLAT-246): the kit's own files, so a newer kit replaces
# them and keeps the old copies as backups. Codex runs it before every action
# and stops a delete, a send or an unnamed client's file.
$HookDir = Join-Path $CodexHome 'hooks'
foreach ($name in $HookFiles) { Copy-KitFile (Join-Path (Join-Path $KitDir 'hooks') $name) (Join-Path $HookDir $name) }
$runner = Join-Path $HookDir 'client-guard.ps1'
$hooksJson = $HooksTemplate.Replace('__PRE__', (ConvertTo-JsonText "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$runner`" pre")).Replace('__PROMPT__', (ConvertTo-JsonText "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$runner`" prompt"))
Copy-KitText $hooksJson (Join-Path $CodexHome 'hooks.json')
# The boundary (PLAT-246): Codex works only in the workspace, whichever folder
# is open. Kept in two marked blocks of Codex's settings file; the rest of the
# file is left as it is. A file that already picks its own is left alone.
$Boundary = Set-Boundary (Join-Path $CodexHome 'config.toml') $Workspace
Show-Done 'Codex has your rules, its guard and its boundary.'
Write-Host '  In every chat it will use plain words, ask before it changes or sends anything,'
Write-Host '  and keep your private things private. The guard stops a delete, a send or a'
Write-Host "  client's file you didn't name, even if Codex forgets a rule."
if ($Boundary -eq 'own') {
  Write-Host "  Your Codex settings already choose how far Codex can reach, so I left them as they are. Ask GemsForge if you want the kit's boundary."
  $Summary.Add('Boundary not added: your Codex settings (config.toml) already choose their own.')
} else {
  Write-Host "  Codex now works only inside $Workspace, even if you open the folder above it."
}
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
Write-Host "   The first time, Codex asks you to review the GemsForge guard: choose 'Review hooks' (or Settings, then Hooks) and trust it."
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
