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
#   - Your workspace folder ("My AI Workspace" in your home folder, or where
#     it is now if it was moved; see "Where your workspace is" below) with the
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
#   - The guard (PLAT-246) in ~/.codex/hooks, run from hooks.json before every
#     action: it stops a delete, a send or a client's file you didn't name. And
#     the boundary: two marked blocks in Codex's config.toml so Codex works only
#     in the workspace. A config.toml that already chooses its own sandbox or
#     permissions is left alone.
#   - Your 9 job skills in ~/.agents/skills, where Codex finds them. Skills
#     you made yourself (folders that start with "my-") are left alone.
#   - A starter project in My AI Workspace/Projects (added only when missing).
#
# Where your workspace is. The setup never moves, copies, renames or deletes a
# workspace. It works out where yours is, in this order:
#   1. The folder named with --workspace-folder. It must be a workspace: it
#      holds one of the kit's own files, or holds "My AI Workspace" (that one
#      is used), or is itself named "My AI Workspace", or is empty. Any other
#      folder, your whole home folder and "/" are refused before anything
#      changes. This is the one folder that may be outside your home folder.
#   2. The place an earlier run remembered, if that folder is still there and
#      still looks like a workspace. Every run writes it, as one line, to
#      "My workspace location.txt" in ~/.codex.
#   3. A new computer: the usual place, "My AI Workspace" in your home folder.
#   4. A computer that was set up before, with no remembered place: it looks
#      for a folder named "My AI Workspace" that holds one of the kit's own
#      files. First in your cloud-drive folders, then Documents and Desktop,
#      then the other folders in your home folder (not Library, not hidden
#      ones), at most 4 folders down and at most 4,000 folders in all. It
#      matches names only, never opens a file, stays inside your home folder
#      and follows no links.
#        - The usual place is there and nothing else was found: the usual place.
#        - Exactly one found and the usual place isn't there: it uses the one
#          found and says where.
#        - More than one (the usual place counts), none, or it stopped at
#          4,000 folders: it asks. With --no-pause it can't ask, so it changes
#          nothing, says why and ends with code 3.
#
# Double-click "Start Setup (Mac).command" in the kit folder to run it.
# Options: --type personal|business|both   (which folders to make)
#          --workspace-folder <folder>     (your workspace, if it was moved)
# For tests: --home <folder>  --workspace <name>  --no-pause, and the
# GEMSFORGE_LOOK_LIMIT variable (how many folders the look may see).
# Works with the bash that comes with macOS (3.2) and newer.

set -u

HOME_DIR="$HOME"
WORKSPACE_NAME="My AI Workspace"
NO_PAUSE=0
TYPE_CHOICE=""
FOLDER_CHOICE=""
# An option this setup doesn't know, or one that came without its value, stops
# the setup with a plain message (shown below, once fail is defined) before
# anything changes.
ARG_ERROR=""
while [ $# -gt 0 ]; do
  case "$1" in
    --no-pause) NO_PAUSE=1; shift; continue ;;
    --home|--workspace|--type|--workspace-folder) ;;
    *) ARG_ERROR="I don't know the option '$1'."; break ;;
  esac
  if [ $# -lt 2 ]; then ARG_ERROR="The option '$1' needs a value after it."; break; fi
  case "$1" in
    --home) HOME_DIR="$2" ;;
    --workspace) WORKSPACE_NAME="$2" ;;
    --workspace-folder) FOLDER_CHOICE="$2" ;;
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
# Where the workspace is, for the next run and for "Check my setup": one line
# in a file beside your rules.
LOCATION_NAME="My workspace location.txt"
# How many folders down the setup looks for a workspace that was moved, and
# how many folders it sees at most before it stops looking. Tests lower the
# second number with GEMSFORGE_LOOK_LIMIT; it is not an option for people.
LOOK_DEPTH=4
LOOK_LIMIT=4000
case "${GEMSFORGE_LOOK_LIMIT:-}" in ""|*[!0-9]*) ;; *) LOOK_LIMIT="$GEMSFORGE_LOOK_LIMIT" ;; esac
NL="
"

