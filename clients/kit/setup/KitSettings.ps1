# Codex settings for the Windows setup (PLAT-246): the guard's hooks and the workspace boundary. Setup-MyAI.ps1
# dot-sources this file, works out the new text with these functions and copies it into place itself, keeping a
# backup. It reads only Codex's two settings files. kit-settings.js does the same on a Mac.
# Works in Windows PowerShell 5.1 and PowerShell 7.

$KitHookName = 'My AI Kit guard'
$KitProfile = 'my-ai-kit'
$KitBlockStart = '# >>> My AI Kit boundary (from your GemsForge kit; the setup rewrites this part)'
$KitBlockEnd = '# <<< My AI Kit boundary'

# The Windows hook command: Windows PowerShell running a short script, sent encoded so no path needs quoting. The
# script checks the guard's fingerprint first: a guard that was changed or is missing stops every step (or, for her
# message, does nothing) until the setup runs again.
function Get-KitHookCommand([string]$GuardPath, [string]$Sha256, [string]$Mode) {
  $p = $GuardPath -replace "'", "''"
  $changed = '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"Stopped by your guard: its file was changed or is missing, so it stopped this step to be safe. Run your setup again."}}'
  $else = '[void][Console]::In.ReadToEnd()'
  if ($Mode -eq 'pretool') { $else += "; [Console]::Out.WriteLine('$changed')" }
  $script = "`$p = '$p'; `$ok = `$false; try { `$ok = ((Get-FileHash -LiteralPath `$p -Algorithm SHA256).Hash -eq '$($Sha256.ToUpperInvariant())') } catch { }; if (`$ok) { & `$p $Mode (Split-Path -LiteralPath `$p) } else { $else }"
  $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($script))
  return "powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -EncodedCommand $encoded"
}

# A JSON value read by ConvertFrom-Json, as ordered hashtables and arrays, so it can be changed and written back.
function ConvertTo-KitValue($Value) {
  if ($null -eq $Value) { return $null }
  if ($Value -is [System.Management.Automation.PSCustomObject]) {
    $h = [ordered]@{}
    foreach ($p in $Value.PSObject.Properties) { $h[$p.Name] = ConvertTo-KitValue $p.Value }
    return $h
  }
  if ($Value -is [System.Collections.IList] -and -not ($Value -is [string])) { return , @($Value | ForEach-Object { ConvertTo-KitValue $_ }) }
  return $Value
}

# Her hooks.json text with the kit's hooks in place: earlier kit hooks replaced, every other hook kept. Throws when
# the text isn't a settings object, so the setup leaves the file alone.
function Merge-KitHooks([string]$Text, [string]$Pre, [string]$Prompt) {
  $config = [ordered]@{}
  if ($Text -and $Text.Trim()) {
    $read = ConvertFrom-Json -InputObject $Text
    if (-not ($read -is [System.Management.Automation.PSCustomObject])) { throw 'not a settings object' }
    $config = ConvertTo-KitValue $read
  }
  $hooks = [ordered]@{}
  if ($config.Contains('hooks') -and $config['hooks'] -is [System.Collections.IDictionary]) { $hooks = $config['hooks'] }
  $out = [ordered]@{}
  foreach ($event in @($hooks.Keys)) {
    $groups = $hooks[$event]
    if (-not ($groups -is [array])) { $out[$event] = $groups; continue }
    $kept = @()
    foreach ($g in $groups) {
      $all = @()
      if ($g -is [System.Collections.IDictionary] -and $g['hooks'] -is [array]) { $all = @($g['hooks']) }
      $others = @($all | Where-Object { -not ($_ -is [System.Collections.IDictionary] -and "$($_['statusMessage'])".StartsWith($KitHookName)) })
      if ($others.Count -eq $all.Count) { $kept += , $g }
      elseif ($others.Count) { $copy = [ordered]@{}; foreach ($k in $g.Keys) { $copy[$k] = $g[$k] }; $copy['hooks'] = $others; $kept += , $copy }
    }
    if ($kept.Count) { $out[$event] = $kept }
  }
  $pre = [ordered]@{ matcher = 'Bash|apply_patch|mcp__.*'; hooks = @([ordered]@{ type = 'command'; command = $Pre; timeout = 10; statusMessage = $KitHookName }) }
  $said = [ordered]@{ hooks = @([ordered]@{ type = 'command'; command = $Prompt; timeout = 10; statusMessage = "${KitHookName}: noting the clients you named" }) }
  foreach ($pair in @(@('PreToolUse', $pre), @('UserPromptSubmit', $said))) {
    $list = @()
    if ($out.Contains($pair[0])) { $list = @($out[$pair[0]]) }
    $out[$pair[0]] = @($list + , $pair[1])
  }
  $config['hooks'] = $out
  # Windows PowerShell 5.1 writes an array that passed through a pipeline as {"value":[...],"Count":n}; without its
  # extra type data it writes a plain JSON list.
  if ($PSVersionTable.PSVersion.Major -lt 6) { Remove-TypeData -TypeName System.Array -ErrorAction SilentlyContinue }
  return (ConvertTo-Json -InputObject $config -Depth 20) + "`n"
}

