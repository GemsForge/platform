#!/bin/bash
# Guided setup for your AI helper (Codex in the ChatGPT app on a Mac).
#
# The Mac twin of Setup-MyAI.ps1. It only creates folders and copies files into
# your own home folder. It never deletes anything, never asks for passwords and
# never sends anything over the internet. Running it again is safe: files that
# are already up to date are left alone, and any file it replaces is kept as a
# backup.
#
# What it sets up:
#   - Your workspace folder ("My AI Workspace" in your home folder) with folders
#     for Taxes, Home, Real estate, Shop, Content, Personal and To sort.
#   - Your rules (AGENTS.md) in the workspace and in Codex's home folder
#     (~/.codex), so Codex follows them in every chat.
#   - "How my AI helper is set up" in the workspace: where everything lives
#     and how to check or re-run the setup. Codex answers from it.
#   - Your 8 job skills in ~/.agents/skills, where Codex finds them.
#   - A starter project in My AI Workspace/Projects (added only when missing).
#
# Double-click "Start Setup (Mac).command" in the kit folder to run it.
# Options (for tests): --home <folder>  --workspace <name>  --no-pause
# Works with the bash that comes with macOS (3.2) and newer.

set -u

HOME_DIR="$HOME"
WORKSPACE_NAME="My AI Workspace"
NO_PAUSE=0
while [ $# -gt 0 ]; do
  case "$1" in
    --home) HOME_DIR="${2:-}"; shift 2 ;;
    --workspace) WORKSPACE_NAME="${2:-}"; shift 2 ;;
    --no-pause) NO_PAUSE=1; shift ;;
    *) shift ;;
  esac
done

KIT_ROOT="$(cd "$(dirname "$0")" && pwd)"
KIT_DIR="$KIT_ROOT/codex"
LOGO="$KIT_ROOT/setup/gemsforge-logo.png"
STAMP="$(date +%Y%m%d-%H%M%S)"
DOWNLOAD_URL="https://learn.chatgpt.com/docs/app"
SUMMARY=""

# Explains an error in plain words and keeps the window open, then stops.
fail() {
  echo ""
  echo "Something went wrong: $1"
  echo "Nothing was deleted. Take a screenshot of this window and send it to GemsForge."
  if [ "$NO_PAUSE" -eq 0 ]; then read -r -p "Press Enter to close " _; fi
  exit 1
}

