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
| Procedures | Repeated, multi-step tasks (refine a story, verify a UI, set up a board) | Skills in `skills/` here, copied into each repository's `.claude/skills/` (Claude Code) and `.agents/skills/` (Codex) | Agents, when the task matches |
| Automation instructions | What a scheduled task does each run | `agents/automations/<name>.prompt.md` here | The scheduled task, through a one-line pointer prompt |
| The work | What to build and why | GitHub issues: the owner's Story and Outcome, then the agent's Plan | Agents and the board |
| Enforcement | Rules that must never be skipped: branch names, commit format, labels, board status | Reusable workflows in GemsForge/.github `@v1` | GitHub, on every event |
| Brand | Colours, type, voice, templates | The Google Doc [BRAND](https://docs.google.com/document/d/1IltdRiHmGQZbzRMXBiH0Hfmc56eP2eb7fiTCk2Jka5I/edit) and the template library in Drive (GemsForge Templates) | Business skills and document work |
| Tool setup | Which connectors each tool has, cloud environments, and which actions still ask a person first | Each tool's own settings (see "Permissions" below) | That tool |

Business knowledge, client delivery and personal notes are outside this standard.

## Where each tool reads its instructions

**Short version: rules go in the repository's `AGENTS.md`. Codex and Claude Code both read it, on the laptop and in the cloud. No global file is needed.** (Checked against each tool's docs on 12 December 2026: [Codex](https://learn.chatgpt.com/docs/agent-configuration/agents-md), [Claude Code](https://code.claude.com/docs/en/memory).)

| Tool | Every repository (shared rules) | One repository (local facts) | Just you, on one machine (optional) |
|---|---|---|---|
| Codex | The GemsForge block in that repository's `AGENTS.md` | The project section of the same `AGENTS.md` | `~/.codex/AGENTS.md` |
| Claude Code | The same `AGENTS.md`, loaded by the repository's `CLAUDE.md` | The same `AGENTS.md` | `~/.claude/CLAUDE.md` |
| ChatGPT and other chat assistants | Can't read repositories: the paste-in text in `standards/style.md` §4, in Custom instructions or a ChatGPT Project | Project files uploaded to that ChatGPT Project | The same Custom instructions boxes |

- **One copy.** The shared rules live in `agents/AGENTS-block.md` here and reach each repository through the installer. Never paste them into a global file: a laptop file doesn't reach cloud sessions or scheduled tasks, and copies drift.
- **`CLAUDE.md` holds one line: `@AGENTS.md`.** That import makes Claude Code load the whole `AGENTS.md` at the start of every session. A sentence such as "See AGENTS.md." isn't enough: when a repository has a `CLAUDE.md`, Claude Code reads only that file. The installer writes the import and upgrades the old sentence.
- **Global files are for personal preferences only**, such as tone or editor habits. Nothing a cloud session, a scheduled task or another tool needs goes there.
- **Size.** Codex stops adding instruction files after 32 KiB in total, and Claude Code follows a file best when it's short. Keep `AGENTS.md` well under 32 KiB; put detail in `standards/` and point to it.

## Claude Code and Codex: closing the gaps

**Why this exists:** both tools read the same `AGENTS.md`, yet on 15 December 2026 Codex still stopped at the PR and left no "Rules used" line. Each cause was a place where the tools differ and the setup covered only Claude Code. Close each gap below instead of repeating the rules louder (owner request, 15 Dec 2026, #140).

| Where they differ | Claude Code | Codex | What closes the gap |
|---|---|---|---|
| **Instructions** | Reads `CLAUDE.md`, which imports `@AGENTS.md` | Reads `AGENTS.md` directly | `scripts/install.mjs` writes both; one copy of the rules |
| **Skills** | `.claude/skills/<name>/` | `.agents/skills/<name>/` | `scripts/install.mjs` copies every skill into both folders |
| **How it opens files** | A separate Read or Skill step | Usually a shell command (`cat`, `sed`) | The Codex hook scans shell commands for role, skill and standard files; Claude Code's hook matches `Read` and `Skill` (`decisions/0010`, #138) |
| **Hooks** | `.claude/settings.json` | `.codex/hooks.json` | `scripts/install.mjs` writes both (block v0.20.0, #138) |
| **Hook trust** | Runs once the repository's settings load | Runs only in a trusted project, after the owner approves its hooks; a changed hook is skipped until approved again. The command carries the script's SHA-256, so a changed script counts as a changed hook (#152) | **Owner step:** run `codex` in the repository's folder (or use `/hooks`), once per repository and again after an install changes the hook script |
| **Starting folder** | Loads the repository's settings from the folder it opens | Loads `.codex` folders only "from the project root to the working directory", and runs hooks from the session's folder | Open Codex inside the repository. A session started in the parent folder (`~/GitRepositories`) or in a separate clone loads no approved hook, so it writes the Rules used line by hand. A worktree of an approved folder does: the PR finisher starts its workers there (#158) |
| **Where a task ends** | A project thread stays open and carries the PR through review and merge | The task ends when the PR opens | The scheduled PR finisher reviews and merges in a new session (`decisions/0013`) |
| **Code review on GitHub** | Follows `reviewer.agent.md` | Follows the `## Code Review Rules` section of the `AGENTS.md` files that cover each changed file, and flags only P0 and P1 | The shared block carries that heading in every `AGENTS.md` |
| **Scheduled runs** | Cloud tasks clone the repository each run | Desktop tasks run on the Mac, which must be on, from the local clone | Fetch before work; the finisher's preflight (`pr-finisher.prompt.md`) stops and names any missing setting |
| **No AI attribution** | `attribution` set empty in `.claude/settings.json` | No setting; commits use the owner's git identity | Both: commit as the owner, no AI trailers (shared block) |

- **The lesson:** when a rule works for one tool and not the other, look for the gap in this table before rewriting the rule. A missing file or a one-time approval is the usual cause.
- **Adding a tool:** add a column here and close each row for it before counting it as set up.

### Example

- **Symptom:** the dashboard shows "Rules used" lines for Claude Code PRs but none for Codex PRs in one repository.
- **Check the table:** the Hooks row says the installer writes `.codex/hooks.json`; the Hook trust row says Codex waits for approval.
- **Fix:** confirm the repository merged its v0.20.0 install PR, then run `codex` in that repository's folder and approve its hooks. The next Codex PR carries the line.

## Codex: connectors and skills outside a repository

**Why this exists:** inside a GemsForge repository Codex already gets the block, the roles and every shared skill from the installer. To update documents, or to use the skills outside a repository, Codex needs the setup below on the owner's machine. Added 14 Dec 2026 (platform #114); checked against [Notion's MCP guide](https://developers.notion.com/docs/get-started-with-mcp) and [Google's Workspace MCP guide](https://developers.google.com/workspace/guides/configure-mcp-servers).

| Setup | What to do | What it unlocks |
|---|---|---|
| **Notion** | Add `[mcp_servers.notion]` with `url = "https://mcp.notion.com/mcp"` to `~/.codex/config.toml`, then run `codex mcp login notion` | Reading and updating Notion pages, the Doc Catalog and the page criteria |
| **Google Drive, Docs, Sheets** | Create an OAuth client for an AI agent in a Google Cloud project, enable the Drive, Docs and Sheets MCP services, then add `drivemcp`, `docsmcp` and `sheetsmcp` (`https://<name>.googleapis.com/mcp/v1`) to `~/.codex/config.toml` with that client ID and run `codex mcp login` for each | Copying the Notes template and editing Docs and Sheets, as the `gemsforge-docs` skill expects |
| **Skills outside a repository** | Copy `skills/*` from this repository into `~/.agents/skills/` | The same skills when Codex runs in a folder that isn't a GemsForge repository |
| **Without connectors** | Nothing to set up | The `gemsforge-docs` skill falls back to a styled `.docx` the owner uploads; Codex says it couldn't update the live document |

**Never in these files:** client secrets or tokens. OAuth sign-in stores them in Codex, not in `config.toml`, and none of it goes into a repository.

### Example

- **Request to Codex:** "Mark the ChatGPT setup doc as reviewed today."
- **With the Notion server set up:** Codex finds the row in the Doc Catalog and sets Last reviewed to today.
- **Without it:** Codex replies that it can't reach Notion and names the row and field for the owner to change.

## How a change reaches the live copy

A file being right in this repository is not enough. Most layers above are **copies**. A change is done only when it has reached every live copy, and the PR or delivery report says which copies were updated and which were not. See the README, "How changes reach other repositories".

Prefer setups that read the source directly:
- Scheduled tasks: the saved prompt is one line, "Read `agents/automations/<name>.prompt.md` from GemsForge/platform and follow it." Cloud tasks clone the repository each run, so they read the current file. A task on the owner's Mac reads the local clone, which must be pulled first.
- Policy: in reusable workflows, which run live from `@v1`, not in instructions an agent might skip.

## Permissions: what still asks first

A tool's permission settings decide which actions run on their own and which stop for a person. Set them so the routine work in the shared rules runs without prompts, and only the approvals the rules keep for the owner still stop.

- **Cloud sessions** (Claude Code on the web, cloud scheduled tasks): mostly handled by the environment. Nothing to set day to day.
- **Claude Code on the owner's Mac**: the permission mode is under Settings, then Claude Code, then permission mode. Specific commands are allowed in `~/.claude/settings.json` under `permissions.allow`. Since 12 December 2026 that list includes `Bash(gh issue create:*)`, `Bash(gh issue edit:*)`, `Bash(gh pr create:*)` and `Bash(gh pr edit:*)`, so agents create and edit stories and PRs without asking. Change this only if work moves back to the Mac.
- **Computer use on the Mac** needs the Claude desktop app itself (not the `claude` command-line tool) in System Settings, Privacy & Security, Screen & System Audio Recording, and Claude restarted afterwards. It can't reach windows while a full-screen app is in front.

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

## Decided (12 December 2026)

The owner decided these on 12 December 2026. The rules themselves live in the shared rules and roles (`agents/AGENTS-block.md`, `agents/roles/`, issues #49, #55, #57); this list points to them.

- Agents write the stories themselves, plan them, mark them `Ready`, start them without waiting, build, check standards, open the PR, and the Builder merges it into `staging` without asking once the Reviewer has approved and CI is green (`decisions/0003`).
- Three roles instead of six: Builder, Reviewer (formerly QA) and Owner. The Scrum Master is an automation that reads the platform rules each run, not a role (`decisions/0004`).
- The Reviewer fixes small issues itself (docs, small CSS, added tests) on the PR branch, retests and approves its own fix. Bigger issues go back to the builder.
- The owner reviews `staging` live and approves every release into `main` or `master`. Deploys, secrets, money and client-facing work still need the owner.
- Agents ask the owner only when a story is unclear (goal, scope or acceptance), as a `Decision needed` item in its Plan; otherwise they plan and start without waiting (`decisions/0006`).
- Work runs in cloud sessions first; the Mac is not needed day to day. Cloud GitHub writes carry an AI footer for now; GemsForge/.github #23 removes them nightly.

## Proposed, on trial (December 2026)

Still recommendations from the 12 December review. They become rules here only when the owner decides, through a PR that moves them up.

- At most 3 open PRs per repository; one daily review window.

## Self-check

A workspace meets this standard when the answer to each question is yes.

1. Could a brand-new agent session do a typical story using only the repository, the issue and the skills?
2. Does each rule have exactly one home, with other places pointing to it?
3. Does every scheduled task read its instructions from a file?
4. Is every "must never skip" rule enforced by a workflow?
5. Does every PR get a review from something other than the session that built it?
6. Can the owner say, for each automation, what starts it, what it reads and writes, and where it runs?
7. Did the owner's review time go down this month?
8. Is every row in "Claude Code and Codex: closing the gaps" closed for each tool in use, including the one-time Codex hook approval per repository?
