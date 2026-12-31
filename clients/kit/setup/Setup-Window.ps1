<#
.SYNOPSIS
  The GemsForge setup window for your AI helper.

.DESCRIPTION
  Opens a friendly window with the GemsForge logo and runs the same setup as
  Setup-MyAI.ps1 (which does all the work), then shows each step, what
  changed, and buttons to open your workspace, the ChatGPT app and the
  walkthrough page. It changes nothing by itself.

  The setup finds your workspace by itself, also when it was moved. You can
  choose the folder yourself on the first screen. When the setup finds several
  workspaces, or none on a computer that was set up before, it changes nothing
  and the window asks which folder to use.

  If the window can't open (for example on an older Windows), the classic
  setup opens in a PowerShell window instead.

  "Start Setup (Windows)" in the kit folder starts this file. Windows PowerShell 5.1 or
  PowerShell 7 on Windows.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$SetupDir = $PSScriptRoot
$KitRoot = Split-Path -Parent $SetupDir
$SetupScript = Join-Path $KitRoot 'Setup-MyAI.ps1'
$Walkthrough = Join-Path $KitRoot 'Start-Here.html'
$Logo = Join-Path $SetupDir 'gemsforge-logo.png'
$StoreUrl = 'https://get.microsoft.com/installer/download/9PLM9XGG6VKS?cid=website_cta_psi'
$Site = 'https://gemsforge.com'

# Opens the classic console setup. Used when the window can't start.
function Start-ClassicSetup {
  $shell = (Get-Process -Id $PID).Path
  Start-Process -FilePath $shell -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"{0}"' -f $SetupScript))
}

try {
  . (Join-Path $SetupDir 'SetupOutput.ps1')
  Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
} catch {
  Start-ClassicSetup
  return
}

