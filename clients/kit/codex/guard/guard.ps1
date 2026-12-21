# My AI Kit guard for Windows (GemsForge client kit, PLAT-246). Codex runs it before each step, through the hook
# the setup adds to %USERPROFILE%\.codex\hooks.json. It stops a step that would delete a file, send something out of
# the computer, open a client's file she didn't name or copy a client's file out of Clients, and says why in plain
# words. Works in Windows PowerShell 5.1 and PowerShell 7.
#   guard.ps1 pretool <folder>: reads Codex's PreToolUse event on stdin; prints a deny answer, or nothing to let the
#                               step run.
#   guard.ps1 prompt <folder>:  reads her message (UserPromptSubmit) and keeps a scrambled fingerprint of each client
#                               folder or file in Clients that the message names, in <folder>\named.txt. Prints nothing.
# It reads command text, file and folder names only: never what is inside her files, and it sends nothing anywhere.
# guard.js is the Mac twin; both are tested against the same cases (test/client-guard-cases.json).
param([string]$Mode = 'pretool', [string]$KitDir = $PSScriptRoot)
$ErrorActionPreference = 'Stop'

$CheckWord = 'MY-AI-KIT-GUARD-CHECK'
$Say = @{
  check   = 'Your guard is on. This was only a check, and nothing changed.'
  del     = 'Stopped by your guard: this would delete a file. Nothing was deleted. To remove something, Codex moves it to To sort/To delete, and you empty that folder yourself.'
  send    = 'Stopped by your guard: this would send something out of your computer (an email, an upload, a share or a publish). Nothing was sent. Codex drafts it and shows you; you send it yourself.'
  app     = 'Stopped by your guard: this would send, share, pay for or delete something through a connected app. Nothing happened. Codex drafts it and shows you; you do it yourself.'
  unnamed = "Stopped by your guard: this would open a client's file you didn't name. Nothing was opened. Name the client or the file in your message, and Codex can open it."
  all     = "Stopped by your guard: this would look through all your clients' files at once. Nothing was opened. Name the client or the file in your message."
  out     = "Stopped by your guard: this would copy a client's file out of your Clients folder. Nothing was copied. A client's files stay in Clients."
  hidden  = "Stopped by your guard: this step is written in a way your guard can't read, so it can't check it. Nothing ran. Ask Codex to do it in plain steps."
}