# Explains an error in plain words and keeps the window open, then stops.
# A second value is the code to end with (1 when left out).
fail() {
  echo ""
  echo "Something went wrong: $1"
  echo "Nothing was deleted. Take a screenshot of this window and send it to GemsForge."
  if [ "$NO_PAUSE" -eq 0 ]; then read -r -p "Press Enter to close " _; fi
  exit "${2:-1}"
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

# Writes text as a kit file, the same way as copy_kit_file (skip when the same,
# else back up the old copy). Used for the files the setup fills in itself.
copy_kit_text() {
  mkdir -p "$(dirname "$2")" || fail "Couldn't make the folder $(dirname "$2")."
  if [ -e "$2" ]; then
    if printf '%s' "$1" | cmp -s - "$2"; then note "Already up to date: $2"; return 0; fi
    cp "$2" "$2.backup-$STAMP" || fail "Couldn't keep a backup of $2."
    note "Updated (old copy kept as backup): $2"
  else
    note "Added: $2"
  fi
  printf '%s' "$1" > "$2" || fail "Couldn't write $2."
}

# A string as it goes inside JSON (and TOML) quotes.
json_text() { printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g'; }

# The boundary (PLAT-246) in Codex's settings file, config.toml. The kit's two
# marked blocks from boundary.toml are put back at the top and the end; every
# other line stays as it was. A file that already chooses its own sandbox or
# permissions is left alone. Sets BOUNDARY to "own" or "set".
set_boundary() {
  local config="$1" place top bottom rest new
  place="$(json_text "$2")"
  top="$(awk '/^---$/{exit} {print}' "$KIT_DIR/hooks/boundary.toml")"
  bottom="$(awk 'f{print} /^---$/{f=1}' "$KIT_DIR/hooks/boundary.toml")"
  bottom="${bottom//__WORKSPACE__/$place}"
  rest=""
  if [ -f "$config" ]; then
    rest="$(awk '
      /^# >>> GemsForge kit: boundary (choice|profile)/ { skip = 1; next }
      skip && /^# <<< GemsForge kit: boundary (choice|profile)/ { skip = 0; next }
      !skip { print }' "$config")"
  fi
  if printf '%s\n' "$rest" | grep -Eq '^[[:space:]]*(default_permissions|sandbox_mode)[[:space:]]*=|^[[:space:]]*\[(permissions\.gemsforge-workspace|sandbox_workspace_write)'; then
    BOUNDARY=own
    return 0
  fi
  # Leading and trailing blank lines go, as in the Windows setup.
  rest="$(printf '%s\n' "$rest" | awk 'NF{f=1} f' | awk '{a[NR]=$0} END{n=NR; while(n>0 && a[n]=="") n--; for(i=1;i<=n;i++) print a[i]}')"
  new="$top
"
  [ -n "$rest" ] && new="$new
$rest
"
  new="$new
$bottom
"
  copy_kit_text "$new" "$config"
  BOUNDARY=set
}

# True when a folder holds one of the kit's own files, which is how the setup
# tells a workspace from any other folder. Names only; no file is opened.
is_workspace() {
  [ -f "$1/$TYPE_FILE" ] || [ -f "$1/My filing system.md" ] || [ -f "$1/How my AI helper is set up.md" ]
}

# True when this computer was set up before: an earlier run left the location
# file or one of the kit's own skills. Your own Codex rules don't count.
kit_was_here() {
  local skill
  [ -f "$LOCATION_FILE" ] && return 0
  for skill in "$KIT_DIR/.agents/skills/"*/; do
    [ -f "$HOME_DIR/.agents/skills/$(basename "$skill")/SKILL.md" ] && return 0
  done
  return 1
}

# Looks for a workspace that was moved and lists each one found in FOUND, one
# per line. It looks in your cloud-drive folders first, then Documents and
# Desktop, then the other folders in your home folder (not Library, not hidden
# ones, not the usual place), at most LOOK_DEPTH folders down. It matches the
# folder name and the kit's own file names; it never opens a file, follows no
# links, skips hidden folders, apps and photo libraries, and doesn't look
# inside a workspace it found.
# It looks in at most LOOK_LIMIT folders (the folders at the deepest level are
# only seen by name, so they don't count); STOPPED is 1 when it stopped there,
# so the list may not be complete. Each folder's finds are sorted.
look_for_workspaces() {
  local root dir seen deep n left="$LOOK_LIMIT" done_roots="$NL"
  FOUND=""
  STOPPED=0
  for root in "$HOME_DIR/Library/CloudStorage"/* "$HOME_DIR/Library/Mobile Documents/com~apple~CloudDocs" \
              "$HOME_DIR"/OneDrive* "$HOME_DIR"/Dropbox* "$HOME_DIR/Google Drive"* "$HOME_DIR"/iCloudDrive* \
              "$HOME_DIR/Documents" "$HOME_DIR/Desktop" "$HOME_DIR"/*; do
    [ -d "$root" ] && [ ! -L "$root" ] || continue
    case "$root" in "$HOME_DIR/Library"|"$HOME_DIR/AppData"|"$USUAL") continue ;; esac
    case "$done_roots" in *"$NL$root$NL"*) continue ;; esac
    done_roots="$done_roots$root$NL"
    seen=0
    # "$deep" matches the folders at the deepest level, LOOK_DEPTH below this one.
    deep="$(printf '%s' "$root" | sed 's/[][*?\\]/\\&/g')"
    n=0
    while [ "$n" -lt "$LOOK_DEPTH" ]; do deep="$deep/*"; n=$((n + 1)); done
    while IFS= read -r dir; do
      [ -n "$dir" ] || continue
      seen=$((seen + 1))
      [ "${dir##*/}" = "$WORKSPACE_NAME" ] && is_workspace "$dir" || continue
      case "$NL$FOUND" in *"$NL$dir$NL"*) ;; *) FOUND="$FOUND$dir$NL" ;; esac
    done <<EOF