[xml]$Xaml = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="GemsForge - Your AI helper setup" Width="760" Height="680" MinWidth="520" MinHeight="560"
        WindowStartupLocation="CenterScreen" Background="#F4F4F2" FontFamily="Segoe UI" FontSize="15" Foreground="#1F2A22">
  <Window.Resources>
    <Style x:Key="Primary" TargetType="Button">
      <Setter Property="Background" Value="#365E3C"/><Setter Property="Foreground" Value="White"/>
      <Setter Property="FontWeight" Value="Bold"/><Setter Property="Padding" Value="20,10"/><Setter Property="Margin" Value="0,0,10,8"/>
      <Setter Property="MinHeight" Value="44"/><Setter Property="Cursor" Value="Hand"/><Setter Property="BorderThickness" Value="0"/>
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="Button">
            <Border x:Name="b" Background="{TemplateBinding Background}" CornerRadius="22" Padding="{TemplateBinding Padding}"
                    BorderBrush="{TemplateBinding BorderBrush}" BorderThickness="{TemplateBinding BorderThickness}">
              <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
            </Border>
            <ControlTemplate.Triggers>
              <Trigger Property="IsMouseOver" Value="True"><Setter TargetName="b" Property="Opacity" Value="0.88"/></Trigger>
              <Trigger Property="IsKeyboardFocused" Value="True"><Setter TargetName="b" Property="BorderBrush" Value="#E3A63B"/><Setter TargetName="b" Property="BorderThickness" Value="3"/></Trigger>
              <Trigger Property="IsEnabled" Value="False"><Setter TargetName="b" Property="Opacity" Value="0.4"/></Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
    <Style x:Key="Ghost" TargetType="Button" BasedOn="{StaticResource Primary}">
      <Setter Property="Background" Value="Transparent"/><Setter Property="Foreground" Value="#365E3C"/>
      <Setter Property="BorderBrush" Value="#365E3C"/><Setter Property="BorderThickness" Value="2"/>
    </Style>
    <Style x:Key="Card" TargetType="Border">
      <Setter Property="Background" Value="White"/><Setter Property="BorderBrush" Value="#DFE4E0"/><Setter Property="BorderThickness" Value="1"/>
      <Setter Property="CornerRadius" Value="14"/><Setter Property="Padding" Value="20,16"/><Setter Property="Margin" Value="0,0,0,14"/>
    </Style>
  </Window.Resources>
  <DockPanel>
    <Border DockPanel.Dock="Top" Padding="28,22">
      <Border.Background>
        <LinearGradientBrush StartPoint="0,0" EndPoint="1,1"><GradientStop Color="#1F2A22" Offset="0.55"/><GradientStop Color="#23402B" Offset="1"/></LinearGradientBrush>
      </Border.Background>
      <StackPanel Orientation="Horizontal">
        <Image x:Name="LogoImage" Width="76" Height="76" Margin="0,0,18,0" AutomationProperties.Name="GemsForge logo"/>
        <StackPanel VerticalAlignment="Center">
          <TextBlock Text="Your AI helper setup" FontFamily="Georgia" FontWeight="Bold" FontSize="28" Foreground="White"/>
          <TextBlock Text="Sets up Codex in the ChatGPT app, one step at a time." Foreground="#C9D3CC" Margin="0,4,0,0" TextWrapping="Wrap"/>
        </StackPanel>
      </StackPanel>
    </Border>
    <Grid DockPanel.Dock="Top" Height="6">
      <Grid.ColumnDefinitions><ColumnDefinition/><ColumnDefinition/><ColumnDefinition/><ColumnDefinition/><ColumnDefinition/></Grid.ColumnDefinitions>
      <Rectangle Grid.Column="0" Fill="#365E3C"/><Rectangle Grid.Column="1" Fill="#E3A63B"/><Rectangle Grid.Column="2" Fill="#815F7E"/>
      <Rectangle Grid.Column="3" Fill="#2D7180"/><Rectangle Grid.Column="4" Fill="#5E7F4E"/>
    </Grid>
    <Border DockPanel.Dock="Bottom" Background="#1F2A22" Padding="28,12">
      <DockPanel>
        <TextBlock DockPanel.Dock="Right" Foreground="#C9D3CC" VerticalAlignment="Center">
          <Hyperlink x:Name="SiteLink" Foreground="#C9D3CC">gemsforge.com</Hyperlink>
        </TextBlock>
        <TextBlock Foreground="#C9D3CC" VerticalAlignment="Center"><Run FontWeight="Bold" Foreground="White">GemsForge</Run><Run Text="  ·  Refined for real life."/></TextBlock>
      </DockPanel>
    </Border>
    <ScrollViewer VerticalScrollBarVisibility="Auto">
      <StackPanel Margin="28,22,28,10">

        <StackPanel x:Name="WelcomePanel">
          <TextBlock Text="Hi! Here is what will happen." FontFamily="Georgia" FontWeight="Bold" FontSize="22" Margin="0,0,0,12"/>
          <Border Style="{StaticResource Card}">
            <StackPanel>
              <TextBlock Text="What it adds" FontWeight="Bold" Margin="0,0,0,6"/>
              <TextBlock TextWrapping="Wrap">A folder called <Bold>My AI Workspace</Bold> with the folders you pick below, your rules file and 10 job skills, all in your own user folder. It takes about a minute.</TextBlock>
            </StackPanel>
          </Border>
          <Border Style="{StaticResource Card}">
            <StackPanel>
              <TextBlock Text="My promises" FontWeight="Bold" Margin="0,0,0,6"/>
              <TextBlock TextWrapping="Wrap" LineHeight="24">✓  I only add folders and files in your own user folder, or in the workspace folder you choose yourself.<LineBreak/>✓  I never delete anything.<LineBreak/>✓  I never ask for a password.<LineBreak/>✓  I never send anything over the internet.</TextBlock>
            </StackPanel>
          </Border>
          <Border Style="{StaticResource Card}">
            <StackPanel>
              <TextBlock Text="What is this workspace for?" FontWeight="Bold" Margin="0,0,0,6"/>
              <RadioButton x:Name="TypePersonal" GroupName="WorkspaceType" IsChecked="True" Margin="0,4,0,4" VerticalContentAlignment="Center">
                <TextBlock TextWrapping="Wrap"><Bold>Personal:</Bold> my own taxes, home, real estate, shop, content and personal files.</TextBlock>
              </RadioButton>
              <RadioButton x:Name="TypeBusiness" GroupName="WorkspaceType" Margin="0,4,0,4" VerticalContentAlignment="Center">
                <TextBlock TextWrapping="Wrap"><Bold>Business:</Bold> my business files and my clients' files.</TextBlock>
              </RadioButton>
              <RadioButton x:Name="TypeBoth" GroupName="WorkspaceType" Margin="0,4,0,4" VerticalContentAlignment="Center">
                <TextBlock TextWrapping="Wrap"><Bold>Both:</Bold> all of them.</TextBlock>
              </RadioButton>
              <TextBlock TextWrapping="Wrap" Foreground="#5F6B66" Margin="0,6,0,0">You can change this later by running the setup again. Folders are only ever added, never removed.</TextBlock>
            </StackPanel>
          </Border>
          <Border Style="{StaticResource Card}">
            <StackPanel>
              <TextBlock Text="Where is your workspace?" FontWeight="Bold" Margin="0,0,0,6"/>
              <TextBlock x:Name="PlaceText" TextWrapping="Wrap" Margin="0,0,0,10" Text="The setup finds your workspace by itself, also when it was moved. On a new computer it makes one in your user folder."/>
              <WrapPanel><Button x:Name="PlaceButton" Style="{StaticResource Ghost}" Content="Choose my workspace folder"/></WrapPanel>
            </StackPanel>
          </Border>
          <TextBlock TextWrapping="Wrap" Foreground="#5F6B66" Margin="0,0,0,14">Safe to run again: it only updates what changed, and keeps a backup of anything it replaces.</TextBlock>
          <WrapPanel>
            <Button x:Name="StartButton" Style="{StaticResource Primary}" Content="Start setup" IsDefault="True"/>
            <Button x:Name="GuideButton" Style="{StaticResource Ghost}" Content="Open the walkthrough"/>
          </WrapPanel>
        </StackPanel>

        <StackPanel x:Name="RunPanel" Visibility="Collapsed">
          <TextBlock x:Name="RunHeading" Text="Setting things up…" FontFamily="Georgia" FontWeight="Bold" FontSize="22" Margin="0,0,0,12"/>
          <Border Style="{StaticResource Card}"><StackPanel x:Name="StepList"/></Border>
          <Border x:Name="AppPanel" Style="{StaticResource Card}" Background="#FFF6E3" BorderBrush="#E3A63B" Visibility="Collapsed">
            <StackPanel>
              <TextBlock Text="The ChatGPT app wasn't found yet" FontWeight="Bold" Margin="0,0,0,6"/>
              <TextBlock TextWrapping="Wrap" Margin="0,0,0,10">Install it from the Microsoft Store, sign in, open Codex once, then press Run setup again.</TextBlock>
              <WrapPanel>
                <Button x:Name="StoreButton" Style="{StaticResource Primary}" Content="Open the download page"/>
                <Button x:Name="AgainButton" Style="{StaticResource Ghost}" Content="Run setup again"/>
              </WrapPanel>
            </StackPanel>
          </Border>
          <Border x:Name="ErrorPanel" Style="{StaticResource Card}" Background="#FDECEC" BorderBrush="#B3261E" Visibility="Collapsed">
            <StackPanel>
              <TextBlock Text="Something went wrong" FontWeight="Bold" Foreground="#8C1D18" Margin="0,0,0,6"/>
              <TextBlock x:Name="ErrorText" TextWrapping="Wrap" Margin="0,0,0,6"/>
              <TextBlock TextWrapping="Wrap" Margin="0,0,0,10">Nothing was deleted. Take a screenshot of this window and send it to GemsForge.</TextBlock>
              <WrapPanel><Button x:Name="ClassicButton" Style="{StaticResource Ghost}" Content="Try the classic setup"/></WrapPanel>
            </StackPanel>
          </Border>
          <Border x:Name="ChoicePanel" Style="{StaticResource Card}" Background="#FFF6E3" BorderBrush="#E3A63B" Visibility="Collapsed">
            <StackPanel>
              <TextBlock x:Name="ChoiceHeading" FontWeight="Bold" Margin="0,0,0,6"/>
              <TextBlock x:Name="ChoiceText" TextWrapping="Wrap" Margin="0,0,0,10"/>
              <ListBox x:Name="FoundList" Margin="0,0,0,10" AutomationProperties.Name="Workspaces found"/>
              <WrapPanel>
                <Button x:Name="UseFoundButton" Style="{StaticResource Primary}" Content="Use the selected folder"/>
                <Button x:Name="PickButton" Style="{StaticResource Ghost}" Content="Choose the folder myself"/>
                <Button x:Name="NewButton" Style="{StaticResource Ghost}" Content="Make a new workspace"/>
              </WrapPanel>
              <TextBlock TextWrapping="Wrap" Foreground="#5F6B66" Margin="0,6,0,0">Nothing has changed yet. The setup never moves, copies or deletes a workspace.</TextBlock>
            </StackPanel>
          </Border>
          <StackPanel x:Name="DonePanel" Visibility="Collapsed">
            <Border Style="{StaticResource Card}">
              <StackPanel>
                <TextBlock Text="Your next steps" FontWeight="Bold" Margin="0,0,0,6"/>
                <TextBlock TextWrapping="Wrap" LineHeight="24">1.  Open the ChatGPT app and choose <Bold>Codex</Bold>.<LineBreak/>2.  Open your workspace folder itself as the project, not the folder above it.<LineBreak/>3.  Under the message box, choose <Bold>Ask for approval</Bold>.<LineBreak/>4.  Turn on your guard: choose <Bold>Review hooks</Bold> (or Settings, then Hooks) and trust the two My AI Kit guard hooks.<LineBreak/>5.  Send your first message: <Bold>Check my setup</Bold>.<LineBreak/>6.  Then ask in plain words, for example: “Help me make a checklist of my tax documents for this year.”</TextBlock>
                <TextBlock x:Name="WorkspaceText" TextWrapping="Wrap" Foreground="#5F6B66" Margin="0,10,0,0"/>
              </StackPanel>
            </Border>
            <WrapPanel Margin="0,0,0,8">
              <Button x:Name="WorkspaceButton" Style="{StaticResource Primary}" Content="Open my workspace"/>
              <Button x:Name="ChatGptButton" Style="{StaticResource Primary}" Content="Open ChatGPT"/>
              <Button x:Name="GuideButton2" Style="{StaticResource Ghost}" Content="Back to the walkthrough"/>
            </WrapPanel>
            <Expander Header="What changed on this computer" Margin="0,0,0,10">
              <TextBox x:Name="ChangesText" IsReadOnly="True" TextWrapping="Wrap" BorderThickness="0" Background="Transparent" Margin="0,8,0,0" FontFamily="Consolas" FontSize="13"/>
            </Expander>
            <Button x:Name="CloseButton" Style="{StaticResource Ghost}" Content="Close" HorizontalAlignment="Left"/>
          </StackPanel>
        </StackPanel>

      </StackPanel>
    </ScrollViewer>
  </DockPanel>
