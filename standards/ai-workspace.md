# AI workspace

How GemsForge sets up its workspace so that any AI tool (Claude, Claude Code, Codex or the next one) can do good work with little supervision. Written 12 December 2026 from the review in "A realistic AI Scrum team" (Drive › 06 Development 🛠️ › 01 Development Utility 🧰 › 02 GemsForge Dev Engine ⚙️).

## The philosophy: Earned structure

**The short answer:** the workspace starts as plain chat and gains structure only when a need has proved it is real. Then that structure lives in files every tool can read, and machines enforce the parts that must never slip. Approved by the owner on 18 Dec 2026 ([platform#192](https://github.com/GemsForge/platform/issues/192), `decisions/0015`).

**Five principles:**

| Principle | What it means | Example |
|---|---|---|
| **1. Files, not memory** | Nothing important lives only in a chat or in AI memory (the one rule below) | A decision made in chat is written to `decisions/` in the same session |
| **2. Earn it by repeating it** | A task stays a chat prompt until it repeats. Then pick the smallest tool that fits, by asking the decision path's questions (below) in order | The third hand-written release note becomes a skill, not a new agent |
| **3. One copy, every tool** | Each rule and skill has one home that Claude, Codex, Copilot and Gemini can all read. Copies are tracked, never hand-edited | A skill lives in `skills/` here; the installer copies it into each repository |
| **4. Machines guard the must-nevers** | A rule that must never be skipped becomes a hook or workflow, not a louder sentence | "Never push to `master`" is a branch policy, not a bolded line |
| **5. Fresh eyes, and retire one to add one** | Nothing reviews its own work. Every new tool replaces or justifies itself against an old one | A new automation retires the manual checklist it replaces |

**What it rules out:** structure added "just in case", rules that live in one tool only, and long rules pasted into prompts.

## The one rule

**Nothing important lives only in a chat or in AI memory.** Other tools and future sessions can't see those. If an agent, a scheduled task or a future you will need it, it goes in a file that the work reads.

AI memory and chat history help an agent find things faster. They are never the only copy, and never the authority.

## The layers

Every efficient AI workspace has these layers. Each has exactly one home.

| Layer | What it holds | Home at GemsForge | Who reads it |
|---|---|---|---|
| Shared rules | How every repository and agent works: stories, branches, approvals, privacy | `agents/AGENTS-block.md` here, installed into each repository's `AGENTS.md` | Every coding agent, at the start of every session |
| Local facts | One repository's stack, commands, environments, owners | The project section of that repository's `AGENTS.md` | Agents working in that repository |
| Standards | Definition of done, testing, accessibility, security, Git and release, this file, and the schema dictionary (`standards/schemas/`: what each named output, such as a recap, must contain) | `standards/` here | Agents and people, when a rule points to them |
| Decisions | Why a shared choice was made, and what it replaced | `decisions/` here | Anyone changing that choice |
| Procedures | Repeated, multi-step tasks (refine a story, verify a UI, set up a board) | Skills in `skills/` here, copied into each repository's `.claude/skills/` (Claude Code) and `.agents/skills/` (Codex) | Agents, when the task matches |
| Automation instructions | What a scheduled task does each run | `agents/automations/<name>.prompt.md` here | The scheduled task, through a one-line pointer prompt |
| The work | What to build and why | GitHub issues: the owner's Story and Outcome, then the agent's Plan | Agents and the board |
| Enforcement | Rules that must never be skipped: branch names, commit format, labels, board status | Reusable workflows in GemsForge/.github `@v1` | GitHub, on every event |
| Brand | Colours, type, voice, templates | The Google Doc [BRAND](https://docs.google.com/document/d/1IltdRiHmGQZbzRMXBiH0Hfmc56eP2eb7fiTCk2Jka5I/edit) and the template library in Drive › 04 Brand and Templates 🎨 › 02 GemsForge Templates 📄 | Business skills and document work |
| Tool setup | Which connectors each tool has, cloud environments, and which actions still ask a person first | Each tool's own settings (see "Permissions" below) | That tool |

Business knowledge, client delivery and personal notes are outside this standard.

## The workspace schema

**What this is:** the 11 slots every good AI workspace fills, in 5 branches. A workspace is any place agents work, such as a computer, a repository or a client project. Rate each slot **good**, **weak** or **empty** with its check, and the empty and weak slots say what to build next (decided 18 Dec 2026, `decisions/0015`).

**The schema at a glance:**

```mermaid
flowchart LR
  W["AI workspace"] --> F["Foundation: what it is"]
  W --> C["Capabilities: what it can do"]
  W --> X["Control: how it stays safe"]
  W --> S["Scale: work beyond one session"]
  W --> N["Continuity: what carries over"]
  F --> s1["1 Purpose · Rules"]
  F --> s2["2 Standing rules · Rules"]
  C --> s3["3 Procedures · Skills"]
  C --> s4["4 Access · Connectors"]
  X --> s5["5 Boundary · Settings"]
  X --> s6["6 Guardrails · Hooks"]
  X --> s7["7 Roles and review · Subagents"]
  S --> s8["8 Multi-stage work · Workflows"]
  S --> s9["9 Unattended work · Automations"]
  N --> s10["10 Records and memory · Files"]
  N --> s11["11 Sync and live copy · Plugins and settings scopes"]
```

**Caption:** each slot names the tool type that usually fills it.

**The slots and their checks:**

| Slot | Tool type | Pass when | Check |
|---|---|---|---|
| **1. Purpose** | Rules | A one-sentence purpose names which work, brands and clients belong here | Could a brand-new agent say what this workspace is for? |
| **2. Standing rules** | Rules | Fits on one screen, no procedures; one copy every tool reads | Is any rule longer than three lines? Move it to a skill |
| **3. Procedures** | Skills | Each skill has a trigger description, a layer, 2–3 test prompts and its scripts inside it; none installed twice. The `new-skill` skill makes one this way | Is any task done three times by hand without a skill, or any step repeated identically without a script? |
| **4. Access** | Connectors | Least access the work needs; unused connectors removed | Is every connector used by at least one skill or task? |
| **5. Boundary** | Settings | The data boundary is written down, and sandbox, permission rules and content exclusions match it; owner approvals still stop | Could a new agent reach off-limits data or skip an approval? |
| **6. Guardrails** | Hooks | Every must-never has an enforcer (hook or CI), approved in each tool | Can you name what stops each must-never? |
| **7. Roles and review** | Subagents | The builder never reviews its own work | Was every change reviewed by something other than the session that made it? |
| **8. Multi-stage work** | Workflows | Used only where the structure matters, with the cost known first | Could one subagent do this instead? |
| **9. Unattended work** | Automations | The saved prompt is one line pointing to a file; where it runs is known | Can you name what starts it, what it reads and writes, and where it runs? |
| **10. Records and memory** | Files | Decisions are logged with what, why and date | Can a new session find last week's decisions without you? |
| **11. Sync and live copy** | Plugins and settings scopes | One source for every rule, skill and setting; a change is done when every live copy has it. On a computer, `scripts/workspace-sync.mjs` installs the skills by machine profile | Does a doctor run show no drift from the source? |

**Example:** a repository with an `AGENTS.md`, three skills and no hooks rates slot 6 **empty**. Its next story adds a hook that blocks pushes to `master`, and slot 6 becomes **good**.

### Which tool type for a need

**How to use it:** ask in order; the first yes wins.

```mermaid
flowchart TD
  q1{"Applies to every task?"} -->|yes| t1["Rules"]
  q1 -->|no| q2{"A fixed limit on what it may touch or do?"}
  q2 -->|yes| t2["Settings"]
  q2 -->|no| q3{"Must never be skipped?"}
  q3 -->|yes| t3["Hook"]
  q3 -->|no| q4{"Repeatable and needs judgment?"}
  q4 -->|yes| t4["Skill, with scripts for its mechanical steps"]
  q4 -->|no| q5{"Needs fresh eyes or isolation?"}
  q5 -->|yes| t5["Subagent"]
  q5 -->|no| q6{"Several stages in a fixed pattern?"}
  q6 -->|yes| t6["Workflow"]
  q6 -->|no| q7{"Runs without you there?"}
  q7 -->|yes| t7["Automation"]
  q7 -->|no| q8{"Needs another system's data?"}
  q8 -->|yes| t8["Connector"]
  q8 -->|no| t9["Keep it a chat prompt until it repeats"]
```

**Caption:** a script isn't its own answer; it is the mechanical part of a skill or hook.

**Example:** "Check the label on every PR" doesn't apply to every task and sets no fixed limit, but it must never be skipped, so it stops at question 3 and becomes a hook or workflow check, not a line in `AGENTS.md`.

### Where each vendor documents it

**What this is:** the official docs for each slot, checked on 18 Dec 2026. Vendor docs move often, so re-check a link before relying on it.

| Slot | Claude | OpenAI Codex | GitHub Copilot | Google Gemini |
|---|---|---|---|---|
| **1. Purpose** | [Projects](https://support.claude.com/en/articles/9517075-what-are-projects) | [AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md) | [Repository instructions](https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions) | [GEMINI.md](https://geminicli.com/docs/cli/gemini-md/) |
| **2. Standing rules** | [CLAUDE.md and memory](https://code.claude.com/docs/en/memory) | [AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md) | [Repository instructions](https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions) | [GEMINI.md](https://geminicli.com/docs/cli/gemini-md/) |
| **3. Procedures** | [Skills](https://code.claude.com/docs/en/skills)<br>[Skills with scripts](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) | [Build skills](https://learn.chatgpt.com/docs/build-skills) | [Agent skills](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills)<br>[Agent setup steps](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/customize-the-agent-environment) | [Agent skills](https://geminicli.com/docs/cli/skills/)<br>[Custom commands](https://geminicli.com/docs/cli/custom-commands/) |
| **4. Access** | [MCP](https://code.claude.com/docs/en/mcp) | [MCP](https://learn.chatgpt.com/docs/extend/mcp) | [MCP for the agent](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/extend-coding-agent-with-mcp) | [MCP servers](https://geminicli.com/docs/tools/mcp-server/) |
| **5. Boundary** | [Security](https://code.claude.com/docs/en/security)<br>[Permissions](https://code.claude.com/docs/en/permissions) | [Sandbox](https://learn.chatgpt.com/docs/sandboxing)<br>[Approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security) | [Content exclusion](https://docs.github.com/en/copilot/how-tos/configure-content-exclusion/exclude-content-from-copilot)<br>[Agent firewall](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/customize-the-agent-firewall) | [Trusted folders](https://geminicli.com/docs/cli/trusted-folders/)<br>[Sandboxing](https://geminicli.com/docs/cli/sandbox/)<br>[Policy engine](https://geminicli.com/docs/reference/policy-engine/) |
| **6. Guardrails** | [Hooks](https://code.claude.com/docs/en/hooks-guide) | [Hooks](https://learn.chatgpt.com/docs/hooks) | [Hooks](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-hooks) | [Hooks](https://geminicli.com/docs/hooks/) |
| **7. Roles and review** | [Subagents](https://code.claude.com/docs/en/sub-agents) | [Subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents)<br>[Code review](https://learn.chatgpt.com/docs/code-review) | [Custom agents](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-custom-agents)<br>[Code review](https://docs.github.com/en/copilot/concepts/agents/code-review) | [Subagents](https://geminicli.com/docs/core/subagents/)<br>[Code Assist PR review](https://docs.cloud.google.com/gemini/docs/code-review/review-repo-code) |
| **8. Multi-stage work** | [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)<br>[Agent teams](https://code.claude.com/docs/en/agent-teams) | [Agents SDK orchestration](https://openai.github.io/openai-agents-python/multi_agent/)<br>[Handoffs](https://openai.github.io/openai-agents-python/handoffs/) | [Custom agents and handoffs (VS Code)](https://code.visualstudio.com/docs/copilot/customization/custom-agents) | [ADK workflow agents](https://adk.dev/agents/workflow-agents/) |
| **9. Unattended work** | [Headless runs](https://code.claude.com/docs/en/headless)<br>[Scheduled tasks](https://code.claude.com/docs/en/routines) | [Non-interactive mode](https://learn.chatgpt.com/docs/non-interactive-mode)<br>[GitHub Action](https://learn.chatgpt.com/docs/github-action) | [Assign a task to Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/use-copilot-agents/kick-off-a-task) | [Headless mode](https://geminicli.com/docs/cli/headless/)<br>[GitHub Action](https://github.com/google-github-actions/run-gemini-cli) |
| **10. Records and memory** | [Memory](https://code.claude.com/docs/en/memory) | [Memories](https://learn.chatgpt.com/docs/customization/memories) | [Copilot Memory](https://docs.github.com/en/copilot/concepts/agents/copilot-memory) | [Memory management](https://geminicli.com/docs/cli/tutorials/memory-management/) |
| **11. Sync and live copy** | [Settings scopes](https://code.claude.com/docs/en/settings)<br>[Plugins](https://code.claude.com/docs/en/plugins) | [Config basics](https://learn.chatgpt.com/docs/config-file/config-basic) | [Organization instructions](https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-organization-instructions) | [Configuration](https://geminicli.com/docs/reference/configuration/)<br>[Extensions](https://geminicli.com/docs/extensions/) |

**Watch for:**
- **Codex docs moved** from developers.openai.com to learn.chatgpt.com.
- **Copilot renamed** its coding agent "Copilot cloud agent", and some addresses are changing to match.
- **Gemini CLI** says Antigravity CLI replaced it on 18 June 2026, so its pages may be legacy.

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
| **Where a task ends** | A project thread stays open and carries the PR through review and merge | The task ends when the PR opens | The scheduled PR finisher reviews in a new session and merges after the owner's yes (`decisions/0013`, `decisions/0018`) |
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
| **Google Drive, Docs, Sheets** | Create an OAuth client for an AI agent in a Google Cloud project, enable the Drive, Docs and Sheets MCP services, then add `drivemcp`, `docsmcp` and `sheetsmcp` (`https://<name>.googleapis.com/mcp/v1`) to `~/.codex/config.toml` with that client ID and run `codex mcp login` for each | Copying the Notes template and editing Docs and Sheets, as the `docs` skill expects |
| **Skills outside a repository** | Run `node scripts/workspace-sync.mjs --profile <personal or work> --write` from a platform checkout; it fills `~/.agents/skills/` and `~/.claude/skills/` (#200) | The same skills when Codex runs in a folder that isn't a GemsForge repository |
| **Without connectors** | Nothing to set up | The `docs` skill falls back to a styled `.docx` the owner uploads; Codex says it couldn't update the live document |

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

**Start with the schema:** rate each of the 11 slots in "The workspace schema" with its check. A workspace meets this standard when no slot is **empty** and the weak ones have a story.

**Then these GemsForge checks:**

- **New-session test:** could a brand-new agent session do a typical story using only the repository, the issue and the skills?
- **Owner time:** did the owner's review time go down this month?
- **Tool gaps:** is every row in "Claude Code and Codex: closing the gaps" closed for each tool in use, including the one-time Codex hook approval per repository?