$(find "$root" -mindepth 1 -maxdepth "$LOOK_DEPTH" \( \( -name '.*' -o -name '*.app' -o -name '*.photoslibrary' \) -prune \) -o \( -type d -name "$WORKSPACE_NAME" -print -prune \) -o \( -type d ! -path "$deep" -print \) 2>/dev/null | head -n "$((left + 1))" | LC_ALL=C sort)
EOF
    # One more than it may look in was asked for: getting it means there was more.
    left=$((left - seen))
    if [ "$left" -lt 0 ]; then STOPPED=1; break; fi
  done
}

# The folder limit as people read it: 4000 is shown as 4,000.
limit_words() { printf '%s' "$LOOK_LIMIT" | sed 's/\([0-9]\)\([0-9][0-9][0-9]\)$/\1,\2/'; }

# Lets you pick a folder in a Finder window (Mac only). Prints the folder, or
# nothing when you cancel or there is no Finder.
pick_folder() {
  command -v osascript >/dev/null 2>&1 || return 0
  osascript -e 'POSIX path of (choose folder with prompt "Choose your workspace folder (My AI Workspace)")' 2>/dev/null || true
}

# The real place of a folder, with every link followed. Empty when it can't be opened.
real_place() { (cd "$1" 2>/dev/null && pwd -P) || true; }

# True when a folder is your whole home folder or the top of the disk, by its
# real place, so a link to either one counts too.
is_home_or_top() {
  local real
  real="$(real_place "$1")"
  [ "$real" = "$HOME_REAL" ] || [ "$real" = "/" ]
}

# True when a remembered place can still be used: it looks like a workspace
# (one of the kit's own files, or the workspace's name) and isn't your whole
# home folder. Anything else in the location file is ignored.
remembered_ok() {
  [ -d "$1" ] || return 1
  is_home_or_top "$1" && return 1
  is_workspace "$1" || [ "${1##*/}" = "$WORKSPACE_NAME" ]
}

