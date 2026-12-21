# GemsForge client kit: the guard hook for Codex on Windows.
#
# Codex runs it before every action ("pre") and when a message is sent ("prompt"):
#   powershell.exe -NoProfile -ExecutionPolicy Bypass -File client-guard.ps1 pre|prompt
# Works in Windows PowerShell 5.1 and PowerShell 7. Its twin for a Mac is
# client-guard.js; both follow client-guard-rules.json.
#
# pre:    reads the action Codex is about to take. If a rule forbids it, it
#         answers "deny" with a plain reason, and the action doesn't run.
# prompt: notes which client folders and files in Clients the message names,
#         so "pre" lets Codex open those and no others. It keeps names only,
#         one small file per chat in %USERPROFILE%\.codex\hooks\state.
#
# It never opens, keeps, logs or sends a file's contents, a command or a
# message. Any error lets the action go ahead (fail open) and prints nothing:
# the written rules still apply.
param([string]$Mode = 'pre')

$ErrorActionPreference = 'Stop'
$Ci = [Text.RegularExpressions.RegexOptions]::IgnoreCase

function Norm([string]$s) { return ("$s" -replace '[\\/]+', '/') }
function Low([string]$s) { return (Norm $s).ToLowerInvariant() }
function Esc([string]$s) { return [regex]::Escape($s) }
function Test-Rx([string]$Pattern, [string]$Text) { return [regex]::IsMatch($Text, $Pattern, $Ci) }

# The command text of a shell or patch action, or '' for any other tool.
function Get-CommandOf($Input_) {
  if ($null -eq $Input_) { return '' }
  $c = $null
  foreach ($k in @('command', 'cmd', 'patch', 'input')) {
    if ($Input_.PSObject.Properties.Name -contains $k -and $null -ne $Input_.$k) { $c = $Input_.$k; break }
  }
  if ($c -is [array]) { return ($c -join ' ') }
  if ($c -is [string]) { return $c }
  return ''
}
function Test-Shell([string]$Name, $Input_) {
  if ($Name -match '^(bash|shell|shell_command|exec_command|local_shell|container\.exec|powershell|unified_exec)$') { return $true }
  # Another built-in tool that runs a command (not a connector, whose names hold "__").
  return (-not $Name.Contains('__')) -and -not (Test-Patch $Name) -and (Get-CommandOf $Input_) -ne ''
}
function Test-Patch([string]$Name) { return $Name -match '^(apply_patch|edit|write)$' }
function Get-Action([string]$Name) { $i = $Name.LastIndexOf('__'); if ($i -ge 0) { return $Name.Substring($i + 2) } return $Name }

# Splits a command into words, keeping quoted parts together.
function Get-Words([string]$Cmd) {
  $out = New-Object System.Collections.Generic.List[string]
  foreach ($m in [regex]::Matches($Cmd, '"([^"]*)"|''([^'']*)''|(>>?)|([^\s"''>;|&]+)')) {
    if ($m.Groups[1].Success) { $out.Add($m.Groups[1].Value) }
    elseif ($m.Groups[2].Success) { $out.Add($m.Groups[2].Value) }
    elseif ($m.Groups[3].Success) { $out.Add($m.Groups[3].Value) }
    else { $out.Add($m.Groups[4].Value) }
  }
  return , $out
}

