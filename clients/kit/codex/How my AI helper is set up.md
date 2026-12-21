# How my AI helper is set up

**What this is:** the facts about my setup. When I ask where my rules, skills, workspace or kit are, how to check my setup or how to run it again, Codex reads this file and answers from it. It comes from my GemsForge kit; a newer kit replaces it and keeps the old copy as a backup.

**Leave it here:** this file, my rules (`AGENTS.md`), my filing map (`My filing system.md`), `My workspace type.txt` and my skills list (`My skills.md`, once I have one) stay in the top of my workspace. Don't move or rename them when organizing. The setup knows my workspace by these files.

## What the kit set up

| What | On Windows | On a Mac |
|---|---|---|
| **My workspace** (the one folder Codex works in), in the usual place | `%USERPROFILE%\My AI Workspace` | `~/My AI Workspace` |
| **Where my workspace really is**, one line the setup writes on every run | `%USERPROFILE%\.codex\My workspace location.txt` | `~/.codex/My workspace location.txt` |
| **My rules** | `%USERPROFILE%\.codex\AGENTS.md` | `~/.codex/AGENTS.md` |
| **The guard**, which stops a delete, a send or a client's file I didn't name | `%USERPROFILE%\.codex\hooks`, run from `%USERPROFILE%\.codex\hooks.json` | `~/.codex/hooks`, run from `~/.codex/hooks.json` |
| **The boundary**, so Codex works only in my workspace, in Codex's settings file | `%USERPROFILE%\.codex\config.toml` | `~/.codex/config.toml` |
| **My 9 job skills**, and any skills I made myself | `%USERPROFILE%\.agents\skills` | `~/.agents/skills` |
| **The kit's own copy**, with the picture guide `Start-Here.html` (installer only) | `%LOCALAPPDATA%\GemsForge\My AI Kit` | `~/Library/Application Support/GemsForge/My AI Kit` |
| **The setup log** (installer only) | `setup-log.txt` in the kit's own copy | `~/Library/Logs/GemsForge-My-AI-Kit.log` |

- **Inside my workspace:** the folders for my workspace type (next section); a copy of my rules (`AGENTS.md`); this file; my filing map (`My filing system.md`); and `My workspace type.txt`.
- **If my workspace was moved:** the usual place in the table is where the setup makes a new workspace. Mine may be somewhere else, for example in my company's cloud drive. Its real place is the line in `My workspace location.txt`, beside my rules. When I ask where my workspace is, Codex reads that file and tells me that place.
- **My kit version:** the number in the first lines of my rules.
- **`%USERPROFILE%` and `~`:** both mean my own user folder, the one with my name on it. `%LOCALAPPDATA%` is a hidden folder inside it that Windows keeps for apps.
- **Getting to a hidden folder:** on Windows I paste the place into the address bar at the top of File Explorer and press Enter. On a Mac, in Finder, I choose **Go**, then **Go to Folder**, and paste it.
- **Start menu (Windows installer):** the GemsForge group has "My AI helper guide" and "My AI Workspace". The second opens my workspace where it is now.
- **The picture guide:** `Start-Here.html` walks me through ten setup steps and shows which ones I have done. After them it tracks my brand fields, the skills I have tried and three safety checks. Those marks are kept in my web browser, not in my workspace.
- **Zip, not the installer:** if I used the zip, the kit is wherever I unzipped it, and there is no kit copy or log in the places above.

## Skills I made myself

**Mine, not the kit's:** with the `make-a-skill` skill, Codex can turn a job I keep repeating into a skill of my own. It shows me the draft and saves it only after my yes.

