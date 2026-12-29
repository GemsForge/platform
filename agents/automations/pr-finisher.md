# GemsForge PR finisher automation

**What it is:** a scheduled Codex task that reviews and fixes waiting story PRs, then merges the ones the owner says yes to. Each pull request gets its own new Codex session, so the review is never done by the session that built the change. Owner request, 15 Dec 2026 (`decisions/0013`, #130).

**Waits for the owner's yes:** since 25 Dec 2026 it merges nothing by itself (`decisions/0018`, #331).

**Why it exists:** Codex ends its task when it opens a PR. Before this task, finished PRs sat as drafts or waited on a review nobody started (15 Dec 2026: 7 open portfolio story PRs, none merged).

## How it connects

| Field | Value |
|---|---|
| **Trigger** | Scheduled task "GemsForge PR finisher" in the ChatGPT desktop app (Scheduled view), every 2 hours, 8 AM to 10 PM America/New_York. On the owner's Mac it returns to one chat; a task with a new chat per run works too. |
| **Sessions** | The scheduled run is the coordinator: it finds waiting PRs and starts one worker (`codex exec`) per PR. Each worker runs in a Git worktree of that repository's folder, where the owner's hook approval applies. If the folder is missing, the run makes a separate clone and the worker writes its rules line by hand (#158). |
| **Where it runs** | The owner's Mac. The Mac must be on and the app open; a missed run is picked up by the next one. |
| **Reads** | `agents/automations/pr-finisher.prompt.md` from `staging` each run, plus the shared block and role files. Open PRs, checks and reviews through `gh`. |
| **Writes** | Review verdicts and comments on PRs, fix commits on story branches, a run summary in the task's chat with the PRs waiting for a yes, and merge commits into `staging` after that yes. |
| **Live copy** | The prompt file on `staging`. A merged change here reaches the next run; the saved prompt never changes unless the loader text below does. |

**Example:** at 10 AM a run finds a green draft PR and starts a worker for it. The worker marks it ready, reviews it, fixes a stale doc line, and records `QA-PP: Approved`. The run lists the PR as waiting. The owner replies "yes" in that chat, and the run merges it into `staging`. The story closes and the board moves to Done.

## Flow

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Comfortaa, Verdana, sans-serif","fontSize":"15px","background":"#ffffff","textColor":"#1f2a22","primaryColor":"#f4f4f2","primaryTextColor":"#1f2a22","primaryBorderColor":"#365e3c","secondaryColor":"#ffffff","secondaryTextColor":"#1f2a22","secondaryBorderColor":"#5f6b66","tertiaryColor":"#ffffff","tertiaryTextColor":"#1f2a22","tertiaryBorderColor":"#5f6b66","lineColor":"#365e3c","clusterBkg":"#ffffff","clusterBorder":"#5f6b66","titleColor":"#1f2a22","edgeLabelBackground":"#ffffff","nodeTextColor":"#1f2a22","cScale0":"#365e3c","cScaleLabel0":"#ffffff","cScale1":"#e3ede4","cScaleLabel1":"#1f2a22","cScale2":"#f4f4f2","cScaleLabel2":"#1f2a22","cScale3":"#e3ede4","cScaleLabel3":"#1f2a22","cScale4":"#f4f4f2","cScaleLabel4":"#1f2a22","cScale5":"#e3ede4","cScaleLabel5":"#1f2a22","cScale6":"#f4f4f2","cScaleLabel6":"#1f2a22","cScale7":"#e3ede4","cScaleLabel7":"#1f2a22","cScale8":"#f4f4f2","cScaleLabel8":"#1f2a22","cScale9":"#e3ede4","cScaleLabel9":"#1f2a22","cScale10":"#f4f4f2","cScaleLabel10":"#1f2a22","cScale11":"#e3ede4","cScaleLabel11":"#1f2a22","cScalePeer0":"#365e3c","cScalePeer1":"#365e3c","cScalePeer2":"#365e3c","cScalePeer3":"#365e3c","cScalePeer4":"#365e3c","cScalePeer5":"#365e3c","cScalePeer6":"#365e3c","cScalePeer7":"#365e3c","cScalePeer8":"#365e3c","cScalePeer9":"#365e3c","cScalePeer10":"#365e3c","cScalePeer11":"#365e3c","cScaleInv0":"#365e3c","cScaleInv1":"#365e3c","cScaleInv2":"#365e3c","cScaleInv3":"#365e3c","cScaleInv4":"#365e3c","cScaleInv5":"#365e3c","cScaleInv6":"#365e3c","cScaleInv7":"#365e3c","cScaleInv8":"#365e3c","cScaleInv9":"#365e3c","cScaleInv10":"#365e3c","cScaleInv11":"#365e3c"},"flowchart":{"curve":"linear","padding":14,"nodeSpacing":36,"rankSpacing":44,"htmlLabels":true,"wrappingWidth":300,"useMaxWidth":false},"themeCSS":".cluster-label, .cluster-label span, .titleText, .section text, b, strong { font-family: Georgia, 'Times New Roman', serif; } .cluster-label span { font-weight: 700; } .edgeLabel { color: #5f6b66; } .eventWrapper { filter: none; }","timeline":{"useMaxWidth":false,"padding":8}}}%%
%% title: PR finisher, one run
%% caption: A new session reviews each waiting story PR; only the owner's yes merges it.
flowchart LR
  A[Open story PR] --> B{Draft?}
  B -- yes, checks green --> C[Mark ready]
  B -- no --> D{Verdict on this commit?}
  C --> D
  D -- none --> E[Review in this new session]
  E -- small fixes --> E
  E -- approved --> F{CI green and clean?}
  E -- bigger problems --> G[Changes requested]
  G --> H[Next run fixes as Builder]
  H --> D
  F -- yes --> K{Owner said yes?}
  K -- yes --> I[Merge into staging]
  K -- not yet --> L[Stays on the waiting list]
  F -- no --> J[Leave for next run]
```

**Caption:** a new session reviews each waiting story PR; only the owner's yes merges it.

## Limits

- **Nothing merges without the owner's yes,** typed in the task's chat for a listed commit. GitHub comments don't count, because agents post under the owner's account. The owner can also press Merge on GitHub.
- **This is an instruction, not a lock:** the Mac's GitHub login can still merge.
- **Reviews don't depend on the chat:** workers do them in new sessions, whichever chat the task runs in.
- **One run at a time:** a run ends when another run's worker is still busy, and a worker is stopped after 90 minutes.
- **Unfinished work is kept** in `~/.gemsforge/pr-finisher/`, and the run names the path.
- **Older branches:** Codex skips the hook when a branch holds an older copy of the script. The worker then writes its `Rules used:` line by hand.
- **Never:** release PRs (`chore/<KEY>-<issue>-release-<date>`), anything into `master`/`main`, deploys, secrets, branch protection, or a story with a `Decision needed` item under Risks.
- **One PR at a time:** a PR whose branch changed in the last 30 minutes is skipped, so it doesn't collide with a building session or an overlapping run.
- **At most 6 PRs per run,** oldest first, so a run ends in reasonable time. Approved PRs waiting for a yes don't count.
- **The owner hears only about** PRs waiting for a yes, `Decision needed` items, a PR stuck for 3 runs, or a run that couldn't reach GitHub.

## The scheduled task's prompt

The task holds exactly this text. Change the prompt file, not this text.

```text
You are the GemsForge PR finisher. Before anything else, read agents/automations/pr-finisher.prompt.md from the staging branch of GemsForge/platform (gh api repos/GemsForge/platform/contents/agents/automations/pr-finisher.prompt.md?ref=staging, decoded from base64; or https://raw.githubusercontent.com/GemsForge/platform/staging/agents/automations/pr-finisher.prompt.md). Follow it exactly; it replaces anything you remember. If you can't read it, stop and say so.
```

**To do (owner):** in the ChatGPT desktop app, open Scheduled, add a task with the text above, every 2 hours from 8 AM to 10 PM, working folder `~/GitRepositories`, with full access (it needs `gh` and starts workers with `codex exec`).