</Window>
'@

try {
  $Window = [Windows.Markup.XamlReader]::Load((New-Object System.Xml.XmlNodeReader $Xaml))
} catch {
  Start-ClassicSetup
  return
}
$ui = @{}
$Xaml.SelectNodes('//*[@*[local-name()="Name"]]') | ForEach-Object {
  $name = $_.Attributes | Where-Object { $_.LocalName -eq 'Name' } | Select-Object -First 1 -ExpandProperty Value
  $ui[$name] = $Window.FindName($name)
}

# The logo, in the header and as the window and taskbar icon.
if (Test-Path -LiteralPath $Logo) {
  $bitmap = New-Object Windows.Media.Imaging.BitmapImage
  $bitmap.BeginInit(); $bitmap.CacheOption = 'OnLoad'; $bitmap.UriSource = New-Object Uri $Logo; $bitmap.EndInit()
  $ui.LogoImage.Source = $bitmap
  $Window.Icon = $bitmap
}

# The usual place for the workspace, and where an earlier run said it is now
# (Setup-MyAI.ps1 keeps that as one line in "My workspace location.txt" beside
# the rules). The usual place when there is no such line or the folder is gone.
$UsualWorkspace = Join-Path $env:USERPROFILE 'My AI Workspace'
function Get-KnownWorkspace {
  try {
    $file = Join-Path (Join-Path $env:USERPROFILE '.codex') 'My workspace location.txt'
    if (Test-Path -LiteralPath $file) {
      $saved = "$(Get-Content -LiteralPath $file -TotalCount 1 -Encoding UTF8)".Trim()
      if ($saved -and (Test-Path -LiteralPath $saved -PathType Container)) { return $saved }
    }
  } catch { }
  return $UsualWorkspace
}

