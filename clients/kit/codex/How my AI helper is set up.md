# How my AI helper is set up

**What this is:** the facts about my setup, for me and for Codex. When I ask where something is, how to check my setup or how to run it again, Codex reads this file and answers from it. It comes from my GemsForge kit; a newer kit replaces it and keeps the old copy as a backup.

## What the kit set up

| What | On Windows | On a Mac |
|---|---|---|
| **My workspace** (the one folder Codex works in) | `%USERPROFILE%\My AI Workspace` | `~/My AI Workspace` |
| **My rules** | `%USERPROFILE%\.codex\AGENTS.md` | `~/.codex/AGENTS.md` |
| **My 8 job skills** | `%USERPROFILE%\.agents\skills` | `~/.agents/skills` |
| **The kit's own copy**, with the picture guide `Start-Here.html` | `%LOCALAPPDATA%\GemsForge\My AI Kit` | `~/Library/Application Support/GemsForge/My AI Kit` |
| **The setup log** | `setup-log.txt` in the kit's own copy | `~/Library/Logs/GemsForge-My-AI-Kit.log` |

- **Inside my workspace:** the folders Taxes, Home, Real estate, Shop, Content, Personal, Projects and To sort; a copy of my rules (`AGENTS.md`); this file; my accounts list (`Personal/My accounts.csv`); and my shop catalog (`Shop/Catalog.csv`).
- **My kit version:** the number in the first lines of my rules.
- **`%USERPROFILE%` and `~`:** both mean my own user folder, the one with my name on it.

## What the setup never touches

- **My sign-in, chats and connected apps:** these live in my ChatGPT account, not in the kit. The setup never asks for a password.
- **My own files:** the starter project, accounts list and shop catalog are added only when missing, so my notes and lists are never replaced.
- **Old copies:** when a newer kit replaces my rules, a skill or this file, the old one stays next to it with `.backup-` and the date in its name. The setup never deletes anything.

## Each time I open Codex

- **Open the app:** open the ChatGPT app and choose Codex.
- **Open my workspace:** choose the folder My AI Workspace as the project.
- **Ask first:** under the message box, choose **Ask for approval**, so Codex checks with me before it changes anything.

## Check my setup

**When I ask "Check my setup":** Codex only looks. It changes nothing, shows nothing from my private folders, and tells me what it found for each line.

- **Rules:** my rules file is in both places in the table above, and both show the same kit version.
- **Skills:** the skills folder holds these folders, each with a `SKILL.md`: `connect-accounts`, `facebook-merchant`, `home-owner`, `organize-workspace`, `real-estate`, `secure-digital-life`, `tax-paperwork`, `tiktok-content`.
- **Workspace:** the folders and the two lists named above are there.
- **Asking first:** Codex reminds me to look under the message box for **Ask for approval**. It can't check that for me.
- **Can't look:** if Codex can't open a folder outside my workspace, it says so and tells me where to look in File Explorer or Finder.

**Example:** "Rules: found in both places, kit version matches. Skills: all there. Workspace: Shop/Catalog.csv is missing. Run the setup again to add it."

## Run the setup again

- **It's safe:** running it again only updates what changed, keeps backups and never deletes.
- **On Windows:** I double-click the installer GemsForge sent me, `GemsForge-My-AI-Kit-Setup.exe`, and click through.
- **On a Mac:** I double-click `GemsForge-My-AI-Kit.pkg` and keep **Install for me only**.
- **I do it myself:** Codex never runs the installer or changes a setting for me. It tells me the steps and waits.

## If something goes wrong

- **Codex ignores my rules:** I ask "What are my rules?" If it can't say, I check that my workspace is the open project, then run the setup again.
- **A skill is missing:** I ask "What skills do you have?" If one from the list above is missing, I run the setup again.
- **Windows says "Windows protected your PC":** I click **More info**, then **Run anyway**. The installer isn't signed yet.
- **The Mac says it can't check the installer:** I click **Done**, open **System Settings**, then **Privacy & Security**, scroll down and click **Open Anyway**.
- **"The ChatGPT app wasn't found":** I install the ChatGPT app, open Codex once, then run the setup again.
- **Still stuck:** I send GemsForge a screenshot of the message, my kit version and whether I'm on Windows or a Mac. Never a password or a code.

## Remove the kit

- **On Windows:** **Settings**, then **Apps**, then **GemsForge My AI Kit**, then **Uninstall**. This removes only the kit's own copy. My workspace, rules and skills stay.
- **On a Mac:** I ask GemsForge first.