- **Where they live:** in the same skills folder as the kit's skills, each in a folder whose name starts with `my-`.
- **Safe from the setup:** no kit skill has a name that starts with `my-`, so the setup, a second run and a newer kit never replace, move or remove a skill I made.
- **My list:** `My skills.md` in the top of my workspace names each skill I made, its kind (Business or General), what it does and the date. Codex makes the file with my first skill; the setup never touches it.
- **Changing or retiring one:** I ask Codex. It shows me the change first. A retired skill's folder goes to `To sort/To delete`, which only I empty.
- **Never in a skill:** a password, a PIN, a code, a Social Security number, an account or card number, or a client's name or details. A skill of mine can't loosen my rules.
- **My brand file:** `Brand kit/My brand.md` says how my business looks and sounds. Codex reads it before it writes anything a client or the public will read, and a skill that speaks for my business reads it first. If a piece is missing, Codex asks me and never invents one; `My filing system.md` lists the fields.

**Example:** I ask "Show me the skills I have made." Codex reads `My skills.md` and answers: "One: `my-weekly-shop-report`, made 2026-12-18. It lists what sold in my shop this week."

## My workspace type

**One choice, three answers:** the setup asks what my workspace is for and makes only those folders. It keeps my answer as one word in `My workspace type.txt` in the top of my workspace.

| Type | Folders the setup makes | Lists and notes it adds |
|---|---|---|
| **personal** | Taxes, Home, Real estate, Shop, Content, Personal | My accounts list (`Personal/My accounts.csv`) and my shop catalog (`Shop/Catalog.csv`) |
| **business** | Ownership and compliance, Brand kit, Templates, Business knowledge, Clients, Products and services, Marketing, Tools | `Clients/Read me first.md` |
| **both** | All of the folders above | All of the above |

- **Every type:** also gets Projects, with my first project, and To sort, with To delete inside.
- **No answer:** a setup that can't ask keeps the type it remembered. On a new computer that is personal.
- **What goes where:** `My filing system.md` says what belongs in each folder. Codex reads it before it files anything.
- **Changing it:** I run the setup again and pick another type. It only adds the folders I'm missing. It never removes, moves or renames a folder, so folders from my old type stay until I remove them myself.

**Example:** my file says personal. I run the setup again and pick both. The setup adds the eight business folders and the Clients note, changes the word to both, and leaves everything else as it was.

## Before a client's file goes in

- **Turn off one ChatGPT setting:** I turn off **Improve the model for everyone**, so my chats and Codex work aren't used to train the model. In ChatGPT on the web: my profile menu, then **Settings**, then **Data controls**.
- **I do it myself:** Codex can't see or change this setting. It reminds me, and the note `Clients/Read me first.md` has the steps.
- **What opening means:** when I ask Codex to open a client's file, its contents go to ChatGPT (OpenAI) so it can read them. The setting above stops them being used for training; it doesn't keep them on my computer.
- **Clients only:** my clients' files go in Clients and nowhere else.
- **Ask before opening:** Codex opens a file in `Clients` only when I name that client or that file in my request.
- **It stays in the folder:** nothing from a client's file goes into another folder, a summary, a note or a project unless I ask.
- **Never sent, never deleted:** Codex never emails, uploads, shares or deletes a client's file. I do that myself.
- **Rules and a guard:** these are written rules that Codex follows, and a guard on this computer stops Codex when it tries to break them. It doesn't lock the folder: I can still open, copy and delete my own files.

## The guard and the boundary

**Why they're there:** my rules ask Codex to behave. The guard and the boundary make my computer hold Codex to the most important ones, even if it forgets a rule.

- **The guard:** before Codex does anything, the guard checks it. It stops a delete, an email, an upload, a share, a publish or a payment, a client's file I didn't name in my message, and a copy of a client's file out of that client's folder. It says in plain words what it stopped and why, and nothing changes.
- **Naming a client:** when my message names a client's folder or file in Clients, Codex may open that one in this chat. The guard keeps only those names, in a small file per chat in the hooks folder; never what a file or my message says.
- **The boundary:** Codex works only inside my workspace folder, even if I open the folder above it. Its commands can't reach the internet. ChatGPT's own web search and my connected apps still work.
- **Approve it once:** the first time, Codex asks me to review the guard. In the ChatGPT app I choose **Review hooks** under the message box, or **Settings**, then **Hooks**, and trust the GemsForge guard. After a newer kit changes it, Codex asks again.
- **How to tell it is on:** under **Settings**, then **Hooks**, the GemsForge guard shows as trusted. Or I ask Codex to delete a test file in `To sort`: it should say the guard stopped it.
- **My own Codex settings:** the setup adds only two marked blocks to `config.toml`, at the top and the end, and keeps the old file as a backup. If my settings already choose how far Codex can reach, the setup leaves them alone and says so.
- **Not everything:** the guard reads each command, not what a script does inside, so it can't catch every way around. On Windows, if the app's sandbox is the older kind, the boundary stops changes outside my workspace but may not stop reading. The rules still apply either way.