# Where each mention of Clients/<entry> is, with what follows it.
function Get-ClientRefs([string]$Cmd, [string[]]$Entries, [string]$Folder) {
  $text = Low $Cmd
  $base = $Folder.ToLowerInvariant() + '/'
  $refs = New-Object System.Collections.Generic.List[object]
  foreach ($m in [regex]::Matches($text, (Esc $base))) {
    $rest = $text.Substring($m.Index + $base.Length)
    if ($rest -match '^[*?\[]') { $refs.Add(@{ wild = $true }); continue }
    $best = $null
    foreach ($entry in $Entries) {
      $e = $entry.ToLowerInvariant()
      if ($rest.Length -ge $e.Length -and $rest.Substring(0, $e.Length) -eq $e -and $rest.Substring($e.Length) -match '^($|[/"''\s;|&)>])' -and ($null -eq $best -or $e.Length -gt $best.Length)) { $best = $entry }
    }
    if ($null -ne $best) {
      $after = ($rest.Substring($best.Length) -replace '^/', '') -split '["''\s;|&)>]'
      $refs.Add(@{ entry = $best; after = $after[0] })
    }
  }
  $self = [regex]::IsMatch($text, '(^|[\s"''/])' + (Esc $Folder.ToLowerInvariant()) + '/?($|["''\s;|&)>])')
  return @{ refs = $refs; self = $self }
}

function Test-Named($Ref, $State, $Rules) {
  $e = $Ref.entry.ToLowerInvariant()
  foreach ($a in $Rules.clients.alwaysAllowed) { if ($a.ToLowerInvariant() -eq $e) { return $true } }
  foreach ($c in @($State.clients)) { if ($c -and $c.ToLowerInvariant() -eq $e) { return $true } }
  $path = ("$e/" + $Ref.after) -replace '/$', ''
  foreach ($f in @($State.files)) {
    if (-not $f) { continue }
    $f = $f.ToLowerInvariant()
    if ($path -eq $f) { return $true }
    if ($Ref.after -ne '' -and $path.Length -ge $f.Length -and $path.Substring(0, $f.Length) -eq $f) { return $true }
  }
  return $false
}

function Test-Clients([string]$Cmd, [string]$Cwd, $Ctx, [bool]$Shell) {
  $rules = $Ctx.rules; $c = $rules.clients; $state = $Ctx.state
  $ws = (Low $Ctx.workspace).TrimEnd('/')
  $clientsDir = $ws + '/' + $c.folder.ToLowerInvariant()
  $here = (Low $Cwd).TrimEnd('/')
  $found = Get-ClientRefs $Cmd $Ctx.clientEntries $c.folder
  # Working inside one client's folder counts as naming a path there.
  $inside = $null
  if ($here.StartsWith($clientsDir + '/')) {
    $first = $here.Substring($clientsDir.Length + 1).Split('/')[0]
    foreach ($e in $Ctx.clientEntries) { if ($e.ToLowerInvariant() -eq $first) { $inside = $e } }
    if ($inside) {
      $after = ''
      if ($here.Length -gt $clientsDir.Length + 2 + $first.Length) { $after = $here.Substring($clientsDir.Length + 2 + $first.Length) }
      $found.refs.Add(@{ entry = $inside; after = $after })
    }
  }
  foreach ($r in $found.refs) {
    if ($r.wild -or -not (Test-Named $r $state $rules)) { return $c.notNamed }
  }
  $copying = $Shell -and (Test-Rx $c.copyVerbs $Cmd)
  if ($copying -and ($found.refs.Count -gt 0 -or $found.self)) {
    if ($found.self -and $found.refs.Count -eq 0) { return $c.copyOut }
    $owner = $found.refs[0].entry.ToLowerInvariant()
    $words = Get-Words $Cmd
    for ($w = 1; $w -lt $words.Count; $w++) {
      $word = Low $words[$w]
      if ($word -eq '>' -or $word -eq '>>' -or $word.StartsWith('-') -or (Test-Rx $c.copyVerbs (' ' + $words[$w] + ' '))) { continue }
      $pathy = ($word -match '/') -or ($word -match '\.[a-z0-9]{1,5}$') -or $words[$w - 1] -eq '>' -or $words[$w - 1] -eq '>>'
      if (-not $pathy) { continue }
      $within = $word.Contains($c.folder.ToLowerInvariant() + '/' + $owner)
      if (-not $within -and $inside -and $inside.ToLowerInvariant() -eq $owner -and -not $word.StartsWith('/') -and $word -notmatch '^[a-z]:' -and -not $word.Contains('..') -and -not $word.StartsWith('~')) { $within = $true }
      if (-not $within) { return $c.copyOut }
    }
  }
  if ($Shell -and (Test-Rx $c.searchVerbs $Cmd) -and $found.refs.Count -eq 0) {
    $atTop = ($here -eq $ws) -or ($here -eq $clientsDir) -or ($here -ne '' -and $ws.StartsWith($here + '/'))
    $other = $false
    foreach ($word in (Get-Words $Cmd)) {
      $lw = Low $word
      if ($lw.Contains('/')) { if (-not $lw.Contains($c.folder.ToLowerInvariant())) { $other = $true } ; continue }
      foreach ($e in $Ctx.topEntries) { if ($e.ToLowerInvariant() -eq $lw -and $lw -ne $c.folder.ToLowerInvariant()) { $other = $true } }
    }
    if (($atTop -or $found.self) -and -not $other) { return $c.search }
  }
  return $null
}

