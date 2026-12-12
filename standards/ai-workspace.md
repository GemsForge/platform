# AI workspace

How GemsForge sets up its workspace so that any AI tool (Claude, Claude Code, Codex or the next one) can do good work with little supervision. Written 12 December 2026 from the review in "A realistic AI Scrum team" (Drive: Development Utility > GemsForge Dev Engine).

## The one rule

**Nothing important lives only in a chat or in AI memory.** Other tools and future sessions can't see those. If an agent, a scheduled task or a future you will need it, it goes in a file that the work reads.

AI memory and chat history help an agent find things faster. They are never the only copy, and never the authority.

## The layers

Every efficient AI workspace has these layers. Each has exactly one home.

| Layer | What it holds | Home at GemsForge | Who reads it |
|---|---|---|---|
| Shared rules | How every repository and agent works: stories, branches, approvals, privacy | `agents/AGENTS-block.md` here, installed into each repository's `AGENTS.md` | Every coding agent, at the start of every session |
| Local facts | One repository's stack, commands, environments, owners | The project section of that repository's `AGENTS.md` | Agents working in that repository |
| Standards | Definition of done, testing, accessibility, security, Git and release, this file | `standards/` here | Agents and people, when a rule points to them |
| Decisions | Why a shared choice was made, and what it replaced | `decisions/` here | Anyone changing that choice |
| Procedures | Repeated, multi-step tasks (refine a story, verify a UI, set up a board) | Skills in `skills/` here, copied into each repository's `.claude/skills/` | Agents, when the task matches |
| Automation instructions | What a scheduled task does each run | `agents/automations/<name>.prompt.md` here | The scheduled task, through a one-line pointer prompt |
| The work | What to build and why | GitHub issues: the owner's Story and Outcome, then the agent's Plan | Agents and the board |
| Enforcement | Rules that must never be skipped: branch names, commit format, labels, board status | Reusable workflows in GemsForge/.github `@v1` | GitHub, on every event |
| Brand | Colours, type, voice, templates | `BRAND.md` and the template library in Drive (GemsForge Templates) | Business skills and document work |
| Tool setup | Which connectors and permissions each tool has, cloud environments | Each tool's own settings | That tool |

Business knowledge, client delivery and personal notes are outside this standard.

## How a change reaches the live copy

A file being right in this repository is not enough. Most layers above are **copies**. A change is done only when it has reached every live copy, and the PR or delivery report says which copies were updated and which were not. See the README, "How changes reach other repositories".

Prefer setups that read the source directly:
- Scheduled tasks: the saved prompt is one line, "Read `agents/automations/<name>.prompt.md` from GemsForge/platform and follow it." Cloud tasks clone the repository each run, so they read the current file. A task on the owner's Mac reads the local clone, which must be pulled first.
- Policy: in reusable workflows, which run live from `@v1`, not in instructions an agent might skip.

## Do

- **Write the intent yourself.** The owner writes Story and Outcome; the agent writes the Plan.
- **Give every PR a separate review.** A fresh review session or a different tool, plus tests. Never the session that built it.
- **Let machines enforce the rules.** If a rule can be a workflow check, make it one.
- **Keep one copy of each rule** and point to it. Copies drift.
- **Record how each new piece connects** when you add it: what starts it, what it reads, what it writes, where the live copy runs, and whether a merge here reaches it.
- **Audit before you add.** Extend an existing rule, skill, template or workflow before making a new one.
- **Measure the owner's time.** Hours spent reviewing and approving say more than the number of PRs.

## Don't

- **Don't give one AI several job titles** and count them as separate checks. Same model, same blind spots.
- **Don't copy human Scrum ceremonies for agents.** Standups, story points and sprint meetings solve a people problem a solo founder doesn't have.
- **Don't paste long rules into prompts, chats or AI memory.** Point to the file.
- **Don't assume a merge reached the live copy.** Check it.
- **Don't add a tool, role or automation without retiring one.** Every addition is something else to supervise.
- **Don't run two agents on the same story at once.**
- **Don't measure success by PR count.**

## Proposed, on trial (December 2026)

These are recommendations from the 12 December review. They become rules here only when the owner decides, through a PR that moves them up into the sections above.

- Three roles instead of six: Builder (Claude Code), Reviewer (an automatic Claude review session plus CI; Codex optional later), Owner.
- At most 3 open PRs per repository; one daily review window.
- Small story PRs merge into `staging` once CI is green and the review found nothing serious. Anything into `master`, deploys, secrets, money and client-facing work still need the owner.
- A GemsForge/.github workflow that removes AI footers from issues, PRs and comments.

## Self-check

A workspace meets this standard when the answer to each question is yes.

1. Could a brand-new agent session do a typical story using only the repository, the issue and the skills?
2. Does each rule have exactly one home, with other places pointing to it?
3. Does every scheduled task read its instructions from a file?
4. Is every "must never skip" rule enforced by a workflow?
5. Does every PR get a review from something other than the session that built it?
6. Can the owner say, for each automation, what starts it, what it reads and writes, and where it runs?
7. Did the owner's review time go down this month?