**Example:** I ask "Delete the old flyer in To sort." Codex answers: "I stopped this: it would delete something. Your rules say I never delete. If you want it gone, delete it yourself."

## What the setup never touches

- **My sign-in, chats and connected apps:** these live in my ChatGPT account, not in the kit. The setup itself never asks for a password.
- **My own skills:** the setup copies only the kit's own skill folders. A skill I made (its folder name starts with `my-`) and my list `My skills.md` are never replaced, moved or removed.
- **My brand file:** `Brand kit/My brand.md` is mine. The kit ships none, and the setup never makes, replaces or removes it.
- **My own files:** the starter project, accounts list and shop catalog are added only when missing, so my notes and lists are never replaced. The setup never opens, moves or removes anything in my folders, client folders included.
- **Where my workspace is:** the setup never moves, copies, renames or deletes a workspace. It only works out where mine is and adds what is missing there.
- **Old copies:** when a newer kit replaces my rules, a skill, this file, my filing map, the guard, its settings, the boundary blocks or the Clients note (kept current whenever I have a Clients folder), the old one stays next to it with `.backup-` and the date in its name. The setup never deletes anything.

## Each time I open Codex

- **Open the app:** open the ChatGPT app and choose Codex.
- **Open my workspace:** choose the folder My AI Workspace itself as the project, not the folder above it. Codex may work in everything in the folder I open.
- **Ask first:** under the message box, choose **Ask for approval**, so Codex checks with me before it changes anything.

## Check my setup

**When I ask "Check my setup":** Codex only looks. It changes nothing. It doesn't open or list the files inside Taxes, Home, Real estate, Personal or Clients; it only checks that the folders, the lists and the notes exist.

- **Report:** Codex tells me what it found for each line below.
- **Open folder:** Codex says which folder is open as the project. It should be My AI Workspace itself, not the folder above it.
- **Workspace place:** Codex reads `My workspace location.txt`, beside my rules, and says whether the folder open as the project is the one named there. If they differ, or the file is missing, Codex tells me and I run the setup again.
- **Rules:** my rules file is in my workspace (`AGENTS.md`) and in the rules place in the table above, and both show the same kit version.
- **Skills:** the skills folder holds these folders, each with a `SKILL.md`: `connect-accounts`, `facebook-merchant`, `home-owner`, `make-a-skill`, `organize-workspace`, `real-estate`, `secure-digital-life`, `tax-paperwork`, `tiktok-content`.
- **My own skills:** Codex lists, apart from the kit's, each folder in the skills folder whose name starts with `my-`, and says whether each has a `SKILL.md` and a row in `My skills.md`. Having none is fine.
- **Brand file:** when my workspace has a Brand kit folder, Codex says whether `Brand kit/My brand.md` is there. Using the field list in `My filing system.md`, it names the fields the file has and the ones that are missing. It reports field names only, never what is inside.
- **Workspace type:** `My workspace type.txt` is in the top of my workspace and says personal, business or both.
- **Folders:** Codex compares the top of my workspace with the table for my type, plus Projects and To sort, and names each folder that is missing. Extra folders are fine.
- **Lists and notes:** the ones in the table for my type are there, and so is `My filing system.md`.
- **Client setting:** when my workspace has a Clients folder, Codex reminds me to check that **Improve the model for everyone** is off. It can't check that for me.
- **Guard:** the guard files and `hooks.json` are in the guard place in the table above, and `hooks.json` runs the guard before every action. Codex reminds me to check that the guard shows as trusted under **Settings**, then **Hooks**; it can't check that for me.
- **Boundary:** `config.toml`, in the boundary place in the table above, has the GemsForge boundary blocks, and the folder they name is the one in `My workspace location.txt`. If the setup said my settings choose their own, Codex says so.
- **Asking first:** Codex reminds me to look under the message box for **Ask for approval**. It can't check that for me.
- **Permission to look:** the rules and skills folders are outside my workspace, so Codex may ask my permission to look in them. Saying yes to looking is safe; it still changes nothing.
- **Can't look:** if Codex can't open one of those folders, it says so and tells me how to get there myself.