# Remembers one line for the "What changed" list.
note() { SUMMARY="${SUMMARY}$1
"; }

show_step() {
  echo ""
  echo "  ----------------------------------------------------------"
  echo "  Step $1 of 6   $2"
  echo "  ----------------------------------------------------------"
}

show_done() { echo "  [ok] $1"; }

wait_next() { if [ "$NO_PAUSE" -eq 0 ]; then read -r -p "Press Enter to continue " _; fi; }

# Shows a GemsForge dialog with the logo (Mac only). Prints the button chosen.
# Falls back to a standard icon if the logo can't be used.
dialog() {
  local text="$1" buttons="$2" default="$3"
  command -v osascript >/dev/null 2>&1 || { echo "$default"; return; }
  osascript - "$text" "$buttons" "$default" "$LOGO" <<'APPLESCRIPT' 2>/dev/null || echo ""
on run argv
  set msg to item 1 of argv
  set btns to paragraphs of item 2 of argv
  set dflt to item 3 of argv
  try
    set r to display dialog msg with title "GemsForge - Your AI helper setup" buttons btns default button dflt with icon (POSIX file (item 4 of argv))
  on error number n
    if n is -128 then return ""
    set r to display dialog msg with title "GemsForge - Your AI helper setup" buttons btns default button dflt with icon note
  end try
  return button returned of r
end run
APPLESCRIPT
}

# Copies one file only when the target doesn't exist yet, so your own edits
# (a project note, for example) are never replaced.
add_kit_file() {
  [ -e "$2" ] && return 0
  mkdir -p "$(dirname "$2")" || fail "Couldn't make the folder $(dirname "$2")."
  cp "$1" "$2" || fail "Couldn't copy $1."
  note "Added: $2"
}

# Copies one file. Skips it when the target already matches; otherwise keeps
# the old target as "<name>.backup-<time>" before replacing it. Never deletes.
copy_kit_file() {
  mkdir -p "$(dirname "$2")" || fail "Couldn't make the folder $(dirname "$2")."
  if [ -e "$2" ]; then
    if cmp -s "$1" "$2"; then note "Already up to date: $2"; return 0; fi
    cp "$2" "$2.backup-$STAMP" || fail "Couldn't keep a backup of $2."
    note "Updated (old copy kept as backup): $2"
  else
    note "Added: $2"
  fi
  cp "$1" "$2" || fail "Couldn't copy $1."
}

[ -f "$KIT_DIR/AGENTS.md" ] || fail "The kit files are missing. Keep Setup-MyAI.sh next to the 'codex' folder it came with."
[ -n "$HOME_DIR" ] && [ -d "$HOME_DIR" ] || fail "Couldn't find your home folder ($HOME_DIR)."

echo ""
echo "  =========================================================="
echo "     G E M S F O R G E      Your AI helper setup"
echo "     https://gemsforge.com   ·   Refined for real life."
echo "  =========================================================="
echo ""
echo "  Hi! I will set up your AI helper in 6 short steps."
echo ""
echo "  My promises:"
echo "    * I only add folders and files in your own home folder."
echo "    * I never delete anything."
echo "    * I never ask for a password."
echo "    * I never send anything over the internet."
echo ""

if [ "$NO_PAUSE" -eq 0 ]; then
  choice="$(dialog "Hi! I will set up your AI helper in 6 short steps. It takes about a minute.

My promises: I only add folders and files in your own home folder. I never delete anything, never ask for a password and never send anything over the internet." "Not now
Start setup" "Start setup")"
  if [ "$choice" != "Start setup" ]; then echo "  Setup not started. Nothing changed."; exit 0; fi
fi

# Step 1: is the ChatGPT app (which includes Codex) installed?
show_step 1 "Check that the ChatGPT app with Codex is installed"
APP_FOUND=0
for app in "/Applications/ChatGPT.app" "/Applications/Codex.app" "$HOME_DIR/Applications/ChatGPT.app" "$HOME_DIR/Applications/Codex.app"; do
  [ -d "$app" ] && APP_FOUND=1
done
command -v codex >/dev/null 2>&1 && APP_FOUND=1
if [ "$APP_FOUND" -eq 1 ]; then
  show_done "Found the ChatGPT app."
else
  echo "I couldn't find the ChatGPT app yet. Download it for Mac, sign in, open Codex once, then run this setup again."
  echo "Download page: $DOWNLOAD_URL"
  note "ChatGPT app not found yet: install it, then run this setup again."
  if [ "$NO_PAUSE" -eq 0 ] && command -v open >/dev/null 2>&1; then
    answer="$(dialog "I couldn't find the ChatGPT app yet. Download it for Mac, sign in, open Codex once, then run this setup again. I will still set up your folders now." "Not now
Open the download page" "Open the download page")"
    [ "$answer" = "Open the download page" ] && open "$DOWNLOAD_URL"
  fi
fi

# Step 2: workspace folders.
show_step 2 "Make your workspace folder, '$WORKSPACE_NAME'"
WORKSPACE="$HOME_DIR/$WORKSPACE_NAME"
for name in "Taxes" "Home" "Real estate" "Shop" "Content" "Personal" "To sort" "To sort/To delete"; do
  if [ ! -d "$WORKSPACE/$name" ]; then
    mkdir -p "$WORKSPACE/$name" || fail "Couldn't make the folder $WORKSPACE/$name."
    note "Made folder: $WORKSPACE/$name"
  fi
done
show_done "Your workspace is at: $WORKSPACE"
echo "  This is the one folder Codex works in. Find it in Finder under your name."

# Step 3: rules.
show_step 3 "Give Codex your rules"
copy_kit_file "$KIT_DIR/AGENTS.md" "$WORKSPACE/AGENTS.md"
copy_kit_file "$KIT_DIR/AGENTS.md" "$HOME_DIR/.codex/AGENTS.md"
# The setup facts Codex answers from. Kit-owned, like the rules: a newer kit
# replaces it and keeps the old copy as a backup.
SETUP_GUIDE="How my AI helper is set up.md"
copy_kit_file "$KIT_DIR/$SETUP_GUIDE" "$WORKSPACE/$SETUP_GUIDE"
show_done "Codex has your rules."
echo "  In every chat it will use plain words, ask before it changes or sends anything,"
echo "  and keep your private things private."

# Step 4: skills.
show_step 4 "Give Codex your 8 job skills"
for skill in "$KIT_DIR/.agents/skills/"*/; do
  skill="${skill%/}"
  name="$(basename "$skill")"
  while IFS= read -r file; do
    [ -n "$file" ] && copy_kit_file "$file" "$HOME_DIR/.agents/skills/$name/${file#"$skill"/}"
  done <<EOF
$(find "$skill" -type f)
EOF
  echo "  - $name"
done
show_done "Codex has your 8 job skills."

# Step 5: a starter project (added only when missing; never replaces your notes).
show_step 5 "Set up your first project"
if [ -d "$KIT_DIR/workspace" ]; then
  while IFS= read -r file; do
    [ -n "$file" ] && add_kit_file "$file" "$WORKSPACE/${file#"$KIT_DIR/workspace/"}"
  done <<EOF
$(find "$KIT_DIR/workspace" -type f)
EOF
fi
show_done "Your first project is ready in: $WORKSPACE/Projects"
echo "  It has a project note for Codex to read, and a short guide called 'How projects work'."
echo "  You also get an empty accounts list in Personal and a shop catalog in Shop. Codex keeps them up to date."

# Step 6: first steps.
show_step 6 "Try it"
echo "1. Open the ChatGPT app and choose Codex."
echo "2. Open your workspace folder as the project: $WORKSPACE"
echo "3. Under the message box, choose 'Ask for approval' so Codex checks with you before it changes anything."
echo "4. Try one of these:"
echo '   - "Help me make a checklist of my tax documents for this year."'
echo '   - "Look at my Downloads folder and suggest a folder plan. Do not move anything yet."'
echo '   - "Write a Facebook Marketplace listing for a wooden side table."'
echo '   - "Give me 3 TikTok video ideas for this week."'
echo '   - "Help me set up two-step login on my email, one step at a time."'
echo '   - "Help me connect my Google Calendar to ChatGPT and add it to my accounts list."'

echo ""
echo "What changed:"
printf '%s' "$SUMMARY" | while IFS= read -r line; do echo "  $line"; done
echo ""
echo "  All done! You can run this setup again any time; it only updates what changed."

# Offer to open the workspace folder and the ChatGPT app. Skipped with --no-pause.
if [ "$NO_PAUSE" -eq 0 ]; then
  choice="$(dialog "All done! Your AI helper is set up.

Next: open the ChatGPT app, choose Codex, and open your workspace folder as the project. Under the message box, choose 'Ask for approval'." "Close
Open ChatGPT
Open my workspace" "Open my workspace")"
  case "$choice" in
    "Open my workspace") open "$WORKSPACE" ;;
    "Open ChatGPT") open -a "ChatGPT" 2>/dev/null || open -a "Codex" 2>/dev/null || echo "I couldn't open ChatGPT for you. Open it from Applications, then choose Codex." ;;
  esac
  echo ""
  echo "  You can close this window now."
fi
exit 0
