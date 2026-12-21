# Recap schema

- **Status:** Approved, 21 Dec 2026 (owner replied "Approved" in the Docs & Dashboards project chat; [PLAT-283](https://github.com/GemsForge/platform/issues/283)). Drafted 19 Dec 2026 in [PLAT-233](https://github.com/GemsForge/platform/issues/233).
- **Triggers:** "recap", "catch me up", "what happened", "what did we do", "wrap up", "send me a recap".
- **Purpose:** what changed in the work during a stated time window, and what the owner has to do about it.
- **Scope:** work recaps (projects, repositories, business). A recap with its own entry, such as a monthly recap, follows that entry instead.

**The short answer:** a recap names its window, opens with one headline, then lists Accomplishments, Blockers and Follow-ups, each item with a bold label and a link. Only verified work counts, and a quiet window says so in one line.

## 1. Required parts

**Parts, in order.**

| # | Part | Holds | Rule |
|---|---|---|---|
| 1 | **Window** | The time span covered, in the owner's time zone | Always stated, for example "Fri 18 Dec, 00:00 to 23:59 ET" |
| 2 | **Headline** | One sentence: the most important change, or "Quiet day" | 25 words at most |
| 3 | **Accomplishments** | Work that finished and was verified in the window | Each item: bold label, what changed, link to the PR, doc or page |
| 4 | **Blockers** | What stops work, and who can unblock it | Each item names the blocker and its fix; "Nothing blocked" if empty |
| 5 | **Follow-ups** | Next actions, owner's first, then the agent's | Owner items start with **To do:** and say exactly what to do and where |

## 2. Optional parts

**Optional parts table.** Added only when the condition is true.

| Part | Add when | Holds |
|---|---|---|
| **Decisions** | The owner decided something in the window | Each decision, its date and where it is recorded (`decisions/`, BRAND, a story) |
| **Not checked** | A source failed or couldn't be read | The source and the exact error; the recap never treats a failed source as "no activity" |
| **Numbers** | The output has a tracked count (hours, crons, components) | The value, the change since last time, and the source |
| **Saved to Drive** | Drive files were created or changed | Grouped by project, folder link, one line on what each is |

## 3. Criteria

**Criteria table.** Pass or fail checks, run before sending.

| Criterion | Pass when | How it's checked |
|---|---|---|
| **Inside the window** | Nothing reported as new happened before the window started | Compare each item's date with the window |
| **Verified only** | Accomplishments are merged, sent, published or tested; suggestions and plans are not accomplishments | Each item has evidence: a link, a merged state, a result |
| **Honest about gaps** | A failed source is listed under Not checked | No silent omissions |
| **No padding** | A quiet window is one line, not invented activity | Headline says "Quiet day" when nothing moved |
| **Owner actions are clear** | Each **To do:** says what, where and why, with a link | No item reads only "check X" |
| **Repeat, don't hide** | A follow-up still open from the last recap appears again, grouped under "Still open" after the new ones | Compare with the previous recap |
| **Scannable** | Every item starts with a bold label of 6 words or fewer; 7 items at most per part, the rest folded into one "Also open" line | Count items and labels |

## 4. Variants

**Same base, extra parts.** Each variant keeps every required part and adds its own.

| Variant | Home | Adds |
|---|---|---|
| **Work recap email** (3 times a day) | [work-recap.prompt.md](../../agents/automations/work-recap.prompt.md) | Time (invoice standard), Saved to Drive, files and source links, documentation gaps; Signature Greens email template |
| **Session wrap** | [session-wrap skill](../../skills/session-wrap/SKILL.md) | Decisions and tools table, each linking its Notion page or PR; sent only on the owner's yes |
| **Daily Project status recap** (7:50 AM) | Project status scheduled run, [project status dashboard](../project-status-dashboard.md) | Numbers (components, crons) above the recap; link to the dashboard |
| **In-chat recap** | Any chat | Nothing extra |

## 5. Example

**Example: a passing in-chat recap** (synthetic data)

> **Window:** Thu 17 Dec, 00:00 to 23:59 ET
> **Headline:** The shared dev console shipped to staging.
>
> **Accomplishments**
> - **Dev console 0.2.0:** published and merged in [Example PR 571](https://github.com/example/repo/pull/571).
> - **Visuals doc:** the three flowcharts are now images.
>
> **Blockers**
> - **Crons at 5 of 5:** a new cron won't deploy until one is removed or the plan changes.
>
> **Follow-ups**
> - **To do:** test the dev console on staging: pick a test client, reload, check it stays signed in.
> - **Still open:** BRAND body font, Notion dry run.

**Example: a failing recap**

> *"Lots of progress today! We worked on the dashboard and looked at some PRs. Next we'll keep going."*

- **No window:** the reader can't tell which day it covers.
- **Not verified:** "worked on" and "looked at" aren't finished work.
- **No labels or links:** nothing to scan or click.
- **No owner action:** "keep going" says nothing the owner can do.

## 6. Never

- **Never invent:** no progress, numbers or feelings the sources don't show.
- **Never widen the window:** older work isn't reported as new.
- **Never hide a failed source** behind "no activity".
- **Never include secrets,** client data or personal details beyond what the owner's own recap needs.