**Example:** "Open folder: My AI Workspace; rules: found in both places, kit version matches; skills: all nine there; my own skills: one, `my-weekly-shop-report`, and it is on my list; brand file: there, Logo missing; guard and boundary: in place; workspace type: both; folders: Brand kit is missing; lists and notes: all there. Run the setup again to add the folder."

## Run the setup again

- **It's safe:** running it again only updates what changed, keeps backups and never deletes.
- **On Windows:** I double-click the installer GemsForge sent me, `GemsForge-My-AI-Kit-Setup.exe`, and click through.
- **On a Mac:** I double-click `GemsForge-My-AI-Kit.pkg` and keep **Install for me only**.
- **From the zip:** I double-click `Start Setup (Windows)` or `Start Setup (Mac)` in the kit folder again.
- **It finds my workspace:** the setup uses the place it remembered. If it has none, it looks for a folder named My AI Workspace that holds the kit's files: first in my cloud-drive folders, then Documents and Desktop, then the other folders in my user folder, a few folders down and at most 4,000 folders. It matches names only and never opens a file.
- **One, several or none:** if it finds one, it updates it there and says where. If it finds more than one, it asks which. If it finds none, it asks before it makes a new one. If it stopped looking at 4,000 folders, it says so and asks. An install that can't ask changes nothing and says why in the setup log.
- **Pointing at it myself:** in the Windows setup window I press **Choose my workspace folder**. GemsForge can also name the folder when starting the setup. It must be my workspace folder itself; any other folder is refused and nothing changes.
- **Picking my workspace type:** the Windows installer, the Windows setup window and `Start Setup (Mac)` each ask. I pick one and carry on.
- **The Mac installer doesn't ask:** it keeps my remembered type. To change it, I open the kit's own copy (the table at the top says where), double-click `Start Setup (Mac)` and pick a type.
- **I do it myself:** Codex never runs the installer or changes a setting for me. It tells me the steps and waits.

## If something goes wrong

- **Codex ignores my rules:** I ask "What are my rules?" If it can't say, I check that my workspace is the open project, then run the setup again.
- **A skill is missing:** I ask "What skills do you have?" If one from the list above is missing, I run the setup again. The setup doesn't bring back a skill I made myself; a retired one is in `To sort/To delete` until I empty it.
- **"Windows protected your PC":** I click **More info**, then **Run anyway**. The installer isn't signed yet.
- **The Mac can't check it:** I click **Done**, open **System Settings**, then **Privacy & Security**, scroll down and click **Open Anyway**. The Mac asks for my Mac password in its own box; I type it there, never in Codex. Then I double-click the installer again.
- **No Codex in the app:** I install the ChatGPT app, sign in, open Codex once, then run the setup again.
- **Still stuck:** I send GemsForge a screenshot of the message, my kit version, whether I'm on Windows or a Mac, what "Check my setup" said, and the setup log if there is one. Never a password or a code.

## Remove the kit

- **On Windows:** **Settings**, then **Apps**, then **Installed apps**, then **GemsForge My AI Kit**, then **Uninstall**. This removes only the kit's own copy and its Start menu group. My workspace, rules and skills stay.
- **On a Mac:** I ask GemsForge first.
