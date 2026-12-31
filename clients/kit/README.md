# Your AI helper: setup guide (Windows and Mac)

**What this is:** a kit that sets up Codex, the AI helper in the ChatGPT app, to work the way you want. It holds your own rules and 10 job skills: taxes, home, real estate, your Facebook shop, TikTok, organizing your files, staying safe online, connecting your accounts, managing your accounts, and making a skill of your own.

**What it never does:** it doesn't delete anything, ask for passwords or send anything over the internet. It only adds folders and files in your own user folder, or in the workspace folder you choose yourself.

## Easiest: the installer

**One file, one wizard:** instead of the zip, you can get one installer file: `GemsForge-My-AI-Kit-Setup.exe` for Windows or `GemsForge-My-AI-Kit.pkg` for Mac. Double-click it and click through the GemsForge wizard. It runs the same setup as below, needs no admin password, and opens the walkthrough (`Start-Here.html`) at the end.

- **The walkthrough picks up from there:** it opens on "You're installed" and leads through ten setup steps, one at a time: open Codex, open your workspace folder itself, choose **Ask for approval** and turn on your guard, send "Check my setup", then your workspace type, clients' files, brand file, accounts, where things are and a first task. It shows which steps are done.
- **After setup, it keeps track:** the first screen also lists **Finish your brand** (seven brand-file fields), **Try your skills** (one box on each skill; three tried counts as done) and **Stay safe** (three safety checks), each with a count. After step 10, the next action points to the next unfinished part. The marks stay in her browser; nothing is sent.
- **Not installed yet?** The same page has the install steps; follow "Haven't installed yet?" on its first screen.

- **Windows warning:** the installer isn't signed yet, so Windows may say "Windows protected your PC". Click **More info**, then **Run anyway**.
- **Mac warning:** the Mac may say it can't check the installer. Click **Done**, open **System Settings › Privacy & Security**, scroll down, click **Open Anyway** and confirm. Then double-click the installer again and keep **Install for me only**.
- **Removing the kit (Windows):** **Settings › Apps › GemsForge My AI Kit › Uninstall** removes only the kit's own copy. Your workspace, rules and skills stay.

**Example:** after the installer finishes on a Mac, the kit's own copy is in `/Users/sam/Library/Application Support/GemsForge/My AI Kit` and a log is in `/Users/sam/Library/Logs/GemsForge-My-AI-Kit.log`. On Windows they are in `C:\Users\Sam\AppData\Local\GemsForge\My AI Kit` (log: `setup-log.txt`).

**For GemsForge (building the installers):** the workflow `.github/workflows/client-kit-installers.yml` builds both on GitHub's Windows and Mac runners, installs each silently to check the workspace, rules and all the skills, and uploads them as run artifacts. Sources: `installer/windows/MyAIKit.iss` (Inno Setup 6) and `installer/mac/build-pkg.sh`. Unsigned by owner decision (16 Dec 2026, GemsForge/platform#162).

- **Kit version (for GemsForge):** the file `VERSION` holds the kit's one version number. Raise it with every change to the kit and put the same number in the first lines of `codex/AGENTS.md` and in this guide's example; a test fails when they differ. The workflow builds both installers with it.
- **Shared checklist (for GemsForge):** the two lists on the first screen of `Start-Here.html` are the shared `.gf-checklist`, copied into the page so it opens offline. To refresh the copy after a GemsForge/ui release, run `node scripts/sync-kit-checklist.mjs <@gemsforge/tokens folder>` and raise the kit version. **Example:** `node scripts/sync-kit-checklist.mjs ../ui/packages/tokens`.