# Start on the workspace type an earlier run remembered (Setup-MyAI.ps1 keeps
# it as one word in "My workspace type.txt"); personal when there is none.
# $typeKnown says whether a remembered type was read: when it wasn't and no
# type is clicked, the window passes no type, so the setup keeps the type of a
# workspace it finds (personal on a new computer).
$typeKnown = $false
try {
  $typeFile = Join-Path (Get-KnownWorkspace) 'My workspace type.txt'
  if (Test-Path -LiteralPath $typeFile) {
    $remembered = "$(Get-Content -LiteralPath $typeFile -TotalCount 1)".Trim().ToLower()
    if ($remembered -eq 'business') { $ui.TypeBusiness.IsChecked = $true; $typeKnown = $true }
    elseif ($remembered -eq 'both') { $ui.TypeBoth.IsChecked = $true; $typeKnown = $true }
    elseif ($remembered -eq 'personal') { $typeKnown = $true }
  }
} catch { }

# The workspace type chosen in the window: personal, business or both.
function Get-ChosenType {
  if ($ui.TypeBusiness.IsChecked) { return 'business' }
  if ($ui.TypeBoth.IsChecked) { return 'both' }
  return 'personal'
}

# Folder: the workspace folder chosen in the window; empty lets the setup find it.
# TypeSet: a type was remembered or clicked, so it is passed to the setup.
$state = @{ Workspace = $null; Process = $null; Out = $null; Err = $null; Result = $null; Shown = 0; Folder = ''; TypeSet = $typeKnown }