# Returns the reason an action is stopped, or $null to let it run.
function Get-Decision($Event_, $Ctx) {
  $rules = $Ctx.rules
  $name = "$($Event_.tool_name)"
  $cmd = Get-CommandOf $Event_.tool_input
  $shell = Test-Shell $name $Event_.tool_input
  if (-not $shell -and -not (Test-Patch $name)) {
    $action = Get-Action $name
    foreach ($t in $rules.tools) { if (Test-Rx $t.pattern $action) { return $t.reason } }
    $cmd = ConvertTo-Json $Event_.tool_input -Depth 6 -Compress
  } elseif ((Test-Patch $name) -or $cmd -match '(?m)^\*\*\* Begin Patch') {
    if ([regex]::IsMatch($cmd, $rules.patchDelete.pattern, $Ci -bor [Text.RegularExpressions.RegexOptions]::Multiline)) { return $rules.patchDelete.reason }
  } else {
    foreach ($s in $rules.shell) { if (Test-Rx $s.pattern $cmd) { return $s.reason } }
  }
  if (-not $Ctx.workspace -or $null -eq $Ctx.clientEntries) { return $null }
  return Test-Clients $cmd "$($Event_.cwd)" $Ctx $shell
}

# Which client folders and files a message names. Names only.
function Get-NamedIn([string]$Prompt, [string[]]$Entries, [string[]]$Files) {
  $text = ' ' + (Low $Prompt) + ' '
  $out = @{ clients = @(); files = @() }
  $has = {
    param([string]$n)
    $n = $n.ToLowerInvariant()
    if ($n.Length -lt 2) { return $false }
    return [regex]::IsMatch($text, '(^|[^a-z0-9])' + [regex]::Escape($n) + '($|[^a-z0-9])')
  }
  foreach ($e in $Entries) {
    $stem = $e -replace '\.[A-Za-z0-9]{1,5}$', ''
    if ((& $has $e) -or ($stem -ne $e -and $stem.Length -ge 4 -and (& $has $stem))) { $out.clients += $e }
  }
  foreach ($f in $Files) {
    $b = ($f -split '/')[-1]
    $stem = $b -replace '\.[A-Za-z0-9]{1,5}$', ''
    if ((& $has $b) -or ($stem.Length -ge 4 -and (& $has $stem))) { $out.files += $f }
  }
  return $out
}

function Get-Names([string]$Path) {
  return @(Get-ChildItem -LiteralPath $Path -Force -ErrorAction SilentlyContinue | Where-Object { -not $_.Name.StartsWith('.') } | ForEach-Object { $_.Name })
}