## How setup works

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Comfortaa, Verdana, sans-serif","fontSize":"15px","background":"#ffffff","textColor":"#1f2a22","primaryColor":"#f4f4f2","primaryTextColor":"#1f2a22","primaryBorderColor":"#365e3c","secondaryColor":"#ffffff","secondaryTextColor":"#1f2a22","secondaryBorderColor":"#5f6b66","tertiaryColor":"#ffffff","tertiaryTextColor":"#1f2a22","tertiaryBorderColor":"#5f6b66","lineColor":"#365e3c","clusterBkg":"#ffffff","clusterBorder":"#5f6b66","titleColor":"#1f2a22","edgeLabelBackground":"#ffffff","nodeTextColor":"#1f2a22","cScale0":"#365e3c","cScaleLabel0":"#ffffff","cScale1":"#e3ede4","cScaleLabel1":"#1f2a22","cScale2":"#f4f4f2","cScaleLabel2":"#1f2a22","cScale3":"#e3ede4","cScaleLabel3":"#1f2a22","cScale4":"#f4f4f2","cScaleLabel4":"#1f2a22","cScale5":"#e3ede4","cScaleLabel5":"#1f2a22","cScale6":"#f4f4f2","cScaleLabel6":"#1f2a22","cScale7":"#e3ede4","cScaleLabel7":"#1f2a22","cScale8":"#f4f4f2","cScaleLabel8":"#1f2a22","cScale9":"#e3ede4","cScaleLabel9":"#1f2a22","cScale10":"#f4f4f2","cScaleLabel10":"#1f2a22","cScale11":"#e3ede4","cScaleLabel11":"#1f2a22","cScalePeer0":"#365e3c","cScalePeer1":"#365e3c","cScalePeer2":"#365e3c","cScalePeer3":"#365e3c","cScalePeer4":"#365e3c","cScalePeer5":"#365e3c","cScalePeer6":"#365e3c","cScalePeer7":"#365e3c","cScalePeer8":"#365e3c","cScalePeer9":"#365e3c","cScalePeer10":"#365e3c","cScalePeer11":"#365e3c","cScaleInv0":"#365e3c","cScaleInv1":"#365e3c","cScaleInv2":"#365e3c","cScaleInv3":"#365e3c","cScaleInv4":"#365e3c","cScaleInv5":"#365e3c","cScaleInv6":"#365e3c","cScaleInv7":"#365e3c","cScaleInv8":"#365e3c","cScaleInv9":"#365e3c","cScaleInv10":"#365e3c","cScaleInv11":"#365e3c"},"flowchart":{"curve":"linear","padding":14,"nodeSpacing":36,"rankSpacing":44,"htmlLabels":true,"wrappingWidth":300,"useMaxWidth":false},"themeCSS":".cluster-label, .cluster-label span, .titleText, .section text, b, strong { font-family: Georgia, 'Times New Roman', serif; } .cluster-label span { font-weight: 700; } .edgeLabel { color: #5f6b66; } .eventWrapper { filter: none; }","timeline":{"useMaxWidth":false,"padding":8}}}%%
%% title: Setting up your AI helper
%% caption: Five steps, about 10 minutes. You can run the setup again any time; it only updates what changed.
flowchart LR
  A[<b>Install the ChatGPT app</b><br/>Microsoft Store]:::key --> B[<b>Run the setup</b><br/>Setup-MyAI.ps1]
  B --> C[<b>Workspace made</b><br/>My AI Workspace]
  C --> D[<b>Rules and skills added</b><br/>Codex reads them]
  D --> E[<b>Try your first request</b>]:::done
  classDef key fill:#365e3c,stroke:#365e3c,color:#ffffff,font-weight:bold
  classDef done fill:#e3ede4,stroke:#365e3c,color:#1f2a22
