# Schema dictionary

- **Status:** Draft, 19 Dec 2026 (owner request, Docs & Dashboards project; story [PLAT-233](https://github.com/GemsForge/platform/issues/233)). Each entry carries its own status.
- **Applies to:** every output an AI tool makes when the owner asks for it by name: a recap, a status update, a story, a doc.
- **Who reads it:** every agent (Claude, Claude Code, Codex, ChatGPT) before it writes a named output, and the owner when checking one.

**The short answer:** a schema says what a named output must contain before anyone writes it. When the owner says "recap", the agent opens `recap.md` here, builds every required part, and checks the criteria before sending. The owner's idea of a recap lives in this folder, not in any tool's memory.

## 1. What a schema entry holds

**Entry format.** Every file in this folder has these labelled parts, in this order.

| Part | What it says | Pass when |
|---|---|---|
| **Status** | Draft or Approved, with the date and where the owner approved it | Approved entries link the approval |
| **Triggers** | The words that mean this output | At least 2 phrases the owner actually uses |
| **Purpose** | The one question the output answers for the owner | One sentence |
| **Required parts** | Each section, in order, with what goes in it | A table: part, holds, rule |
| **Optional parts** | Sections added only when a condition is true | Each names its condition |
| **Criteria** | What makes it good, as pass or fail checks | Each criterion can be checked by reading the output |
| **Variants** | Where the same output appears with extra parts (an email, a dashboard) | Each variant names its home file and the parts it adds |
| **Example** | A passing output with synthetic data | Passes every criterion above it |
| **Never** | What disqualifies it | Short list |

- **Data-model entries:** an entry that describes a workbook's or app's fields (for example the budget tracker) keeps Status, Triggers, Purpose, Example and Never. In place of Required parts, Optional parts, Criteria and Variants it has Sources, Areas, Field tables (Field, Key, Type, Unit, Kind, Req, Notes), Links and allowed values, and a dated Change log.
- **Schema vs. criteria:** the required parts are the *shape*; the criteria are *what makes it good*. An entry needs both.
- **Style still applies:** every output also follows [style](../style.md) and [scannability](../scannability.md). A schema only adds what is particular to its output.

## 2. The dictionary

**Entries.** Full entries live in this folder. Pointer entries link the file that already defines the output, so there is still one copy.

| Output | Triggers | Defined in | Status |
|---|---|---|---|
| **Recap** | "recap", "catch me up", "what happened", "wrap up" | [recap.md](recap.md) | Approved |
| **Status update** | "status", "where are we", "what's the status of" | [status-update.md](status-update.md) | Approved |
| **Story** | "write a story", "create a story" | Shared block, "Work only from a story", and the [refine-story skill](../../skills/refine-story/SKILL.md) | Approved (shared block) |
| **Delivery report** | the end of any story or build | Shared block, "Communication", and [definition of done](../definition-of-done.md) | Approved (shared block) |
| **Decision record** | "record this decision", any owner decision | [decisions/README.md](../../decisions/README.md) and [scannability](../scannability.md), page type "Decision record" | Approved |
| **Google Doc** | "make a doc", "write up", any plan or reference | [style](../style.md) and the GemsForge Notes template | Approved |
| **Thread or chat title** | the start of every chat | [project keys](../project-keys.md) and the rename-chat skill | Approved |
| **Dashboard section** | "add to the dashboard", "status page" | [project status dashboard](../project-status-dashboard.md) and [project notebook](../project-notebook.md) | Approved |
| **Budget tracker** (data model) | "budget tracker", "budget tracker schema", "finance schema", "map my finance folders" | [budget-tracker.md](budget-tracker.md) | Approved |

## 3. How an agent uses it

**Flowchart: from request to checked output**

```mermaid
flowchart TB
  A[Owner names an output] --> B{Entry in the dictionary?}
  B -- yes --> C[Open the entry]
  B -- no --> D[Write it, then offer a new Draft entry]
  C --> E[Build every required part]
  E --> F{Every criterion passes?}
  F -- no --> E
  F -- yes --> G[Send it]
```

**Caption:** the schema is read before writing and checked before sending.

1. **Match the trigger:** find the entry whose triggers fit the owner's words.
2. **Read the whole entry:** required parts, criteria, variants and never-list.
3. **Build the parts in order:** an empty part says so ("Nothing blocked") instead of disappearing.
4. **Check before sending:** go through each criterion. Fix any that fail.
5. **Say if it's Draft:** a Draft entry is followed, and the output ends with "Schema: recap (Draft)".

**Example.** The owner writes "catch me up on yesterday". The agent opens `recap.md`, sets the window to yesterday 00:00 to 23:59 ET, and builds Headline, Accomplishments, Blockers and Follow-ups. It checks that each item has a link and nothing falls outside the window, then sends.

## 4. Adding or changing an entry

| Rule | Pass when | How it's checked |
|---|---|---|
| **Earned first** | An entry is added when the owner has asked for the same output twice, or asks for one | The story quotes the requests |
| **One copy** | An output defined elsewhere gets a pointer row, never a second copy | No required-parts table outside this folder repeats one here |
| **Owner approves** | Status changes to Approved only on the owner's own words or decision card, linked | The Status line links the approval |
| **Homes follow** | When an entry changes, the tools that make that output (prompts, skills) are updated in the same PR or a linked story | The Variants table links each home |

## 5. Decisions and next steps

- **Decided:** schemas live in `standards/schemas/`, one file per output (19 Dec 2026, [PLAT-233](https://github.com/GemsForge/platform/issues/233), owner's request).
- **To do:** the owner approves or edits the recap and status update entries.
- **To do:** once the recap entry is approved, align the work recap prompt, the session-wrap skill and the daily Project status recap with it.
