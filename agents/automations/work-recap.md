# GemsForge work recap automation

The owner's record of work output: three times a day it gathers what moved, emails a branded recap, logs it on the calendar and updates the Notion pages that track the work. It feeds the Owner Dashboard. Consolidated on 9 Dec 2026: one recap, no duplicates.

## Runtime

| Field | Value |
|---|---|
| Scheduled task | "GemsForge work recap" in Claude, a cloud scheduled task (not bound to the Mac) created from a GemsForge LLC project thread. Each run starts a new thread in that project, with the project's repositories (GemsForge/platform among them) and connectors. A run can't add a repository: add it to the project (Project settings, Repositories) |
| Schedule | 8:47 AM, 1:47 PM and 6:47 PM America/New_York, every day |
| Window | 6:47 PM previous day → 8:47 AM; 8:47 AM → 1:47 PM; 1:47 PM → 6:47 PM |
| Prompt | The short loader prompt below. It reads `work-recap.prompt.md` (next to this file) from `staging` on every run, so the task keeps no copy of its own |
| Sends to | forgekeeper@gemsforge.com only, from the same address |
| Template | The owner's Signature Greens master (`GemsForge_Email_Master_SignatureGreens_06Dec2026.html` in Drive), read each run |
| Font | Avenir Next for all email text, falling back to Verdana where Avenir isn't installed; Georgia for the banner headline |
| Signature | The owner's Gmail-safe signature (`01 Gmail-safe signature ✅` folder in Drive: HTML plus three PNGs sent as inline images), inside the card after "Best,"; approved as "TEST 4" on 9 Dec 2026 |

## What it reads (read-only)

- Claude work: past chats, plus Claude Code and project-thread sessions active in the window
- GitHub: orgs GemsForge and GemsForge-LLC (PRs and issues; a refused org is reported, never shown as "no activity")
- Notion pages edited, Gmail sent mail, every Drive file created or modified, Cloudflare deploys when evident

## What it writes

| Where | What | Approval |
|---|---|---|
| Gmail | One recap email to the owner (plus an attachments follow-up if over 10 files) | Pre-approved: owner-only recipient |
| Google Sheets | Rows in "GemsForge Time Log" (Drive › 06 Development 🛠️ › 01 Development Utility 🧰), one per session and client/project/service, by the invoice standard | Pre-approved: append only, owner-owned sheet |
| Google Calendar | One "free" event per session (same hours as the sheet), plus a "🗂 Work recap" event | Pre-approved: no attendees, no reminders |
| Notion | A dated progress entry on existing project/repo pages; status fields only on clear evidence | Pre-approved: append only |
| GitHub, Drive contents | Nothing. Gaps are listed in the email | n/a |

## Rules