# A TOML string for a path.
function Get-TomlString([string]$Text) { return '"' + ($Text -replace '\\', '\\' -replace '"', '\"') + '"' }

# Her config.toml text with the boundary: the kit's profile block (replaced or added) and default_permissions naming
# it. Returns @{ Text } or @{ Leave = reason } when her own choice must be left alone.
function Merge-KitProfile([string]$Text, [string]$Workspace) {
  $block = @(
    $KitBlockStart,
    "[permissions.$KitProfile]",
    'extends = ":read-only"',
    '',
    "[permissions.$KitProfile.filesystem]",
    '":root" = "deny"',
    '":minimal" = "read"',
    '":tmpdir" = "write"',
    '"~/.codex" = "read"',
    '"~/.agents" = "read"',
    '"~/.codex/auth.json" = "deny"',
    ((Get-TomlString $Workspace) + ' = "write"'),
    $KitBlockEnd
  ) -join "`n"
  $body = "$Text" -replace "`r`n", "`n"
  $s = $body.IndexOf($KitBlockStart); $e = $body.IndexOf($KitBlockEnd)
  if ($s -ge 0 -and $e -gt $s) { $body = ($body.Substring(0, $s) -replace "`n+$", "`n") + ($body.Substring($e + $KitBlockEnd.Length) -replace "^`n+", '') }
  $lines = New-Object System.Collections.ArrayList
  foreach ($l in ($body -split "`n")) { [void]$lines.Add($l) }
  $top = $lines.Count
  for ($i = 0; $i -lt $lines.Count; $i++) { if ($lines[$i] -match '^\s*\[') { $top = $i; break } }
  $sandbox = $false; $perms = -1
  for ($i = 0; $i -lt $top; $i++) {
    if ($lines[$i] -match '^\s*sandbox_mode\s*=') { $sandbox = $true }
    if ($lines[$i] -match '^\s*default_permissions\s*=') { $perms = $i }
  }
  if ($sandbox) { return @{ Leave = 'your Codex settings choose a sandbox_mode' } }
  if ($perms -ge 0 -and $lines[$perms] -notmatch ('=\s*["'']' + $KitProfile + '["'']')) { return @{ Leave = 'your Codex settings choose another default_permissions' } }
  foreach ($l in $lines) { if ($l -match ('^\s*\[\s*permissions\.' + $KitProfile + '\b')) { return @{ Leave = "your Codex settings have their own $KitProfile profile" } } }
  if ($perms -lt 0) { $lines.Insert(0, "default_permissions = `"$KitProfile`"") }
  $out = ($lines -join "`n") -replace "`n+$", ''
  if ($out) { $out += "`n`n" }
  return @{ Text = $out + $block + "`n" }
}
