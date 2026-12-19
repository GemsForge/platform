# How my AI helper is set up

**What this is:** the facts about my setup. When I ask where my rules, skills, workspace or kit are, how to check my setup or how to run it again, Codex reads this file and answers from it. It comes from my GemsForge kit; a newer kit replaces it and keeps the old copy as a backup.

**Leave it here:** this file and my rules (`AGENTS.md`) stay in the top of my workspace. Don't move or rename them when organizing.

## What the kit set up

| What | On Windows | On a Mac |
|---|---|---|
| **My workspace** (the one folder Codex works in) | `%USERPROFILE%\My AI Workspace` | `~/My AI Workspace` |
| **My rules** | `%USERPROFILE%\.codex\AGENTS.md` | `~/.codex/AGENTS.md` |
| **My 8 job skills** | `%USERPROFILE%\.agents\skills` | `~/.agents/skills` |
| **The kit's own copy**, with the picture guide `Start-Here.html` (installer only) | `%LOCALAPPDATA%\GemsForge\My AI Kit` | `~/Library/Application Support/GemsForge/My AI Kit` |
| **The setup log** (installer only) | `setup-log.txt` in the kit's own copy | `~/Library/Logs/GemsForge-My-AI-Kit.log` |

- **Inside my workspace:** the folders Taxes, Home, Real estate, Shop, Content, Personal, Projects and To sort; a copy of my rules (`AGENTS.md`); this file; my accounts list (`Personal/My accounts.csv`); and my shop catalog (`Shop/Catalog.csv`).
- **My kit version:** the number in the first lines of my rules.
- **`%USERPROFILE%` and `~`:** both mean my own user folder, the one with my name on it. `%LOCALAPPDATA%` is a hidden folder inside it that Windows keeps for apps.
- **Getting to a hidden folder:** on Windows I paste the place into the address bar at the top of File Explorer and press Enter. On a Mac, in Finder, I choose **Go**, then **Go to Folder**, and paste it.
- **Start menu (Windows installer):** the GemsForge group has "My AI helper guide" and "My AI Workspace".
- **Zip, not the installer:** if I used the zip, the kit is wherever I unzipped it, and there is no kit copy or log in the places above.

## What the setup never touches

- **My sign-in, chats and connected apps:** these live in my ChatGPT account, not in the kit. The setup itself never asks for a password.
- **My own files:** the starter project, accounts list and shop catalog are added only when missing, so my notes and lists are never replaced.
- **Old copies:** when a newer kit replaces my rules, a skill or this file, the old one stays next to it with `.backup-` and the date in its name. The setup never deletes anything.

## Each time I open Codex

- **Open the app:** open the ChatGPT app and choose Codex.
- **Open my workspace:** choose the folder My AI Workspace as the project.
- **Ask first:** under the message box, choose **Ask for approval**, so Codex checks with me before it changes anything.

## Check my setup

**When I ask "Check my setup":** Codex only looks. It changes nothing. It doesn't open or list the files inside Taxes, Home, Real estate or Personal; it only checks that the folders and the two lists exist.

- **Report:** Codex tells me what it found for each line below.
- **Rules:** my rules file is in my workspace (`AGENTS.md`) and in the rules place in the table above, and both show the same kit version.
- **Skills:** the skills folder holds these folders, each with a `SKILL.md`: `connect-accounts`, `facebook-merchant`, `home-owner`, `organize-workspace`, `real-estate`, `secure-digital-life`, `tax-paperwork`, `tiktok-content`.
- **Workspace:** the folders and the two lists named above are there.
- **Asking first:** Codex reminds me to look under the message box for **Ask for approval**. It can't check that for me.
- **Permission to look:** the rules and skills folders are outside my workspace, so Codex may ask my permission to look in them. Saying yes to looking is safe; it still changes nothing.
- **Can't look:** if Codex can't open one of those folders, it says so and tells me how to get there myself.

**Example:** "Rules: found in both places, kit version matches. Skills: all there. Workspace: Shop/Catalog.csv is missing. Run the setup again to add it."

## Run the setup again

- **It's safe:** running it again only updates what changed, keeps backups and never deletes.
- **On Windows:** I double-click the installer GemsForge sent me, `GemsForge-My-AI-Kit-Setup.exe`, and click through.
- **On a Mac:** I double-click `GemsForge-My-AI-Kit.pkg` and keep **Install for me only**.
- **From the zip:** I double-click `Start Setup (Windows)` or `Start Setup (Mac)` in the kit folder again.
- **I do it myself:** Codex never runs the installer or changes a setting for me. It tells me the steps and waits.

## If something goes wrong

- **Codex ignores my rules:** I ask "What are my rules?" If it can't say, I check that my workspace is the open project, then run the setup again.
- **A skill is missing:** I ask "What skills do you have?" If one from the list above is missing, I run the setup again.
- **"Windows protected your PC":** I click **More info**, then **Run anyway**. The installer isn't signed yet.
- **The Mac can't check it:** I click **Done**, open **System Settings**, then **Privacy & Security**, scroll down and click **Open Anyway**. The Mac asks for my Mac password in its own box; I type it there, never in Codex. Then I double-click the installer again.
- **No Codex in the app:** I install the ChatGPT app, sign in, open Codex once, then run the setup again.
- **Still stuck:** I send GemsForge a screenshot of the message, my kit version, whether I'm on Windows or a Mac, what "Check my setup" said, and the setup log if there is one. Never a password or a code.

## Remove the kit

- **On Windows:** **Settings**, then **Apps**, then **Installed apps**, then **GemsForge My AI Kit**, then **Uninstall**. This removes only the kit's own copy and its Start menu group. My workspace, rules and skills stay.
- **On a Mac:** I ask GemsForge first.
