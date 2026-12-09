# GemsForge work recap automation

The owner's record of work output: three times a day it gathers what moved, emails a branded recap, logs it on the calendar and updates the Notion pages that track the work. It feeds the Owner Dashboard. Consolidated on 9 Dec 2026: one recap, no duplicates.

## Runtime

| Field | Value |
|---|---|
| Scheduled task | "GemsForge work recap (3x daily)" in Claude, bound to the owner's Mac |
| Schedule | 8:47 AM, 1:47 PM and 6:47 PM America/New_York, every day |
| Window | 6:47 PM previous day → 8:47 AM; 8:47 AM → 1:47 PM; 1:47 PM → 6:47 PM |
| Prompt | `work-recap.prompt.md` next to this file (the exact text the task runs) |
| Sends to | forgekeeper@gemsforge.com only, from the same address |
| Template | The owner's Signature Greens master (`GemsForge_Email_Master_SignatureGreens_06Dec2026.html` in Drive), read each run |
| Signature | The owner's live Gmail HTML signature, added by sending with `includeSignature: true` (never pasted into the body) |

## What it reads (read-only)

- Claude work: past chats, plus Claude Code and project-thread sessions active in the window
- GitHub: orgs GemsForge and GemsForge-LLC (PRs and issues; a refused org is reported, never shown as "no activity")
- Notion pages edited, Gmail sent mail, every Drive file created or modified, Cloudflare deploys when evident

## What it writes

| Where | What | Approval |
|---|---|---|
| Gmail | One recap email to the owner (plus an attachments follow-up if over 10 files) | Pre-approved: owner-only recipient |
| Google Calendar | One "free" event per work block, plus a "🗂 Work recap" event | Pre-approved: no attendees, no reminders |
| Notion | A dated progress entry on existing project/repo pages; status fields only on clear evidence | Pre-approved: append only |
| GitHub, Drive contents | Nothing. Gaps are listed in the email | n/a |

## Rules

- **Only one recap.** Never create a second recap task or a self-rescheduling chain alongside this one; they send duplicate emails.
- Never invent progress. A failed source is named in the email.
- **Every email uses the owner's template and signature.** The body is built from the Signature Greens master; the signature comes from Gmail via `includeSignature: true`. Pasted signature HTML loses its images, so the task never pastes it.
- Never attach or link credentials (client secrets, keys, tokens, `.env`); flag them instead.

## Changing it

Edit `work-recap.prompt.md` here through a PR, then apply the same text to the scheduled task. Because the task runs on the owner's Mac, a new prompt takes effect only after the owner approves it on that computer (Claude desktop app, or a conversation linked to the Mac).

## History

- 7 Dec 2026: cloud recap created (3x daily).
- 8 Dec 2026: an in-chat chain on the Mac added; both ran at once until the owner paused the cloud copy. The owner asked for a "Saved to Drive" section with folder links and attachments.
- 9 Dec 2026: cloud copy deleted; definition recorded here. The move to the fixed schedule above and the new prompt (sessions and GitHub sources fixed) are pending the owner's approval on the Mac; until then the task runs the old prompt.
- 9 Dec 2026: the owner noticed recap emails were sent without her signature. The prompt now builds every email from her Signature Greens master and adds her live Gmail signature with `includeSignature: true`; a test email sent this way showed the full signature (also pending approval on the Mac).