try {
  $raw = [Console]::In.ReadToEnd()
  $event_ = $raw | ConvertFrom-Json
  $home_ = $env:USERPROFILE
  if (-not $home_) { $home_ = $env:HOME }
  # Tests point it at a pretend home folder.
  if ($env:GEMSFORGE_GUARD_HOME) { $home_ = $env:GEMSFORGE_GUARD_HOME }
  $hookDir = Join-Path (Join-Path $home_ '.codex') 'hooks'
  $rules = [IO.File]::ReadAllText((Join-Path $hookDir 'client-guard-rules.json')) | ConvertFrom-Json

  # The workspace: the place the setup remembered, else the folder above the
  # open one that holds the kit's setup guide.
  $ws = ''
  $locFile = Join-Path (Join-Path $home_ '.codex') 'My workspace location.txt'
  if (Test-Path -LiteralPath $locFile -PathType Leaf) {
    $ws = "$(([IO.File]::ReadAllText($locFile) -split "`r?`n")[0])".Trim().TrimStart([char]0xFEFF)
  }
  if (-not $ws -or -not (Test-Path -LiteralPath $ws -PathType Container)) {
    $ws = ''
    $p = "$($event_.cwd)"
    while ($p) {
      if (Test-Path -LiteralPath (Join-Path $p 'How my AI helper is set up.md')) { $ws = $p; break }
      $parent = Split-Path -Parent $p
      if ($parent -eq $p) { break }
      $p = $parent
    }
  }
  $clientsDir = ''
  $entries = $null
  if ($ws) {
    $clientsDir = Join-Path $ws $rules.clients.folder
    if (Test-Path -LiteralPath $clientsDir -PathType Container) { $entries = [string[]](Get-Names $clientsDir) }
  }
  $id = "$($event_.session_id)" -replace '[^A-Za-z0-9_-]', ''
  if (-not $id) { $id = 'chat' }
  $stateFile = Join-Path (Join-Path $hookDir 'state') "$id.json"
  $state = @{ clients = @(); files = @() }
  if (Test-Path -LiteralPath $stateFile -PathType Leaf) {
    try { $s = [IO.File]::ReadAllText($stateFile) | ConvertFrom-Json; $state = @{ clients = @($s.clients); files = @($s.files) } } catch { }
  }

  if ($Mode -eq 'prompt') {
    if ($null -eq $entries) { exit 0 }
    $files = New-Object System.Collections.Generic.List[string]
    $seen = 0
    $walk = {
      param([string]$Rel, [int]$Depth)
      foreach ($item in @(Get-ChildItem -LiteralPath (Join-Path $clientsDir $Rel) -Force -ErrorAction SilentlyContinue)) {
        if ($item.Name.StartsWith('.')) { continue }
        $script:seen++
        if ($script:seen -gt 2000) { return }
        $r = "$Rel/$($item.Name)"
        if ($item.PSIsContainer) { if ($Depth -lt 3) { & $walk $r ($Depth + 1) } } else { $files.Add($r) }
      }
    }
    foreach ($e in $entries) { if (Test-Path -LiteralPath (Join-Path $clientsDir $e) -PathType Container) { & $walk $e 1 } }
    $add = Get-NamedIn "$($event_.prompt)" $entries ([string[]]$files)
    if ($add.clients.Count -eq 0 -and $add.files.Count -eq 0) { exit 0 }
    $merged = @{ clients = @($state.clients | Where-Object { $_ }); files = @($state.files | Where-Object { $_ }) }
    foreach ($c in $add.clients) { if ($merged.clients -notcontains $c) { $merged.clients += $c } }
    foreach ($f in $add.files) { if ($merged.files -notcontains $f) { $merged.files += $f } }
    $dir = Split-Path -Parent $stateFile
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    [IO.File]::WriteAllText($stateFile, (ConvertTo-Json $merged -Compress), (New-Object Text.UTF8Encoding $false))
    exit 0
  }

  $top = @()
  if ($ws) { $top = Get-Names $ws }
  $reason = Get-Decision $event_ @{ rules = $rules; workspace = $ws; clientEntries = $entries; topEntries = $top; state = $state }
  if ($reason) {
    $answer = @{ hookSpecificOutput = @{ hookEventName = 'PreToolUse'; permissionDecision = 'deny'; permissionDecisionReason = "$reason" } }
    [Console]::Out.Write((ConvertTo-Json $answer -Depth 4 -Compress))
  }
  exit 0
} catch {
  exit 0
}