# Opens the Windows folder chooser. Returns the folder, or nothing when closed.
function Select-WorkspaceFolder {
  try {
    Add-Type -AssemblyName System.Windows.Forms
    $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    $dialog.Description = 'Choose your workspace folder (My AI Workspace).'
    $dialog.ShowNewFolderButton = $false
    if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { return $dialog.SelectedPath }
  } catch {
    [void][Windows.MessageBox]::Show("I couldn't open the folder chooser.", 'GemsForge')
  }
  return ''
}

# Opens a file, folder or web page with Windows, without stopping the window on failure.
function Open-Item([string]$Target) {
  try { Start-Process $Target } catch { [void][Windows.MessageBox]::Show("Couldn't open: $Target", 'GemsForge') }
}

# Turns a colour like '#365E3C' into a brush.
function New-Brush([string]$Color) { (New-Object Windows.Media.BrushConverter).ConvertFromString($Color) }

# Adds one step row: a round mark and the step title.
function Add-StepRow($Step, [bool]$Attention) {
  $row = New-Object Windows.Controls.DockPanel
  $row.Margin = New-Object Windows.Thickness 0, 6, 0, 6
  $mark = New-Object Windows.Controls.Border
  $mark.Width = 30; $mark.Height = 30; $mark.CornerRadius = New-Object Windows.CornerRadius 15
  $mark.Margin = New-Object Windows.Thickness 0, 0, 12, 0
  $label = New-Object Windows.Controls.TextBlock
  $label.HorizontalAlignment = [Windows.HorizontalAlignment]::Center; $label.VerticalAlignment = [Windows.VerticalAlignment]::Center
  $label.FontWeight = [Windows.FontWeights]::Bold; $label.Foreground = New-Brush '#FFFFFF'
  if ($Attention) { $mark.Background = New-Brush '#E3A63B'; $label.Text = '!' }
  elseif ($Step.Done) { $mark.Background = New-Brush '#365E3C'; $label.Text = [string][char]0x2713 }
  else { $mark.Background = New-Brush '#5F6B66'; $label.Text = "$($Step.Number)" }
  $mark.Child = $label
  [Windows.Controls.DockPanel]::SetDock($mark, [Windows.Controls.Dock]::Left)
  [void]$row.Children.Add($mark)
  $text = New-Object Windows.Controls.TextBlock
  $text.TextWrapping = [Windows.TextWrapping]::Wrap; $text.VerticalAlignment = [Windows.VerticalAlignment]::Center
  $text.Inlines.Add((New-Object Windows.Documents.Bold (New-Object Windows.Documents.Run ("Step {0}  " -f $Step.Number))))
  $text.Inlines.Add((New-Object Windows.Documents.Run $Step.Title))
  [void]$row.Children.Add($text)
  [void]$ui.StepList.Children.Add($row)
}

