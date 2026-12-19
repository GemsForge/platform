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
#   - Your workspace folder ("My AI Workspace" in your home folder) with the
#     folders for your workspace type:
#       personal  Taxes, Home, Real estate, Shop, Content, Personal
#       business  Ownership and compliance, Brand kit, Templates, Business
#                 knowledge, Clients, Products and services, Marketing, Tools
#       both      all of them
#     Every type also gets Projects and To sort. The type is remembered in
#     "My workspace type.txt" in the workspace; a later run without a choice
#     keeps it. A new computer without a choice gets "personal".
#   - "My filing system" in the workspace: what goes in which folder.
#   - Your rules (AGENTS.md) in the workspace and in Codex's home folder
#     (~/.codex), so Codex follows them in every chat.
#   - "How my AI helper is set up" in the workspace: where everything lives
#     and how to check or re-run the setup. Codex answers from it.
#   - Your 9 job skills in ~/.agents/skills, where Codex finds them. Skills
#     you made yourself (folders that start with "my-") are left alone.
#   - A starter project in My AI Workspace/Projects (added only when missing).
#
# Double-click "Start Setup (Mac).command" in the kit folder to run it.
# Options: --type personal|business|both   (which folders to make)
# For tests: --home <folder>  --workspace <name>  --no-pause
# Works with the bash that comes with macOS (3.2) and newer.

set -u

HOME_DIR="$HOME"
WORKSPACE_NAME="My AI Workspace"
NO_PAUSE=0
TYPE_CHOICE=""
# An option this setup doesn't know, or one that came without its value, stops
# the setup with a plain message (shown below, once fail is defined) before
# anything changes.
ARG_ERROR=""
while [ $# -gt 0 ]; do
  case "$1" in
    --no-pause) NO_PAUSE=1; shift; continue ;;
    --home|--workspace|--type) ;;
    *) ARG_ERROR="I don't know the option '$1'."; break ;;
  esac
  if [ $# -lt 2 ]; then ARG_ERROR="The option '$1' needs a value after it."; break; fi
  case "$1" in
    --home) HOME_DIR="$2" ;;
    --workspace) WORKSPACE_NAME="$2" ;;
    --type) TYPE_CHOICE="$(printf '%s' "$2" | tr '[:upper:]' '[:lower:]')" ;;
  esac
  shift 2
done

KIT_ROOT="$(cd "$(dirname "$0")" && pwd)"
KIT_DIR="$KIT_ROOT/codex"
LOGO="$KIT_ROOT/setup/gemsforge-logo.png"
STAMP="$(date +%Y%m%d-%H%M%S)"
DOWNLOAD_URL="https://learn.chatgpt.com/docs/app"
SUMMARY=""
# The top-level folders of each workspace type, separated by "|". Every type
# also gets the shared ones. "My filing system.md" describes each folder; a
# test keeps that file, this list and Setup-MyAI.ps1 the same.
PERSONAL_FOLDERS="Taxes|Home|Real estate|Shop|Content|Personal"
BUSINESS_FOLDERS="Ownership and compliance|Brand kit|Templates|Business knowledge|Clients|Products and services|Marketing|Tools"
SHARED_FOLDERS="Projects|To sort|To sort/To delete"
TYPE_FILE="My workspace type.txt"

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

[ -z "$ARG_ERROR" ] || fail "$ARG_ERROR"
[ -f "$KIT_DIR/AGENTS.md" ] || fail "The kit files are missing. Keep Setup-MyAI.sh next to the 'codex' folder it came with."
[ -n "$HOME_DIR" ] && [ -d "$HOME_DIR" ] || fail "Couldn't find your home folder ($HOME_DIR)."
case "$TYPE_CHOICE" in
  ""|personal|business|both) ;;
  *) fail "I don't know the workspace type '$TYPE_CHOICE'. Use personal, business or both." ;;
esac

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
# The workspace type: what was asked for now, else what an earlier run
# remembered, else personal. Only one of the three words counts as remembered.
# Only the letters of the first line count, so a file saved by a text editor
# with extra marks or spaces is still understood. A file that can't be read or
# understood is said in one plain line; the setup carries on.
REMEMBERED=""
TYPE_NOTE=""
if [ -e "$WORKSPACE/$TYPE_FILE" ]; then
  REMEMBERED="$(head -n 1 "$WORKSPACE/$TYPE_FILE" 2>/dev/null | LC_ALL=C tr -cd 'A-Za-z' | tr '[:upper:]' '[:lower:]')"
  case "$REMEMBERED" in personal|business|both) ;; *) REMEMBERED=""; TYPE_NOTE="I couldn't understand '$TYPE_FILE'" ;; esac
fi
WORKSPACE_TYPE="${TYPE_CHOICE:-${REMEMBERED:-personal}}"
[ -z "$TYPE_NOTE" ] || echo "  $TYPE_NOTE, so I used: $WORKSPACE_TYPE."
if [ -z "$TYPE_CHOICE" ] && [ "$NO_PAUSE" -eq 0 ]; then
  case "$WORKSPACE_TYPE" in business) current="Business" ;; both) current="Both" ;; *) current="Personal" ;; esac
  choice="$(dialog "What is this workspace for?

Personal: my own taxes, home, real estate, shop, content and personal files.
Business: my business files and my clients' files.
Both: all of them.