# Checks a folder you named as your workspace and puts its full path in
# WORKSPACE. It must be there already (only the usual place may be new) and it
# must be a workspace: it holds one of the kit's own files, or it holds your
# workspace (then the workspace inside it is used), or it is named like your
# workspace, or it is empty. Any other folder is refused before anything
# changes, and so are your whole home folder and the top of the disk.
use_named_folder() {
  local named="$1" full
  local refused="That folder isn't a workspace. Choose the folder $WORKSPACE_NAME itself."
  if [ ! -d "$named" ]; then
    [ "$named" = "$USUAL" ] || fail "I couldn't find the folder you chose ($named). Check it and run the setup again."
    WORKSPACE="$USUAL"
    return 0
  fi
  full="$(cd "$named" && pwd)" || fail "I couldn't open the folder you chose ($named)."
  is_home_or_top "$full" && fail "$refused You chose: $full" 3
  if is_workspace "$full"; then
    :
  elif [ -d "$full/$WORKSPACE_NAME" ]; then
    is_home_or_top "$full/$WORKSPACE_NAME" && fail "$refused You chose: $full" 3
    full="$full/$WORKSPACE_NAME"
    echo "  The folder you chose holds your workspace, so I used the workspace inside it."
  elif [ "${full##*/}" = "$WORKSPACE_NAME" ] || { [ -r "$full" ] && [ -z "$(ls -A "$full" 2>/dev/null | head -n 1)" ]; }; then
    :
  else
    fail "$refused You chose: $full" 3
  fi
  WORKSPACE="$full"
}

[ -z "$ARG_ERROR" ] || fail "$ARG_ERROR"
[ -f "$KIT_DIR/AGENTS.md" ] || fail "The kit files are missing. Keep Setup-MyAI.sh next to the 'codex' folder it came with."
[ -n "$HOME_DIR" ] && [ -d "$HOME_DIR" ] || fail "Couldn't find your home folder ($HOME_DIR)."
case "$TYPE_CHOICE" in
  ""|personal|business|both) ;;
  *) fail "I don't know the workspace type '$TYPE_CHOICE'. Use personal, business or both." ;;
