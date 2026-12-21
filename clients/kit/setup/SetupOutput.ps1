<#
  Reads the text that Setup-MyAI.ps1 prints and turns it into plain facts the
  setup window can show: which steps ran, where the workspace is, whether the
  ChatGPT app was found, what changed, and any error. When the setup stopped
  with a question, it also says which (Choice) and lists the workspaces it
  found (Found), so the window can ask:
    several  it found more than one workspace
    unsure   it found one, but stopped looking before it had seen every folder
    none     it found none on a computer that was set up before
    refused  the folder it was given isn't a workspace
  Kept apart from the window so it can be tested without Windows.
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
    Choice     = $null
    Found      = New-Object System.Collections.Generic.List[string]
  }
  $inChanges = $false
  $current = $null
  foreach ($raw in $Lines) {
    $line = "$raw".TrimEnd()
    $text = $line.Trim()
    if ($text -match '^Something went wrong: (.+)$') {
      $result.Error = $Matches[1]; $inChanges = $false
      # The stops that only need an answer: which workspace, whether to make a new one, or another folder.
      if ($result.Error -like 'I found more than one workspace*') { $result.Choice = 'several' }
      elseif ($result.Error -like 'I stopped looking after*') { $result.Choice = 'unsure' }
      elseif ($result.Error -like 'This computer was set up before, but I*') { $result.Choice = 'none' }
      elseif ($result.Error -like "That folder isn't a workspace*") { $result.Choice = 'refused' }
      continue
    }
    if ($text -match '^\d+\s+Workspace found: (.+)$') { $result.Found.Add($Matches[1].Trim()); continue }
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