# Asks the question the setup stopped with: which workspace to use when it
# found several (or one, without having seen every folder), what to do when it
# found none, or which folder instead of one that isn't a workspace. The setup
# changed nothing; the answer starts it again.
function Show-Choice($Result) {
  $ui.RunHeading.Text = 'One question first'
  $ui.FoundList.Items.Clear()
  foreach ($path in $Result.Found) { [void]$ui.FoundList.Items.Add($path) }
  $listed = $Result.Found.Count -gt 0 -and $Result.Choice -ne 'refused'
  if ($Result.Choice -eq 'refused') {
    # The folder chosen in the window was refused, so it is forgotten.
    $state.Folder = ''
    $ui.PlaceText.Text = 'The setup finds your workspace by itself, also when it was moved. On a new computer it makes one in your user folder.'
    $ui.ChoiceHeading.Text = "That folder isn't a workspace"
    $ui.ChoiceText.Text = 'Choose the folder My AI Workspace itself. If you have no workspace yet, make a new one.'
  } elseif ($Result.Choice -eq 'several') {
    $ui.ChoiceHeading.Text = 'I found more than one workspace'
    $ui.ChoiceText.Text = 'Pick the one you use, then press Use the selected folder.'
  } elseif ($Result.Choice -eq 'unsure') {
    $ui.ChoiceHeading.Text = 'Is this your workspace?'
    $ui.ChoiceText.Text = 'I found one workspace, but I stopped looking before I had seen every folder, so there may be another. If this is the one you use, press Use the selected folder. If not, choose the folder yourself.'
  } else {
    $ui.ChoiceHeading.Text = "I couldn't find your workspace"
    if ($Result.Error -like '*stopped looking*') {
      $ui.ChoiceText.Text = 'This computer was set up before, but I stopped looking for your folder My AI Workspace before I had seen every folder. If you moved it, choose the folder. If you no longer have one, make a new one.'
    } else {
      $ui.ChoiceText.Text = "This computer was set up before, but your folder My AI Workspace isn't in the usual place, your cloud-drive folders, Documents, Desktop or the other folders in your user folder. If you moved it, choose the folder. If you no longer have one, make a new one."
    }
  }
  if ($listed) { $ui.FoundList.SelectedIndex = 0 }
  $forListed = if ($listed) { [Windows.Visibility]::Visible } else { [Windows.Visibility]::Collapsed }
  $forNone = if ($listed) { [Windows.Visibility]::Collapsed } else { [Windows.Visibility]::Visible }
  $ui.FoundList.Visibility = $forListed
  $ui.UseFoundButton.Visibility = $forListed
  $ui.NewButton.Visibility = $forNone
  $ui.ChoicePanel.Visibility = [Windows.Visibility]::Visible
}