esac
HOME_REAL="$(real_place "$HOME_DIR")"
USUAL="$HOME_DIR/$WORKSPACE_NAME"
LOCATION_FILE="$HOME_DIR/.codex/$LOCATION_NAME"
WORKSPACE=""
# A folder named by hand is checked now, before anything is shown or changed.
[ -z "$FOLDER_CHOICE" ] || use_named_folder "$FOLDER_CHOICE"
# Then the place an earlier run remembered, if it can still be used.
SAVED=""
if [ -z "$WORKSPACE" ] && [ -f "$LOCATION_FILE" ]; then
  SAVED="$(head -n 1 "$LOCATION_FILE" 2>/dev/null | tr -d '\r')"
  case "$SAVED" in /*) remembered_ok "$SAVED" && WORKSPACE="$SAVED" ;; esac
fi
# The first promise. A workspace folder that was named, now or in an earlier
# run, can be outside your home folder; then the promise names it.
PROMISE="I only add folders and files in your own home folder."
if [ -n "$WORKSPACE" ] && [ -d "$WORKSPACE" ]; then
  case "$(real_place "$WORKSPACE")/" in
    "$HOME_REAL"/*) ;;
    *) PROMISE="I only add folders and files in your own home folder and in the workspace folder you chose: $WORKSPACE." ;;
  esac
fi

echo ""
echo "  =========================================================="
echo "     G E M S F O R G E      Your AI helper setup"
echo "     https://gemsforge.com   ·   Refined for real life."
echo "  =========================================================="
echo ""
echo "  Hi! I will set up your AI helper in 6 short steps."
echo ""
echo "  My promises:"
echo "    * $PROMISE"
echo "    * I never delete anything."
echo "    * I never ask for a password."
echo "    * I never send anything over the internet."
echo ""

if [ "$NO_PAUSE" -eq 0 ]; then
  choice="$(dialog "Hi! I will set up your AI helper in 6 short steps. It takes about a minute.

My promises: $PROMISE I never delete anything, never ask for a password and never send anything over the internet." "Not now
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
# Where the workspace is (the order is in the notes at the top of this file).
# A named or remembered place is already known. Nothing has been changed yet,
# so stopping here leaves everything as it was.
if [ -z "$WORKSPACE" ] && ! kit_was_here; then WORKSPACE="$USUAL"; fi
if [ -z "$WORKSPACE" ]; then
  # Set up before, and no place remembered: look once, also when the usual
  # place is there, because an older setup may have made a second, empty
  # workspace there after the real one was moved.
  look_for_workspaces
  COUNT="$(printf '%s' "$FOUND" | grep -c . || true)"
  LIST=""
  if [ -d "$USUAL" ] && [ "$COUNT" -eq 0 ]; then
    WORKSPACE="$USUAL"
    [ "$STOPPED" -eq 0 ] || echo "  I stopped looking after $(limit_words) folders and found no other workspace, so I used the usual place."
  elif [ -d "$USUAL" ]; then
    LIST="$USUAL$NL$FOUND"
  elif [ "$COUNT" -eq 1 ] && [ "$STOPPED" -eq 0 ]; then
    WORKSPACE="${FOUND%"$NL"}"
    echo "  I found your workspace here: $WORKSPACE"
  elif [ "$COUNT" -ge 1 ]; then
    LIST="$FOUND"
  fi
  if [ -n "$LIST" ]; then
    if [ "$(printf '%s' "$LIST" | grep -c .)" -gt 1 ]; then
      echo "  I found more than one workspace:"
      WHY="I found more than one workspace and I can't ask which one to use, so I changed nothing. Run the setup yourself and pick one, or ask GemsForge."
    else
      echo "  I found one workspace, but I stopped looking after $(limit_words) folders, so there may be another:"
      WHY="I stopped looking after $(limit_words) folders, so I can't be sure I found the right workspace, and I can't ask, so I changed nothing. Run the setup yourself and pick one, or ask GemsForge."
    fi
    NUMBER=0
    while IFS= read -r dir; do
      [ -n "$dir" ] || continue
      NUMBER=$((NUMBER + 1))
      echo "    $NUMBER  Workspace found: $dir"
    done <<EOF
$LIST
EOF
    [ "$NUMBER" -eq 1 ] || [ "$STOPPED" -eq 0 ] || echo "  I stopped looking after $(limit_words) folders, so there may be more."
    [ "$NO_PAUSE" -eq 0 ] || fail "$WHY" 3
    read -r -p "Type the number of the one to use, or c to choose a folder yourself, then press Enter (Enter alone stops the setup): " answer
    case "$answer" in
      c|C) answer="$(pick_folder)"; [ -z "$answer" ] || use_named_folder "$answer" ;;
      *[!0-9]*|"") ;;
      *) WORKSPACE="$(printf '%s' "$LIST" | sed -n "${answer}p" 2>/dev/null)" ;;
    esac
  elif [ -z "$WORKSPACE" ]; then
    if [ "$STOPPED" -eq 0 ]; then
      echo "  This computer was set up before, but I couldn't find your workspace folder, '$WORKSPACE_NAME'."
      echo "  I looked in the usual place, your cloud-drive folders, Documents, Desktop and the other folders in your home folder, $LOOK_DEPTH folders down."
      WHY="This computer was set up before, but I couldn't find your workspace folder and I can't ask what to do, so I changed nothing. If you moved it, run the setup yourself and choose the folder, or ask GemsForge."
    else
      echo "  This computer was set up before, but I stopped looking for your workspace folder, '$WORKSPACE_NAME', after $(limit_words) folders without finding it."
      WHY="This computer was set up before, but I stopped looking for your workspace folder after $(limit_words) folders without finding it, and I can't ask what to do, so I changed nothing. If you moved it, run the setup yourself and choose the folder, or ask GemsForge."
    fi
    [ "$NO_PAUSE" -eq 0 ] || fail "$WHY" 3
    read -r -p "Type c to choose your workspace folder yourself, or y to make a new, empty workspace in $USUAL, then press Enter (Enter alone stops the setup): " answer
    case "$answer" in
      c|C) answer="$(pick_folder)"; [ -z "$answer" ] || use_named_folder "$answer" ;;
      y|Y|yes|Yes|YES) WORKSPACE="$USUAL" ;;
    esac
  fi
  if [ -z "$WORKSPACE" ]; then echo "  Setup stopped. Nothing changed."; exit 0; fi
fi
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
# Remember the place for the next run and for "Check my setup". One line, so
# anyone can read it. Written only when it changed.
if [ "$(head -n 1 "$LOCATION_FILE" 2>/dev/null)" != "$WORKSPACE" ]; then
  if mkdir -p "$HOME_DIR/.codex" 2>/dev/null && { printf '%s\n' "$WORKSPACE" > "$LOCATION_FILE"; } 2>/dev/null; then
    note "Remembered where your workspace is: $LOCATION_FILE"
  else
    echo "  I couldn't save where your workspace is in '$LOCATION_NAME'. Your folders are fine; the next setup will look for it again."
  fi
fi
show_done "Your workspace is at: $WORKSPACE"
echo "  Workspace type: $WORKSPACE_TYPE. I only add folders; I never remove one."
if [ "$WORKSPACE" = "$USUAL" ]; then
  echo "  This is the one folder Codex works in. Find it in Finder under your name."
else
  echo "  This is the one folder Codex works in. It isn't in the usual place, so I updated it where it is and made no new one."
fi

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
# The guard hook (PLAT-246): the kit's own files, so a newer kit replaces
# them and keeps the old copies as backups. Codex runs it before every action
# and stops a delete, a send or an unnamed client's file.
HOOK_DIR="$HOME_DIR/.codex/hooks"
for name in client-guard.js client-guard-rules.json; do copy_kit_file "$KIT_DIR/hooks/$name" "$HOOK_DIR/$name"; done
QUOTED_DIR="$(printf '%s' "$HOOK_DIR" | sed "s/'/'\\\\''/g")"
RUNNER="$(json_text "/usr/bin/osascript -l JavaScript '$QUOTED_DIR/client-guard.js'")"
HOOKS_JSON="$(cat "$KIT_DIR/hooks/hooks.template.json")"
HOOKS_JSON="${HOOKS_JSON//__PRE__/$RUNNER pre}"
HOOKS_JSON="${HOOKS_JSON//__PROMPT__/$RUNNER prompt}"
copy_kit_text "$HOOKS_JSON
" "$HOME_DIR/.codex/hooks.json"
# The boundary (PLAT-246): Codex works only in the workspace, whichever folder
# is open. Kept in two marked blocks of Codex's settings file; the rest of the
# file is left as it is. A file that already picks its own is left alone.
set_boundary "$HOME_DIR/.codex/config.toml" "$WORKSPACE"
show_done "Codex has your rules, its guard and its boundary."
echo "  In every chat it will use plain words, ask before it changes or sends anything,"
echo "  and keep your private things private. The guard stops a delete, a send or a"
echo "  client's file you didn't name, even if Codex forgets a rule."
if [ "$BOUNDARY" = own ]; then
  echo "  Your Codex settings already choose how far Codex can reach, so I left them as they are. Ask GemsForge if you want the kit's boundary."
  note "Boundary not added: your Codex settings (config.toml) already choose their own."
else
  echo "  Codex now works only inside $WORKSPACE, even if you open the folder above it."
fi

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
echo "   The first time, Codex asks you to review the GemsForge guard: choose 'Review hooks' (or Settings, then Hooks) and trust it."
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