You can change this later by running the setup again. Folders are only ever added, never removed." "Personal
Business
Both" "$current")"
  case "$choice" in Personal) WORKSPACE_TYPE="personal" ;; Business) WORKSPACE_TYPE="business" ;; Both) WORKSPACE_TYPE="both" ;; esac
fi
case "$WORKSPACE_TYPE" in
  personal) FOLDERS="$PERSONAL_FOLDERS|$SHARED_FOLDERS" ;;
  business) FOLDERS="$BUSINESS_FOLDERS|$SHARED_FOLDERS" ;;
  *) FOLDERS="$PERSONAL_FOLDERS|$BUSINESS_FOLDERS|$SHARED_FOLDERS" ;;
esac
OLD_IFS="$IFS"; IFS="|"
for name in $FOLDERS; do
  if [ ! -d "$WORKSPACE/$name" ]; then
    mkdir -p "$WORKSPACE/$name" || fail "Couldn't make the folder $WORKSPACE/$name."
    note "Made folder: $WORKSPACE/$name"
  fi
done
IFS="$OLD_IFS"
# Remember the type for the next run and for "Check my setup". One word, so
# anyone can read it. Written only when it changed.
if [ "$REMEMBERED" != "$WORKSPACE_TYPE" ]; then
  if { printf '%s\n' "$WORKSPACE_TYPE" > "$WORKSPACE/$TYPE_FILE"; } 2>/dev/null; then
    note "Remembered your workspace type ($WORKSPACE_TYPE): $WORKSPACE/$TYPE_FILE"
  else
    echo "  I couldn't save your workspace type in '$TYPE_FILE'. Your folders are fine; the next setup will ask again or use personal."
  fi
fi
show_done "Your workspace is at: $WORKSPACE"
echo "  Workspace type: $WORKSPACE_TYPE. I only add folders; I never remove one."
echo "  This is the one folder Codex works in. Find it in Finder under your name."

# Step 3: rules.
show_step 3 "Give Codex your rules"
copy_kit_file "$KIT_DIR/AGENTS.md" "$WORKSPACE/AGENTS.md"
copy_kit_file "$KIT_DIR/AGENTS.md" "$HOME_DIR/.codex/AGENTS.md"
# The setup facts Codex answers from. Kit-owned, like the rules: a newer kit
# replaces it and keeps the old copy as a backup.
SETUP_GUIDE="How my AI helper is set up.md"
copy_kit_file "$KIT_DIR/$SETUP_GUIDE" "$WORKSPACE/$SETUP_GUIDE"
# The filing map Codex reads before it files anything. Kit-owned too.
FILING_MAP="My filing system.md"
copy_kit_file "$KIT_DIR/$FILING_MAP" "$WORKSPACE/$FILING_MAP"
show_done "Codex has your rules."
echo "  In every chat it will use plain words, ask before it changes or sends anything,"
echo "  and keep your private things private."

# Step 4: skills. Only the kit's own skill folders are copied, file by file.
# A skill you made yourself lives in the same place in a folder that starts with
# "my-"; no kit skill uses that start, so yours is never replaced or removed.
show_step 4 "Give Codex your 9 job skills"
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
show_done "Codex has your 9 job skills."

# Step 5: a starter project (added only when missing; never replaces your notes).
# A starter file is added only when its top folder belongs to your workspace
# type. The note in Clients is the kit's own (it holds the rules for client
# files), so a newer kit replaces it and keeps the old copy as a backup. It is
# kept current whenever a Clients folder exists, whatever the type is now.
show_step 5 "Set up your first project"
if [ -d "$KIT_DIR/workspace" ]; then
  while IFS= read -r file; do
    [ -n "$file" ] || continue
    relative="${file#"$KIT_DIR/workspace/"}"
    if [ "$relative" = "Clients/Read me first.md" ]; then
      [ -d "$WORKSPACE/Clients" ] && copy_kit_file "$file" "$WORKSPACE/$relative"
      continue
    fi
    case "|$FOLDERS|" in *"|${relative%%/*}|"*) ;; *) continue ;; esac
    add_kit_file "$file" "$WORKSPACE/$relative"
  done <<EOF
$(find "$KIT_DIR/workspace" -type f)
EOF
fi
show_done "Your first project is ready in: $WORKSPACE/Projects"
echo "  It has a project note for Codex to read, and a short guide called 'How projects work'."
case "$WORKSPACE_TYPE" in
  business) ;;
  *) echo "  You also get an empty accounts list in Personal and a shop catalog in Shop. Codex keeps them up to date." ;;
esac
if [ -d "$WORKSPACE/Clients" ]; then
  echo "  Your Clients folder has a note called 'Read me first'. Read it before you put a client's file there."
fi

# Step 6: first steps.
show_step 6 "Try it"
echo "1. Open the ChatGPT app and choose Codex."
echo "2. Open your workspace folder itself as the project, not the folder above it: $WORKSPACE"
echo "3. Under the message box, choose 'Ask for approval' so Codex checks with you before it changes anything."
echo "4. Send your first message: \"Check my setup\". Codex only looks and tells you what it found."
echo "5. Then try one of these:"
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

Next: open the ChatGPT app, choose Codex, and open your workspace folder itself as the project. Under the message box, choose 'Ask for approval'. Then send your first message: 'Check my setup'." "Close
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