# Shows the finished run: steps one by one, then the result panels.
function Show-Result {
  $r = $state.Result
  $reveal = New-Object Windows.Threading.DispatcherTimer
  $reveal.Interval = [TimeSpan]::FromMilliseconds(450)
  $reveal.Add_Tick({
    $r = $state.Result
    if ($state.Shown -lt $r.Steps.Count) {
      $step = $r.Steps[$state.Shown]
      Add-StepRow $step ($step.Number -eq 1 -and $r.AppMissing)
      $state.Shown++
      return
    }
    $this.Stop()
    if ($r.Error -and $r.Choice) { Show-Choice $r; return }
    if ($r.Error) {
      # A folder chosen in the window that the setup refused is forgotten.
      $state.Folder = ''
      $ui.RunHeading.Text = 'The setup stopped'
      $ui.ErrorText.Text = $r.Error
      $ui.ErrorPanel.Visibility = [Windows.Visibility]::Visible
      return
    }
    if ($r.AppMissing) { $ui.AppPanel.Visibility = [Windows.Visibility]::Visible }
    $ui.RunHeading.Text = if ($r.AppMissing) { 'Almost there' } else { 'All done!' }
    $state.Workspace = $r.Workspace
    if ($r.Workspace) { $ui.WorkspaceText.Text = "Your workspace: $($r.Workspace)" }
    $ui.ChangesText.Text = if ($r.Changes.Count) { $r.Changes -join [Environment]::NewLine } else { 'Nothing needed changing: everything was already up to date.' }
    $ui.DonePanel.Visibility = [Windows.Visibility]::Visible
    $ui.WorkspaceButton.Focus() | Out-Null
  })
  $reveal.Start()
}

