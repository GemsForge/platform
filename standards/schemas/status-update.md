# Status update schema

- **Status:** Approved, 21 Dec 2026 (owner replied "Approved" in the Docs & Dashboards project chat; [PLAT-283](https://github.com/GemsForge/platform/issues/283)). Drafted 19 Dec 2026 in [PLAT-233](https://github.com/GemsForge/platform/issues/233).
- **Triggers:** "status", "what's the status of", "where are we", "where is", "is it done".
- **Purpose:** where one piece of work (or a set of them) stands right now, and whether the owner is needed.

**The short answer:** a status update answers "where does it stand?" in its first sentence, then sorts items into Needs you, Done and Still working, in that order. Each state is reported separately: merged is not deployed, and deployed is not accepted.

## 1. Required parts

**Parts, in order.**

| # | Part | Holds | Rule |
|---|---|---|---|
| 1 | **Answer** | One sentence: the current state, and whether the owner is needed | First line; names the thing asked about |
| 2 | **Needs you** | Actions only the owner can take | Each starts with **To do:**, with the exact step and a link; left out only when empty, and then the Answer says "Nothing needs you" |
| 3 | **Done** | Finished states, each with its evidence | Bold label, state (merged, deployed, accepted), link |
| 4 | **Still working** | In-progress items | Bold label, what's happening now, what it waits on |

- **Recap vs. status update:** a recap covers a time window; a status update covers a thing, right now. "What happened yesterday" is a recap; "what's the status of the dashboard" is a status update.

## 2. Optional parts

| Part | Add when | Holds |
|---|---|---|
| **Not checked** | A source couldn't be read | The source and the exact error |
| **Risks** | Something may slip or break | The risk and what would prevent it |

## 3. Criteria

**Criteria table.** Pass or fail checks, run before sending.

| Criterion | Pass when | How it's checked |
|---|---|---|
| **Answer first** | The first sentence answers the question asked | Read only line 1: is the question answered? |
| **States kept apart** | Built, merged, deployed and accepted are never merged into "done" | Each Done item names its state |
| **Checked now** | Every state was checked when the update was written, not taken from memory | Each item has a link or a fresh result |
| **Owner first** | Needs you comes before Done and Still working | Order of parts |
| **Short** | Under 150 words unless the owner asked for detail | Word count |

## 4. Variants

| Variant | Home | Adds |
|---|---|---|
| **Project chat summary** | Coordinator messages in Claude projects | One bullet per thread, each linking its thread |
| **Dashboard status line** | [project status dashboard](../project-status-dashboard.md) | A badge and a "last checked" time instead of prose |

## 5. Example

**Example: a passing update** (synthetic data)

> The dashboard fix is on staging and needs one step from you.
>
> **Needs you**
> - **To do:** add a `TimeLogSheetId` row to the Settings tab of the [dashboard config sheet](https://docs.google.com/spreadsheets/d/EXAMPLE/edit).
>
> **Done**
> - **Empty panels fix:** merged to staging in [Example PR 344](https://github.com/example/repo/pull/344); not yet in production.
>
> **Still working**
> - **Focus mode:** in code review; waits on the reviewer's pass.

**Example: a failing update**

> *"It's basically done, just a few things left."*

- **No answer:** "basically done" isn't a state.
- **No evidence:** nothing to click or check.
- **Owner need hidden:** "a few things" may include something only the owner can do.

## 6. Never

- **Never call merged "live"** or deployed "accepted".
- **Never report from memory** without checking the current state.