```

1. **Install the app:** get the ChatGPT app from the [Microsoft Store page for ChatGPT](https://get.microsoft.com/installer/download/9PLM9XGG6VKS?cid=website_cta_psi), sign in, and open Codex once.
2. **Unzip the kit:** keep `Setup-MyAI.ps1` next to the `codex` and `setup` folders.
3. **Run the setup:** double-click `Start Setup (Windows)` in the kit folder. A GemsForge window with the logo opens; pick personal, business or both and press **Start setup**. It runs the 6 steps, makes a starter project in `My AI Workspace\Projects`, and ends with buttons to open your workspace, ChatGPT and the walkthrough page (`Start-Here.html`). If Windows says scripts are blocked, see "If something goes wrong" below.
   - **Classic setup:** if the window can't open, the same setup opens in a PowerShell window instead; press Enter after each step. You can also start it yourself: right-click `Setup-MyAI.ps1` and choose **Run with PowerShell**.
4. **Open your workspace:** in Codex, open the folder **My AI Workspace** in your user folder (or where it is now, if it was moved). Open that folder itself, not the folder above it: Codex may work in everything in the folder you open.
5. **Turn on asking first:** under the message box, choose **Ask for approval**, so Codex checks with you before it changes anything. Look to confirm it; Codex can't check this for you.
6. **Turn on your guard:** under the message box, choose **Review hooks** (or open **Settings › Hooks**) and trust the two **My AI Kit guard** hooks. See "Your guard and boundary" below.
7. **Send your first message:** type "Check my setup". Codex only looks, and tells you what it found. The walkthrough (`Start-Here.html`) shows what a good answer looks like and the rest of the setup steps.

## On a Mac

**Same setup, Mac steps:** the Mac setup makes the same folders for each workspace type, and the same rules, skills and starter project. `Start-Here.html` shows the Mac version of every step when you choose **Mac** at the top.

1. **Install the app:** on the [official ChatGPT app page](https://learn.chatgpt.com/docs/app), choose **Download for macOS** (Apple silicon, M1 or newer). Drag the app into Applications, sign in, and open Codex once.
2. **Unzip the kit:** double-click the zip in Finder; keep `Setup-MyAI.sh` next to the `codex` and `setup` folders.
3. **Run the setup:** double-click `Start Setup (Mac)`. A GemsForge dialog asks to begin; click **Start setup**, then pick **Personal**, **Business** or **Both**. A Terminal window shows the 6 steps, and a last dialog offers to open your workspace or ChatGPT.
4. **If the Mac blocks it:** click **Done**, open **System Settings › Privacy & Security**, scroll down, click **Open Anyway** and confirm with your Mac password. Then double-click `Start Setup (Mac)` again.
5. **Open your workspace, turn on asking first and your guard, and send your first message:** the same as steps 4 to 7 above.

**Example:** on a Mac the setup reports `Your workspace is at: /Users/sam/My AI Workspace`, and your rules are in `/Users/sam/.codex/AGENTS.md`.

## What the setup adds

| Where | What |
|---|---|
| `My AI Workspace` | **Your folders:** the ones for your workspace type (see "Workspace type" below), plus Projects and To sort (with a To delete folder inside, which only you empty) and a copy of your rules |
| `My AI Workspace\My filing system.md` | **Your filing map:** what belongs in each folder, how to name files and when to add a subfolder. Codex reads it before it files anything. Ask "Where does this file go?" |
| `My AI Workspace\My workspace type.txt` | **Your workspace type:** one word (personal, business or both), so the next setup run and "Check my setup" know it |
| `My AI Workspace\How my AI helper is set up.md` | **Your setup facts:** where everything lives, how to check your setup and how to run it again. Ask Codex "Check my setup" or "Where are my rules?" |
| `.codex\AGENTS.md` | **Your rules:** Codex follows them in every chat |
| `.codex\My workspace location.txt` | **Where your workspace is:** one line with its full place, written on every run, so the next run and "Check my setup" know it |
| `.codex\my-ai-kit` | **Your guard:** `guard.ps1` on Windows, `guard.js` on a Mac. It stops deletes, sends and clients' files you didn't name |
| `.codex\hooks.json` | **Your guard's two hooks**, beside any hooks of your own |
| `.codex\config.toml` | **Your boundary:** the `my-ai-kit` part of Codex's settings, which keeps its commands inside your workspace |
| `.agents\skills` | **Your 10 job skills:** Codex picks the right one for each request. Skills you make yourself live here too, in folders that start with `my-` |

- **Which kit version do I have?** Ask Codex "Which kit version do I have?" The number is in the first lines of your rules (`AGENTS.md`). Tell GemsForge that number when you ask for help.
- **Example:** Codex answers "Your kit is version 1.8.0", the number in `.codex\AGENTS.md`.

**Already had rules?** If you had your own Codex rules file, the setup keeps it as `AGENTS.md.backup-<date>` next to the new one.

## If your workspace was moved

**The setup finds it:** a workspace can be moved, for example into a company cloud drive. Running the setup again updates it where it is now and makes no second one in your user folder. The setup never moves, copies, renames or deletes a workspace.

1. **A folder you name:** the folder chosen in the Windows setup window or named by hand (see below) is used first. It must be your workspace; see "The wrong folder".
2. **The remembered place:** the line in `.codex\My workspace location.txt`, if that folder is still there and still looks like a workspace.
3. **A new computer:** the usual place, `My AI Workspace` in your user folder.
4. **A look, on a computer that was set up before and has no remembered place:** the setup looks for a folder named `My AI Workspace` that holds one of the kit's own files (`My workspace type.txt`, `My filing system.md` or `How my AI helper is set up.md`).

- **Where it looks:** first your cloud-drive folders (OneDrive and the like; on a Mac also iCloud Drive), then Documents and Desktop, then the other folders in your user folder, at most 4 folders down. A library synced from SharePoint or Teams is one of those other folders.
- **Where it doesn't look:** hidden folders, `AppData` on Windows and `Library` on a Mac (except the cloud drives in it), and anything outside your user folder.
- **How it looks:** it matches folder and file names only. It never opens a file, stays inside your user folder and follows no links.
- **It stops at 4,000 folders:** after 4,000 folders it stops looking and says "I stopped looking after 4,000 folders". It then asks, also when it found one workspace, because there may be another.
- **Only the usual place:** the setup uses it, as before.
- **One found, and none in the usual place:** the setup uses it and says where it is.
- **The usual place and another one:** an older setup may have made a second, empty workspace in the usual place after yours was moved. The setup lists both and asks which one. It remembers the answer and doesn't ask again.
- **Several found:** it lists them and asks which one.
- **None found:** it says so and asks before it makes a new one.
- **When it can't ask:** a silent install changes nothing. The Windows installer still finishes: it shows the reason, and its log says `Setup script result: failed` with the reason below it. On a Mac, the click-through installer opens `Start Setup (Mac)`, which asks.
- **By hand:** `Setup-MyAI.ps1 -WorkspaceFolder "<folder>"`, `Setup-MyAI.sh --workspace-folder "<folder>"`, or the Windows installer with `/WORKSPACE="<folder>"`. The folder must be there already. This is the one case where the setup may write outside your user folder: the folder you named. The setup's first promise then names that folder.
- **The wrong folder:** a folder you name must be your workspace. It holds one of the kit's own files, or it is named `My AI Workspace`, or it holds `My AI Workspace` (then that one is used), or it is empty. Any other folder, your whole user folder and the top of a drive are refused with "That folder isn't a workspace. Choose the folder My AI Workspace itself." Nothing changes; the setup window and the Windows installer then ask again.

**Example:** a workspace was moved to `C:\Users\Sam\OneDrive - Sample Company\Sample Company\My AI Workspace`. The next setup prints "I found your workspace here" with that place, updates it there, and writes the place to `.codex\My workspace location.txt`.

## Skills of your own

**Grows with you:** when you keep doing the same job by hand, say "Make this a skill." Codex also offers it the third time it sees you repeat a job. It shows you a draft in plain words and saves it only after your yes.

- **Where they live:** in `.agents\skills`, each in a folder whose name starts with `my-`. No kit skill uses that start, so the setup, a second run and a newer kit never replace or remove yours.
- **Your list:** `My AI Workspace\My skills.md` names each skill you made, its kind (Business or General), what it does and the date. Codex makes it with your first skill.
- **Safe to keep:** a skill of yours never holds a password, a PIN, a code, a Social Security number, an account or card number, or a client's name or details, and it can't loosen your rules.
- **Your brand:** in a business workspace, Codex asks whether a new skill speaks for your business. If it does, the skill first reads `Brand kit\My brand.md`, your brand file.
- **A missing brand piece:** Codex asks you for it, or offers to write the brand file with you, one plain question at a time. It never invents a logo, colour or any other piece. The setup never makes or replaces the file.
- **Changing or retiring:** ask Codex. It shows the change first, and a retired skill goes to `To sort\To delete`, which only you empty.

**Example:** after three Fridays of asking for the same shop report, you say "Make it a skill." Codex drafts `my-weekly-shop-report`, you say yes, and next Friday "weekly shop report" is enough.

## Workspace type

**One choice:** the setup asks what the workspace is for and makes only those folders. Running it again with a wider type only adds folders; it never removes, moves or renames one.

| Type | Folders | Also added |
|---|---|---|
| **personal** (the default) | Taxes, Home, Real estate, Shop, Content, Personal | An empty accounts list (`Personal\My accounts.csv`) and shop catalog (`Shop\Catalog.csv`) that Codex keeps up to date |
| **business** | Ownership and compliance, Brand kit, Templates, Business knowledge, Clients, Products and services, Marketing, Tools | `Clients\Read me first.md` |
| **both** | All of the above | All of the above |

- **Where you choose:** the Windows installer has a page for it; the Windows setup window and `Start Setup (Mac)` ask; the classic PowerShell setup asks for 1, 2 or 3.
- **The Mac installer can't ask:** it keeps the remembered type, or personal on a new Mac. To change it, open the kit's own copy, double-click `Start Setup (Mac)` and pick a type.
- **No answer keeps the old one:** a run without a choice uses the word in `My workspace type.txt`.
- **By hand:** `Setup-MyAI.ps1 -WorkspaceType business`, `Setup-MyAI.sh --type business`, or the Windows installer with `/WORKSPACETYPE=business`.

**Example:** a workspace set up as personal is run again as both. The setup adds the eight business folders and `Clients\Read me first.md`, changes the word in `My workspace type.txt` to both, and reports nothing else as changed.

## Clients' files

**Business workspaces only:** `Clients` is the one place for your clients' files until your business has its own company drive or cloud. Other people's private files don't belong anywhere else in the workspace.

- **Your step first:** before the first client file goes in, turn off **Improve the model for everyone** in ChatGPT on the web (profile menu, **Settings**, **Data controls**). `Clients\Read me first.md` walks you through it.
- **What opening means:** when you ask Codex to open a client's file, its contents go to ChatGPT (OpenAI) so it can read them. The setting stops them being used for training; it doesn't keep them on your computer.
- **Three rules:** your rules file, your filing map and the note in `Clients` carry the same three, in your words. They are below.

- **Ask before opening:** Codex opens a file in `Clients` only when I name that client or that file in my request.
- **It stays in the folder:** nothing from a client's file goes into another folder, a summary, a note or a project unless I ask.
- **Never sent, never deleted:** Codex never emails, uploads, shares or deletes a client's file. I do that myself.
- **Rules and a guard:** these are written rules that Codex follows, and the guard on this computer also stops Codex opening a client's file that wasn't named, or copying one out of `Clients`. The guard can't see apps connected in ChatGPT, so the rules still count.

**Example:** you ask "Open Sample Client's W-2 and list what's missing." Codex opens that one file in `Clients\Sample Client` and answers in the chat, without saving a summary anywhere.

## Your guard and boundary

**Enforced, not only written:** your rules tell Codex what not to do. The guard and the boundary make your computer stop it, even if Codex ignores a rule.

- **The guard:** before each step Codex takes, it stops the step if it would delete a file, send something out of your computer (an email, an upload, a share, a publish or a payment), open a client's file you didn't name in your message, look through all your clients' files at once, or copy a client's file out of `Clients`. It says in plain words what it stopped, and nothing changes.
- **What you named:** when you send a message, the guard reads the names of the folders and files in `Clients`, never what is inside them, and keeps only a scrambled fingerprint of the ones you named. Your next message replaces it.
- **The boundary:** Codex's commands can read and change your workspace and read your rules and skills, nothing else, even when the folder above your workspace is open. For anything else, Codex asks you first.
- **Approve it once:** in Codex, choose **Review hooks** under the message box, or open **Settings › Hooks**, and trust the two **My AI Kit guard** hooks. Until you do, the guard doesn't run. A newer kit asks you again.
- **Is it on?** Send "Check my setup". Codex runs the guard check, and a guard that is on stops it with "Your guard is on".
- **A changed guard stops everything:** if the guard's file was changed or is missing, every step stops with "Run your setup again". Running the setup puts it back.
- **What it can't see:** apps you connected in ChatGPT and web searches don't pass through the guard. Your rules and **Ask for approval** still cover them.
- **Your own settings stay:** other hooks in `hooks.json` and the rest of `config.toml` are kept, and a changed file is kept as a backup first. If your Codex settings already choose a `sandbox_mode` or another `default_permissions`, or `hooks.json` can't be read, the setup leaves that file alone and says so.

**Example:** you ask "Clean up my To sort folder." Codex tries to delete an old file. The guard stops it with "Stopped by your guard: this would delete a file. Nothing was deleted." Codex offers to move the file to `To sort\To delete` instead, and you empty that folder yourself.

## Try these first

- **Taxes:** "Help me make a checklist of my tax documents for this year."
- **Files:** "Look at my To sort folder and suggest a folder plan. Do not move anything yet."
- **Shop:** "Write a Facebook Marketplace listing for a wooden side table."
- **TikTok:** "Give me 3 TikTok video ideas for this week."
- **Safety:** "Help me set up two-step login on my email, one step at a time."
- **Accounts:** "Help me connect my Google Calendar to ChatGPT and add it to my accounts list."
- **Your own skill:** "I keep doing this by hand. Make it a skill."

## Your safety rules, in short

- **Codex asks first:** before it deletes, moves, sends, posts, pays or installs anything.
- **No secrets in chat:** never type passwords, codes, your full Social Security number or bank numbers into Codex.
- **Not a professional:** Codex helps you prepare and understand. Your tax preparer, agent or lawyer makes the final call.

## If something goes wrong

- **"Running scripts is disabled":** open PowerShell and run `powershell -ExecutionPolicy Bypass -File .\Setup-MyAI.ps1` from the kit folder. This allows only this one run.
- **Mac, "permission denied" or nothing happens:** open Terminal, type `bash ` (with a space), drag `Setup-MyAI.sh` from the kit folder into the window, and press Return.
- **"The ChatGPT app wasn't found":** install it, open Codex once, then run the setup again.
- **"Something went wrong":** the setup window (or the classic one) stays open with the message. Nothing was deleted. Run the setup again; if it still fails, send GemsForge a screenshot of the message.