# Runs Setup-MyAI.ps1 in the background (no console window) and waits without freezing the window.
function Start-Setup {
  $ui.WelcomePanel.Visibility = [Windows.Visibility]::Collapsed
  $ui.RunPanel.Visibility = [Windows.Visibility]::Visible
  $ui.AppPanel.Visibility = [Windows.Visibility]::Collapsed; $ui.ErrorPanel.Visibility = [Windows.Visibility]::Collapsed; $ui.DonePanel.Visibility = [Windows.Visibility]::Collapsed
  $ui.ChoicePanel.Visibility = [Windows.Visibility]::Collapsed
  $ui.StepList.Children.Clear(); $state.Shown = 0
  $ui.RunHeading.Text = 'Setting things up...'
  $options = ' -NoPause'
  if ($state.TypeSet) { $options += ' -WorkspaceType ' + (Get-ChosenType) }
  # Both paths go inside single quotes. EscapeSingleQuotedStringContent doubles
  # every kind of single quote PowerShell reads as one, the curly ones too, so
  # an apostrophe in a folder name can't end the quoted text early.
  if ($state.Folder) { $options += " -WorkspaceFolder '{0}'" -f [Management.Automation.Language.CodeGeneration]::EscapeSingleQuotedStringContent($state.Folder) }
  $command = "[Console]::OutputEncoding = [Text.Encoding]::UTF8; & '{0}'{1}" -f [Management.Automation.Language.CodeGeneration]::EscapeSingleQuotedStringContent($SetupScript), $options
  $info = New-Object Diagnostics.ProcessStartInfo
  $info.FileName = (Get-Process -Id $PID).Path
  $info.Arguments = '-NoProfile -ExecutionPolicy Bypass -EncodedCommand ' + [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($command))
  $info.UseShellExecute = $false; $info.CreateNoWindow = $true
  $info.RedirectStandardOutput = $true; $info.RedirectStandardError = $true
  $info.StandardOutputEncoding = [Text.Encoding]::UTF8
  try {
    $state.Process = [Diagnostics.Process]::Start($info)
  } catch {
    $state.Result = Read-SetupOutput @("Something went wrong: couldn't start the setup ($($_.Exception.Message))")
    Show-Result
    return
  }
  # Read both outputs while the setup runs, so a long run never stalls.
  $state.Out = $state.Process.StandardOutput.ReadToEndAsync()
  $state.Err = $state.Process.StandardError.ReadToEndAsync()
  $wait = New-Object Windows.Threading.DispatcherTimer
  $wait.Interval = [TimeSpan]::FromMilliseconds(200)
  $wait.Add_Tick({
    if (-not ($state.Process.HasExited -and $state.Out.IsCompleted -and $state.Err.IsCompleted)) { return }
    $this.Stop()
    $lines = ($state.Out.Result + "`n" + $state.Err.Result) -split "`r?`n"
    $state.Result = Read-SetupOutput $lines
    if (-not $state.Result.Error -and $state.Process.ExitCode -ne 0) {
      $state.Result.Error = "The setup ended early (code $($state.Process.ExitCode))."
    }
    Show-Result
  })
  $wait.Start()
}

# Opens the ChatGPT app from the Start menu, the same way the classic setup does.
function Open-ChatGpt {
  try {
    $start = Get-StartApps | Where-Object { $_.Name -like 'ChatGPT*' } | Select-Object -First 1
    if ($start) { Start-Process ("shell:AppsFolder\{0}" -f $start.AppID); return }
  } catch { }
  [void][Windows.MessageBox]::Show("I couldn't open ChatGPT for you. Open it from the Start menu, then choose Codex.", 'GemsForge')
}

foreach ($radio in @($ui.TypePersonal, $ui.TypeBusiness, $ui.TypeBoth)) { $radio.Add_Click({ $state.TypeSet = $true }) }
$ui.PlaceButton.Add_Click({
  $folder = Select-WorkspaceFolder
  if ($folder) { $state.Folder = $folder; $ui.PlaceText.Text = "The setup will use: $folder" }
})
$ui.UseFoundButton.Add_Click({ if ($ui.FoundList.SelectedItem) { $state.Folder = [string]$ui.FoundList.SelectedItem; Start-Setup } })
$ui.PickButton.Add_Click({
  $folder = Select-WorkspaceFolder
  if ($folder) { $state.Folder = $folder; Start-Setup }
})
$ui.NewButton.Add_Click({ $state.Folder = $UsualWorkspace; Start-Setup })
$ui.StartButton.Add_Click({ Start-Setup })
$ui.AgainButton.Add_Click({ Start-Setup })
$ui.GuideButton.Add_Click({ Open-Item $Walkthrough })
$ui.GuideButton2.Add_Click({ Open-Item $Walkthrough })
$ui.StoreButton.Add_Click({ Open-Item $StoreUrl })
$ui.SiteLink.Add_Click({ Open-Item $Site })
$ui.WorkspaceButton.Add_Click({ if ($state.Workspace) { Open-Item $state.Workspace } })
$ui.ChatGptButton.Add_Click({ Open-ChatGpt })
$ui.ClassicButton.Add_Click({ Start-ClassicSetup })
$ui.CloseButton.Add_Click({ $Window.Close() })

[void]$Window.ShowDialog()