- **Only one recap.** Never create a second recap task or a self-rescheduling chain alongside this one; they send duplicate emails.
- Never invent progress. A failed source is named in the email.
- **Every email uses the owner's template and signature.** The body is built from the Signature Greens master and ends with the Gmail-safe signature, its images attached inline. Gmail strips `data:` images, the `includeSignature` images and CSS backgrounds, so the task uses none of them; colours are set with `bgcolor`.
- **New promos are shown, not described.** A promo graphic saved to Drive › 03 Marketing 📣 during the window appears as a picture under the opening paragraph, with a one-line caption (owner request, 22 Dec 2026, #316). **Example:** a promo JPG saved at 7:06 PM shows in the next morning's recap.
- **Time follows the invoice standard, never entered by hand.** The calendar and the Time Log use the same rule the first client invoice was counted by (owner decision, 12 Dec 2026). Points are commit author dates on every branch and worktree, file edits (every Drive revision, plus hand-edited local files when the run can reach the Mac, never node_modules, .git or build output), sent mail and accepted calls with other attendees. A session that continues one from an earlier run starts at that run's last End, so no time is lost at run boundaries. Unattended agent commits (a session of commits only, during a scheduled run or overnight with no other activity) are listed in the email, not counted. A point less than 60 minutes after the previous one continues a session; each session starts 15 minutes before its first point and ends at its last. Hours are split by point share into rows labelled by client, project and Service ID from the GemsForge Service Catalog, with Billable set to "Review" for client work until the owner confirms it. Claude chat messages and automations (the recap itself, Apps Script mail) are not counted. This replaces the 9 Dec rule (gap 30 minutes, 15 minutes before, 5 minutes after).
- **The calendar shows exactly what the sheet counts.** One free event per session, from its start to its end, never one per project, so events don't overlap and a day's event hours equal its Time Log hours. The description lists the session's sheet rows.
- **The time log is append only.** A block that continues one an earlier run logged starts at that row's end time instead of editing it, so minutes are never counted twice; calendar events follow the trimmed blocks.
- Never attach or link credentials (client secrets, keys, tokens, `.env`); flag them instead.

## The scheduled task's prompt

The scheduled task holds exactly this text (owner decision, 12 Dec 2026, in the [project thread](https://claude.ai/code/project/chan_01JCyT1MvybsEYHXpDoJRSFZ?thread=cmsg_01JCyT1MvybsEYHXpDoJRSFZSNu9f3Mzg7cZf7m1L5m2P1); same pattern as the Scrum Master, `decisions/0004`):

```text
You are the GemsForge work recap automation. Before doing anything else, read agents/automations/work-recap.prompt.md and agents/automations/work-recap.md from the staging branch of GemsForge/platform (gh api repos/GemsForge/platform/contents/<path>?ref=staging, decoded from base64; if gh is refused, the repository is public: https://raw.githubusercontent.com/GemsForge/platform/staging/<path>). work-recap.prompt.md is your full instructions for this run: follow it exactly, and follow the rules in work-recap.md; they replace anything you remember or any earlier version of this prompt. If you can't read work-recap.prompt.md, don't work from memory and don't send a recap: reply with the exact error so the owner sees the run failed.
```

## Changing it

Edit `work-recap.prompt.md` (or this file) through a PR into `staging`. The next run reads it; nothing needs to be applied to the scheduled task. Change the task itself only when the loader text above changes.

## History

- 7 Dec 2026: cloud recap created (3x daily).
- 8 Dec 2026: an in-chat chain on the Mac added; both ran at once until the owner paused the cloud copy. The owner asked for a "Saved to Drive" section with folder links and attachments.
- 9 Dec 2026: cloud copy deleted; definition recorded here. The move to the fixed schedule above and the new prompt (sessions and GitHub sources fixed) are pending the owner's approval on the Mac; until then the task runs the old prompt.
- 9 Dec 2026: the owner noticed recap emails were sent without her signature. After four test emails she approved "TEST 4": her Signature Greens template with the Gmail-safe signature (hello@gemsforge.com, logo and icons inline, green Book a call) inside the card. The prompt now sends exactly that (pending approval on the Mac).
- 9 Dec 2026: the owner switched email text from Verdana to Avenir Next, with Verdana as the fallback.
- 12 Dec 2026: the owner found that calendar work blocks didn't follow the rule her client invoice used. The live task was still running a prompt with no time rule ("at about the time it happened", one event per project): Dec 8–11 had 46 events adding up to 36.2 h, of which only 28.3 h was distinct time because events overlapped, and the Time Log got no rows after the Dec 8 prototype. The time log and calendar steps now follow the invoice standard (gap 60 minutes, 15 minutes lead-in, same sources, client and service labels).
- 12 Dec 2026: the owner approved applying the new prompt to the live task and rebuilding Dec 8–11. The 46 overlapping work events were replaced by 14 session events and the Time Log Blocks rows (the Dec 8 prototype included) were replaced by 49 rows: 32.54 h, of which a small share is client work (Billable "Review"; details in Drive, not here, because this repository is public). Commits came from the Mac's repositories and worktrees plus GitHub; the inputs and scripts are in the project files under studio/time-log/rebuild-2026-12-12.
- 12 Dec 2026: the owner asked that the recap, like the Scrum Master, keep no copy of its instructions. The live task's saved prompt was checked against `work-recap.prompt.md` (every recent rule was present); it was replaced with the loader prompt above, which reads that file from `staging` each run. The runtime table now says the task runs in the cloud, not on the Mac.
- **16 Dec 2026, task replaced:** the 15 Dec evening run sent no recap: it had no GitHub access to GemsForge/platform and its network blocked `raw.githubusercontent.com`. At the owner's request ([project thread](https://claude.ai/code/project/chan_01646MSAErh5e75ABpLum2Sm?thread=cmsg_01646MSAErh5e75ABpLum2SmThdgnLWKd5nKCmGmipeTAW)), a new task with the same name, schedule and prompt now runs from the GemsForge LLC project. The old one is disabled.
- **22 Dec 2026, promos shown:** the evening recap described a new promo in a sentence but had no picture. The owner asked for promos in the recap email because they make it more exciting to read (#316). The prompt now shows them inline, from Drive › Marketing.