# ---- small helpers ----
function Get-Base([string]$Path) { $s = $Path -replace '[\\/]+$', ''; $i = [Math]::Max($s.LastIndexOf('/'), $s.LastIndexOf('\')); if ($i -lt 0) { return $s } return $s.Substring($i + 1) }
function Get-NoExt([string]$Name) { $i = $Name.LastIndexOf('.'); if ($i -gt 0) { return $Name.Substring(0, $i) } return $Name }
# Names compared the way she types them: lower case, any run of punctuation or spaces as one space.
function Get-Norm([string]$Text) { return ($Text.ToLowerInvariant() -replace '[^\p{L}\p{N}]+', ' ').Trim() }
# A scrambled fingerprint (two FNV-1a passes over the UTF-16 code units). Not reversible to the name by reading it.
function Get-Fp([string]$Text) {
  $out = ''
  foreach ($seed in @([uint32]2166136261, [uint32]84696351)) {
    [uint64]$h = $seed
    foreach ($ch in $Text.ToCharArray()) { $h = ($h -bxor [uint64][int]$ch); $h = ($h * 16777619) % 4294967296 }
    $out += ([uint32]$h).ToString('x8')
  }
  return $out
}

# ---- splitting a command into simple commands ----
# Splits PowerShell text at ; | & newlines and brackets outside quotes. Each part is a list of words with quotes
# removed. Records where output is sent with > (except to $null or another output stream).
function Split-Command([string]$Text) {
  $parts = New-Object System.Collections.ArrayList
  $targets = New-Object System.Collections.ArrayList
  $words = New-Object System.Collections.ArrayList
  $quote = $null
  $s = $Text
  $i = 0
  $endWord = {
    if ($null -ne $script:word) {
      if ($script:redirect) { if ($script:word -notmatch '^(\$null|&\d?)$') { [void]$targets.Add($script:word) }; $script:redirect = $false }
      else { [void]$words.Add($script:word) }
    }
    $script:word = $null
  }
  $script:word = $null; $script:redirect = $false
  $endPart = { & $endWord; if ($words.Count -gt 0) { [void]$parts.Add(@($words.ToArray())); $words.Clear() } }
  while ($i -lt $s.Length) {
    $c = $s[$i]
    if ($quote) {
      if ($c -eq $quote) {
        if ($i + 1 -lt $s.Length -and $s[$i + 1] -eq $quote) { $script:word += $c; $i++ } else { $quote = $null }
      } elseif ($c -eq '`' -and $quote -eq '"' -and $i + 1 -lt $s.Length) { $i++; $script:word += $s[$i] }
      else { $script:word += $c }
      $i++; continue
    }
    if ($c -eq "'" -or $c -eq '"') { $quote = $c; if ($null -eq $script:word) { $script:word = '' }; $i++; continue }
    if ($c -eq '`' -and $i + 1 -lt $s.Length) { $i++; if ($s[$i] -ne "`n") { if ($null -eq $script:word) { $script:word = '' }; $script:word += $s[$i] }; $i++; continue }
    if ($c -eq '#' -and $null -eq $script:word) { while ($i -lt $s.Length -and $s[$i] -ne "`n") { $i++ }; continue }
    if ($c -eq '>') {
      # 2>, *> and the like: the number or star in front is the stream, not a word.
      if ($null -ne $script:word -and $script:word -match '^(\d|\*)$') { $script:word = $null }
      & $endWord
      if ($i + 1 -lt $s.Length -and $s[$i + 1] -eq '>') { $i++ }
      if ($i + 1 -lt $s.Length -and $s[$i + 1] -eq '&') { $i += 2; while ($i -lt $s.Length -and $s[$i] -match '\d') { $i++ }; continue }
      $script:redirect = $true; $i++; continue
    }
    if ($c -eq '<') { & $endWord; $i++; continue }
    if (";|&`n`r(){}".IndexOf($c) -ge 0) { & $endPart; $i++; continue }
    if ([char]::IsWhiteSpace($c)) { & $endWord; $i++; continue }
    if ($null -eq $script:word) { $script:word = '' }
    $script:word += $c
    $i++
  }
  & $endPart
  return @{ Parts = @($parts.ToArray()); Targets = @($targets.ToArray()) }
}

# The command a part runs: its first word, lower case, without a folder, module or .exe.
function Get-Cmd($Words) {
  $w = @($Words)
  $k = 0
  while ($k -lt $w.Count -and ($w[$k] -eq '.' -or $w[$k] -match '^[@$]$')) { $k++ }
  if ($k -ge $w.Count) { return @{ Name = ''; Args = @() } }
  $name = (Get-Base ([string]$w[$k])).ToLowerInvariant() -replace '\.exe$', ''
  $rest = @()
  if ($k + 1 -lt $w.Count) { $rest = @($w[($k + 1)..($w.Count - 1)]) }
  return @{ Name = $name; Args = $rest }
}

$Deleters = @('remove-item', 'rm', 'del', 'erase', 'rd', 'rmdir', 'ri', 'clear-recyclebin', 'unlink')
$WebTools = @('invoke-webrequest', 'iwr', 'invoke-restmethod', 'irm')
$Uploaders = @('scp', 'sftp', 'ftp', 'rsync', 'rclone', 'gsutil', 'azcopy', 'pscp', 'psftp', 'winscp', 'winscp.com')
$Shells = @('powershell', 'pwsh')
$Readers = @('get-content', 'gc', 'cat', 'type', 'select-string', 'sls', 'findstr', 'copy-item', 'cp', 'copy', 'cpi', 'xcopy', 'robocopy', 'move-item', 'mv', 'move', 'mi', 'compress-archive', 'tar', 'invoke-item', 'ii', 'start-process', 'start', 'tree', 'where.exe')
$Listers = @('get-childitem', 'gci', 'ls', 'dir')
$Copiers = @('copy-item', 'cp', 'copy', 'cpi', 'xcopy', 'robocopy', 'move-item', 'mv', 'move', 'mi', 'compress-archive', 'tar')
$Writers = @('set-content', 'sc', 'add-content', 'ac', 'out-file', 'tee-object', 'tee', 'export-csv', 'export-clixml')

# True when an argument is the PowerShell parameter $Full, written in full or shortened (-Meth, -Method:Post).
function Test-Param([string]$Arg, [string]$Full, [int]$Least = 2) {
  if ($Arg -notmatch '^-([A-Za-z]+)') { return $false }
  $p = $Matches[1].ToLowerInvariant()
  return ($p.Length -ge $Least -and $Full.ToLowerInvariant().StartsWith($p))
}

# A cluster of curl's short options (-sSd, -d@body.json): true when one of them sends data or a file. Letters after
# an option that takes a value are that value.
function Test-CurlSends([string]$Cluster) {
  foreach ($c in $Cluster.ToCharArray()) {
    if ('dFT'.IndexOf($c) -ge 0) { return $true }
    if ([string]$c -cnotmatch '[a-zA-Z#:0-9]' -or 'AbcCDeEHKmoPQrtuUwxXyYz'.IndexOf($c) -ge 0) { return $false }
  }
  return $false
}

# Code given to a script language on its command line (python -c, perl -e, node -e, ...).
$Scripters = @{ python = 'c'; python3 = 'c'; py = 'c'; perl = 'eE'; ruby = 'e'; node = 'ep'; bun = 'e'; php = 'r' }
$CodeDeletes = '(?i)\b(os\.(remove|unlink|rmdir|removedirs)|shutil\.rmtree|send2trash|fs(\.promises)?\.(unlink|unlinksync|rm|rmsync|rmdir|rmdirsync)|fileutils\.rm\w*|file\.delete|dir\.delete|deno\.remove|unlink|rmtree)\b'
$CodeSends = '(?i)\b(smtplib|sendmail|send_mail|nodemailer|ftplib|paramiko|boto3|net::smtp|net::ftp|requests\.(post|put|patch)|https?\.request)\b'
function Get-ScriptCode([string]$Name, $Arguments) {
  if (-not $Scripters.ContainsKey($Name)) { return $null }
  $flags = $Scripters[$Name]
  for ($k = 0; $k -lt $Arguments.Count; $k++) {
    $x = [string]$Arguments[$k]
    if ($x -cnotmatch '^-([a-zA-Z]+)$') { if ($x.StartsWith('-')) { continue }; return $null }
    if ($flags.IndexOf($Matches[1].Substring($Matches[1].Length - 1)) -ge 0) { if ($k + 1 -lt $Arguments.Count) { return [string]$Arguments[$k + 1] }; return '' }
  }
  return $null
}

# What a simple command does that the guard stops: a reason key, or $null.
function Get-Judgement($Cmd, [int]$Depth) {
  $n = $Cmd.Name
  $a = @($Cmd.Args | ForEach-Object { [string]$_ })
  $al = @($a | ForEach-Object { $_.ToLowerInvariant() })
  if ($Shells -contains $n) {
    for ($k = 0; $k -lt $a.Count; $k++) {
      if ((Test-Param $a[$k] 'EncodedCommand' 2) -or $al[$k] -eq '-e' -or $al[$k] -eq '-ec') { return 'hidden' }
      if ((Test-Param $a[$k] 'Command' 1) -or $al[$k] -eq '-c') {
        if ($Depth -ge 4) { return 'hidden' }
        if ($k + 1 -lt $a.Count) { return (Test-Text (($a[($k + 1)..($a.Count - 1)]) -join ' ') ($Depth + 1)) }
      }
    }
    return $null
  }
  if ($n -eq 'cmd') {
    $at = [Array]::IndexOf($al, '/c'); if ($at -lt 0) { $at = [Array]::IndexOf($al, '/k') }
    if ($at -ge 0 -and $at + 1 -lt $a.Count) { return (Get-Judgement (Get-Cmd @($a[($at + 1)..($a.Count - 1)])) ($Depth + 1)) }
    return $null
  }
  if ($n -eq 'invoke-expression' -or $n -eq 'iex') { return 'hidden' }
  $code = Get-ScriptCode $n $a
  if ($null -ne $code) { if ($code -match $CodeDeletes) { return 'del' }; if ($code -match $CodeSends) { return 'send' } }
  if ($Deleters -contains $n) { return 'del' }
  if ($n -eq 'git' -and ($al[0] -eq 'rm' -or $al[0] -eq 'clean')) { return 'del' }
  if ($n -eq 'send-mailmessage') { return 'send' }
  if ($Uploaders -contains $n) { return 'send' }
  if ($WebTools -contains $n -or $n -eq 'curl' -or $n -eq 'wget') {
    # Invoke-WebRequest and Invoke-RestMethod (curl and wget are their names in Windows PowerShell 5.1).
    for ($k = 0; $k -lt $a.Count; $k++) {
      if ((Test-Param $a[$k] 'Body' 2) -or (Test-Param $a[$k] 'InFile' 2) -or (Test-Param $a[$k] 'Form' 2)) { return 'send' }
      if (Test-Param $a[$k] 'Method' 2) {
        $value = ''
        if ($a[$k] -match ':(.+)$') { $value = $Matches[1] } elseif ($k + 1 -lt $a.Count) { $value = $a[$k + 1] }
        if ($value -notmatch '^(get|head|options)$') { return 'send' }
      }
    }
    if ($WebTools -contains $n) { return $null }
  }
  if ($n -eq 'curl' -or $n -eq 'wget') {
    # curl.exe and wget.exe with their own options.
    for ($k = 0; $k -lt $a.Count; $k++) {
      $x = $al[$k]
      if ($x -match '^--(data|form|upload-file|json|post|body|method)') { return 'send' }
      if ($a[$k] -ceq '-X' -or $x -eq '--request') { if ($k + 1 -lt $a.Count -and $al[$k + 1] -notmatch '^(get|head|options)$') { return 'send' } }
      if ($a[$k] -cmatch '^-[a-zA-Z]' -and (Test-CurlSends $a[$k].Substring(1))) { return 'send' }
    }
    return $null
  }
  if ($n -eq 'git' -and $al[0] -eq 'push') { return 'send' }
  if ($n -eq 'gh' -and ($al | Where-Object { @('create', 'upload', 'edit', 'comment', 'merge', 'release', 'gist', 'publish', 'delete', 'send') -contains $_ })) { return 'send' }
  if (@('npm', 'pnpm', 'yarn', 'twine', 'docker', 'vercel', 'netlify', 'firebase', 'dotnet', 'nuget') -contains $n -and ($al | Where-Object { @('publish', 'push', 'upload', 'deploy') -contains $_ })) { return 'send' }
  return $null
}

# ---- clients' files ----
# A reference to a place inside a Clients folder in one word: @{ Client; File } (File may be ''), or @{ All = $true }.
function Get-ClientRef([string]$Word) {
  $w = $Word -replace '\\', '/'
  if ($w -notmatch '(?i)(?:^|/)clients(?:/+([^/]+)(?:/+(.*?))?)?/*$') { return $null }
  if (-not $Matches[1]) { return @{ All = $true } }
  $client = $Matches[1]
  $file = ''
  if ($Matches[2]) { $file = Get-Base ($Matches[2] -replace '/+$', '') }
  return @{ All = $false; Client = $client; File = $file }
}

# ---- where a command looks ----
$script:Cur = ''
# A word as a full path from the folder the command runs in, with . and .. worked out.
function Resolve-KitPath([string]$Dir, [string]$Word) {
  $w = $Word
  if ($w -eq '~' -or $w -match '^~[\\/]') { $w = [Environment]::GetFolderPath('UserProfile') + $w.Substring(1) }
  elseif (-not ($w -match '^[A-Za-z]:[\\/]' -or $w -match '^[\\/]')) { if (-not $Dir) { return $w }; $w = $Dir.TrimEnd('\', '/') + '\' + $w }
  try { return [IO.Path]::GetFullPath($w) } catch { return $w }
}
function Test-Exists([string]$Path) { try { return (Test-Path -LiteralPath $Path) } catch { return $false } }
# True when a folder is a Clients folder or holds one: searching it looks through every client.
function Test-HoldsClients([string]$Path) {
  $r = Get-ClientRef $Path
  if ($r -and $r.All) { return $true }
  foreach ($sub in 'Clients', 'My AI Workspace\Clients') { if (Test-Path -LiteralPath (Join-Path $Path $sub) -PathType Container -ErrorAction SilentlyContinue) { return $true } }
  return $false
}
# The folders a recursive search or list looks through, or $null when the command isn't one.
function Get-SearchPlaces($Cmd) {
  $n = $Cmd.Name
  $a = @($Cmd.Args | ForEach-Object { [string]$_ })
  $recurse = [bool]($a | Where-Object { (Test-Param $_ 'Recurse' 1) -or (Test-Param $_ 'Depth' 2) -or $_ -eq '/s' })
  $isLister = $Listers -contains $n
  if (-not (($isLister -and $recurse) -or ($n -eq 'findstr' -and $recurse) -or $n -eq 'tree' -or $n -eq 'rg')) { return $null }
  if ($n -eq 'findstr') { return @('.') }
  $pos = @()
  $patternGiven = $false
  for ($k = 0; $k -lt $a.Count; $k++) {
    $x = $a[$k]
    if ($x.StartsWith('-')) {
      if ($isLister -and ((Test-Param $x 'Path' 1) -or (Test-Param $x 'LiteralPath' 1))) { if ($k + 1 -lt $a.Count) { $pos += $a[$k + 1] }; $k++; continue }
      if ($isLister -and ((Test-Param $x 'Filter' 2) -or (Test-Param $x 'Include' 2) -or (Test-Param $x 'Exclude' 2) -or (Test-Param $x 'Depth' 2) -or (Test-Param $x 'Attributes' 2))) { $k++; continue }
      if ($n -eq 'rg' -and (@('-g', '--glob', '--iglob', '-t', '--type', '-T', '-e', '--regexp', '-f', '--file', '-m', '-A', '-B', '-C', '-M', '-j', '--max-depth', '-d') -ccontains $x)) { if (@('-e', '--regexp', '-f', '--file') -ccontains $x) { $patternGiven = $true }; $k++; continue }
      continue
    }
    $pos += $x
  }
  if ($isLister) { $pos = @($pos | Select-Object -First 1) }
  if ($n -eq 'rg' -and -not $patternGiven -and -not ($a -contains '--files')) { $pos = @($pos | Select-Object -Skip 1) }
  if ($pos.Count) { return $pos }
  return @('.')
}

$script:Named = @{}
function Test-Named($Ref) {
  $hit = { param($t) $k = Get-Norm $t; return ($k.Length -gt 1 -and $script:Named.ContainsKey((Get-Fp $k))) }
  if ($Ref.Client -match '[*?\[]') { return $false }
  if (& $hit $Ref.Client) { return $true }
  if ($Ref.File -and $Ref.File -notmatch '[*?\[]') { return ((& $hit $Ref.File) -or (& $hit (Get-NoExt $Ref.File))) }
  return $false
}
function Test-Recursive($Cmd) {
  if ($Listers -contains $Cmd.Name) { return [bool]($Cmd.Args | Where-Object { (Test-Param ([string]$_) 'Recurse' 1) -or (Test-Param ([string]$_) 'Depth' 2) -or $_ -eq '/s' }) }
  return ($Readers -contains $Cmd.Name)
}
# The places a copy, move, archive or write sends its result to.
function Get-Destinations($Cmd) {
  $a = @($Cmd.Args | ForEach-Object { [string]$_ })
  $named = @()
  $positional = @()
  for ($k = 0; $k -lt $a.Count; $k++) {
    if ($a[$k] -match '^-') {
      $isDest = (Test-Param $a[$k] 'Destination' 1) -or (Test-Param $a[$k] 'DestinationPath' 1)
      $isTarget = ($Writers -contains $Cmd.Name) -and ((Test-Param $a[$k] 'Path' 1) -or (Test-Param $a[$k] 'LiteralPath' 1) -or (Test-Param $a[$k] 'FilePath' 1))
      $takes = (Test-Param $a[$k] 'Path' 1) -or (Test-Param $a[$k] 'LiteralPath' 1) -or (Test-Param $a[$k] 'Filter' 2) -or (Test-Param $a[$k] 'Include' 2) -or (Test-Param $a[$k] 'Exclude' 2) -or (Test-Param $a[$k] 'Encoding' 2) -or (Test-Param $a[$k] 'Value' 1)
      if (($isDest -or $isTarget) -and $k + 1 -lt $a.Count) { $named += $a[$k + 1]; $k++ }
      elseif ($takes) { $k++ }
      continue
    }
    $positional += $a[$k]
  }
  if ($named.Count) { return $named }
  if ($Writers -contains $Cmd.Name) { return @($positional | Select-Object -First 1) }
  if ($positional.Count -ge 2) { return @($positional[1]) }
  return @()
}

# Checks PowerShell text; returns a reason key, or $null to allow it.
$script:CwdRef = $null
function Test-Text([string]$Text, [int]$Depth) {
  if ($Text.Contains($CheckWord)) { return 'check' }
  $sp = Split-Command $Text
  $cmds = @($sp.Parts | ForEach-Object { , (Get-Cmd $_) })
  foreach ($cmd in $cmds) { $why = Get-Judgement $cmd $Depth; if ($why) { return $why } }
  # A .NET delete or upload is a method, wherever it stands; Outlook by COM sends mail.
  foreach ($part in $sp.Parts) {
    foreach ($w in @($part)) {
      if ([string]$w -match '(?i)(::|\.)delete$') { return 'del' }
      if ([string]$w -match '(?i)\.upload(file|data|string|values)(async)?$' -or [string]$w -match '(?i)^outlook\.application$') { return 'send' }
    }
  }
  $found = $null
  $anyClient = ($null -ne $script:CwdRef)
  $outside = @()
  for ($j = 0; $j -lt $sp.Parts.Count; $j++) {
    $cmd = $cmds[$j]
    if (@('cd', 'chdir', 'set-location', 'sl', 'push-location', 'pushd') -contains $cmd.Name) {
      $to = $null
      $ca = @($cmd.Args | ForEach-Object { [string]$_ })
      for ($k = 0; $k -lt $ca.Count; $k++) {
        if ($ca[$k].StartsWith('-')) { if (((Test-Param $ca[$k] 'Path' 1) -or (Test-Param $ca[$k] 'LiteralPath' 1)) -and $k + 1 -lt $ca.Count) { $to = $ca[$k + 1]; break }; continue }
        $to = $ca[$k]; break
      }
      if ($null -eq $to) { $to = '~' }
      $script:Cur = Resolve-KitPath $script:Cur $to
      $into = Get-ClientRef $script:Cur
      if ($into -and -not $into.All) { $anyClient = $true; if (-not (Test-Named $into)) { return 'unnamed' } }
      continue
    }
    $places = Get-SearchPlaces $cmd
    if ($places -and $script:Cur) { foreach ($pl in $places) { if (Test-HoldsClients (Resolve-KitPath $script:Cur $pl)) { if (-not $found) { $found = 'all' } } } }
    # Inside a Clients folder, a word that is a file or folder there is a client's file too.
    $inClients = $script:Cur -and ($null -ne (Get-ClientRef $script:Cur))
    $words = @($sp.Parts[$j])
    for ($wi = 0; $wi -lt $words.Count; $wi++) {
      $w = [string]$words[$wi]
      $ref = Get-ClientRef $w
      if (-not $ref -and $inClients -and $wi -gt 0 -and -not $w.StartsWith('-')) {
        $full = Resolve-KitPath $script:Cur $w
        if (Test-Exists $full) { $ref = Get-ClientRef $full }
      }
      if (-not $ref) { continue }
      if ($ref.All) { if (Test-Recursive $cmd) { if (-not $found) { $found = 'all' } }; continue }
      $anyClient = $true
      if (-not (Test-Named $ref)) { return 'unnamed' }
    }
    if ($Copiers -contains $cmd.Name -or $Writers -contains $cmd.Name) {
      foreach ($d in (Get-Destinations $cmd)) { if (-not (Get-ClientRef ([string]$d))) { $outside += $d } }
    }
  }
  if ($script:CwdRef -and -not (Test-Named $script:CwdRef)) { return 'unnamed' }
  if ($found) { return $found }
  foreach ($t in $sp.Targets) { if (-not (Get-ClientRef ([string]$t))) { $outside += $t } }
  if ($anyClient -and $outside.Count) { return 'out' }
  return $null
}

# apply_patch: deletes, and the files it adds, changes or moves.
function Test-Patch([string]$Text) {
  $fromClient = $false
  foreach ($line in ($Text -split "`r?`n")) {
    $path = $null; $isMove = $false
    if ($line -match '^\*\*\* (Add|Update|Delete) File: (.+)$') {
      if ($Matches[1] -eq 'Delete') { return 'del' }
      $path = $Matches[2]
    } elseif ($line -match '^\*\*\* Move to: (.+)$') { $path = $Matches[1]; $isMove = $true }
    if ($null -eq $path) { continue }
    $ref = Get-ClientRef $path.Trim()
    if (-not $ref -and $script:Cur -and (Get-ClientRef $script:Cur)) { $ref = Get-ClientRef (Resolve-KitPath $script:Cur $path.Trim()) }
    if ($ref -and -not $ref.All -and -not (Test-Named $ref)) { return 'unnamed' }
    if (-not $isMove) { $fromClient = [bool]$ref }
    if ($isMove -and $fromClient -and -not $ref) { return 'out' }
  }
  return $null
}

# Connected apps and MCP tools: a tool whose name sends, shares, uploads, publishes, pays or deletes.
$AppWords = @('send', 'share', 'upload', 'publish', 'post', 'pay', 'payment', 'purchase', 'buy', 'transfer', 'delete', 'remove', 'trash', 'forward', 'reply', 'invite', 'submit')
function Test-Tool([string]$Name) {
  $tool = ($Name -split '__')[-1]
  $words = (($tool -creplace '([a-z])([A-Z])', '$1 $2').ToLowerInvariant() -split '[^a-z]+')
  foreach ($w in $words) { if ($AppWords -contains $w) { return 'app' } }
  return $null
}

# ---- files: names only ----
function Read-Text([string]$Path) { try { return [IO.File]::ReadAllText($Path, [Text.Encoding]::UTF8) } catch { return $null } }

# Where Clients folders may be: in the open folder, in the workspace inside it, and in the remembered workspace.
function Get-ClientFolders([string]$Cwd) {
  $places = @((Join-Path $Cwd 'Clients'), (Join-Path (Join-Path $Cwd 'My AI Workspace') 'Clients'))
  $saved = Read-Text (Join-Path (Split-Path $KitDir -Parent) 'My workspace location.txt')
  if ($saved) { $places += (Join-Path ((($saved -split "`r?`n")[0]).Trim([char]0xFEFF, ' ')) 'Clients') }
  return @($places | Select-Object -Unique | Where-Object { Test-Path -LiteralPath $_ -PathType Container })
}

function Invoke-Prompt($Event) {
  $said = ' ' + (Get-Norm ([string]$Event.prompt)) + ' '
  $keep = New-Object System.Collections.ArrayList
  $script:seen = 0
  $walk = {
    param($Dir, $Depth)
    foreach ($item in @(Get-ChildItem -LiteralPath $Dir -ErrorAction SilentlyContinue)) {
      if ($script:seen -ge 3000) { return }
      if ($item.Name.StartsWith('.') -or ($item.Attributes -band [IO.FileAttributes]::Hidden)) { continue }
      $script:seen++
      foreach ($k in @((Get-Norm $item.Name), (Get-Norm (Get-NoExt $item.Name)))) {
        if ($k.Length -gt 1 -and $said.Contains(' ' + $k + ' ')) { $f = Get-Fp $k; if (-not $keep.Contains($f)) { [void]$keep.Add($f) } }
      }
      if ($Depth -lt 4 -and $item.PSIsContainer) { & $walk $item.FullName ($Depth + 1) }
    }
  }
  foreach ($c in (Get-ClientFolders ([string]$Event.cwd))) { & $walk $c 1 }
  $text = 'session ' + (Get-Fp ([string]$Event.session_id)) + "`n"
  foreach ($f in $keep) { $text += "$f`n" }
  [IO.File]::WriteAllText((Join-Path $KitDir 'named.txt'), $text, (New-Object Text.UTF8Encoding $false))
}

function Read-Named($Event) {
  $script:Named = @{}
  $text = Read-Text (Join-Path $KitDir 'named.txt')
  if (-not $text) { return }
  $lines = @($text -split "`r?`n")
  if ($lines[0] -ne ('session ' + (Get-Fp ([string]$Event.session_id)))) { return }
  foreach ($l in $lines | Select-Object -Skip 1) { if ($l) { $script:Named[$l] = $true } }
}

# Checks one PreToolUse event; returns a reason key, or $null.
function Test-Event($Event) {
  Read-Named $Event
  $name = [string]$Event.tool_name
  $in = $Event.tool_input
  $text = $null
  if ($in -is [string]) { $text = $in }
  elseif ($null -ne $in) {
    foreach ($key in 'command', 'cmd', 'input', 'script') {
      if ($in.PSObject.Properties[$key]) { $text = (@($in.$key) | ForEach-Object { [string]$_ }) -join ' '; break }
    }
  }
  $script:Cur = [string]$Event.cwd
  if ($name -match '^mcp__') { return (Test-Tool $name) }
  if ($name -eq 'apply_patch') { if ($null -eq $text) { $text = ConvertTo-Json -InputObject $in -Compress -Depth 5 }; return (Test-Patch $text) }
  if ($null -eq $text) { return $null }
  $script:CwdRef = $null
  $c = Get-ClientRef ([string]$Event.cwd)
  if ($c -and -not $c.All) { $script:CwdRef = $c }
  return (Test-Text $text 0)
}

try {
  try { [Console]::InputEncoding = New-Object Text.UTF8Encoding $false } catch { }
  $event = [Console]::In.ReadToEnd() | ConvertFrom-Json
  if ($Mode -eq 'prompt') { Invoke-Prompt $event; exit 0 }
  $why = Test-Event $event
  if ($why) {
    $answer = @{ hookSpecificOutput = @{ hookEventName = 'PreToolUse'; permissionDecision = 'deny'; permissionDecisionReason = $Say[$why] } }
    [Console]::Out.WriteLine((ConvertTo-Json -InputObject $answer -Compress -Depth 4))
  }
} catch {
  # An event it can't read lets the step run; Codex's own approvals still apply.
}
exit 0
