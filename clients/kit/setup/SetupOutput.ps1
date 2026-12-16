<#
  Reads the text that Setup-MyAI.ps1 prints and turns it into plain facts the
  setup window can show: which steps ran, where the workspace is, whether the
  ChatGPT app was found, what changed, and any error. Kept apart from the
  window so it can be tested without Windows.
#>

# Returns one object describing a setup run from its printed lines.
function Read-SetupOutput([string[]]$Lines) {
  $result = [ordered]@{
    Steps      = New-Object System.Collections.Generic.List[object]
    Workspace  = $null
    AppMissing = $false
    Changes    = New-Object System.Collections.Generic.List[string]
    Finished   = $false
    Error      = $null
  }
  $inChanges = $false
  $current = $null
  foreach ($raw in $Lines) {
    $line = "$raw".TrimEnd()
    $text = $line.Trim()
    if ($text -match '^Something went wrong: (.+)$') { $result.Error = $Matches[1]; $inChanges = $false; continue }
    if ($text -match '^Step (\d+) of (\d+)\s+(.+)$') {
      $current = [ordered]@{ Number = [int]$Matches[1]; Title = $Matches[3].Trim(); Done = $false; Notes = New-Object System.Collections.Generic.List[string] }
      $result.Steps.Add($current)
      continue
    }
    if ($text -match '^\[ok\] (.+)$') {
      if ($current) { $current.Done = $true; $current.Notes.Add($Matches[1]) }
      if ($Matches[1] -match '^Your workspace is at: (.+)$') { $result.Workspace = $Matches[1].Trim() }
      continue
    }
    if ($text -like "I couldn't find the ChatGPT app yet*") { $result.AppMissing = $true; continue }
    if ($text -eq 'What changed:') { $inChanges = $true; continue }
    if ($inChanges) {
      if ($text -eq '') { $inChanges = $false; continue }
      $result.Changes.Add($text)
      continue
    }
    if ($text -like 'All done!*') { $result.Finished = $true }
  }
  # The last step ("Try it") prints instructions, not an [ok] line: it is done when the run finished.
  if ($result.Finished -and $result.Steps.Count -gt 0) { $result.Steps[$result.Steps.Count - 1].Done = $true }
  [pscustomobject]$result
}
