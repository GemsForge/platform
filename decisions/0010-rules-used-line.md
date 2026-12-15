# 0010. Reports and PRs name the rules an agent used

- Status: Accepted
- Date: 2026-12-13
- Decided by: the founder, in the GemsForge LLC project ([thread "Make the AI Workspace dashboard update live"](https://claude.ai/code/project/chan_01646MSAErh5e75ABpLum2Sm?thread=cmsg_01646MSAErh5e75ABpLum2SmWtoFCVdaH75u9JJFQqR81W)), 13 Dec 2026, 10:51 PM ET: "Approved", in reply to the proposal for a "Rules used" line and a Claude Code hook.
- Story: #118. Builds on 0004 (three roles) and the AI Workspace dashboard.

## Context

- **Nothing recorded which rules were used:** the AI Workspace dashboard can count stories, plans and QA verdicts, but not whether an agent read its role file or loaded a skill.
- **Claude and Codex look the same:** every PR is under the owner's login, so the dashboard can't tell which tool did the work.

## Decision

- **One line per report:** every delivery report and story PR body ends with `Rules used: block <version> · role <name> · skills <names> · agent <tool>`, plus `· standards <names>` when any were read.
- **Claude Code logs it by hook:** the installer adds a `PostToolUse` hook on `Skill` and `Read` that logs role files, skills and standards to `.git/gemsforge/rules-used/<session>.json` (never committed). `node .claude/hooks/rules-used.mjs report` prints the line.
- **Other tools write it by hand:** Codex has no hooks, so it writes the line from the files it opened, with `agent Codex`.
- **Update, 15 Dec 2026 (#138):** Codex does support hooks. The installer now also writes `.codex/hooks.json`, a `PostToolUse` hook on its shell tool that runs the same script with `record --agent Codex`. The owner trusts each repository's hooks once in Codex (Settings › Hooks or `/hooks`). Hand-written lines stay the fallback for other tools, or when the hook isn't trusted yet.
- **#152, fingerprint (15 Dec 2026):** Codex's approval covered the hook's command but not the script it runs, so a changed script would have run unasked. The owner asked for a fix ("Fix this"). The command now carries the script's SHA-256: a script that doesn't match isn't run, and a new fingerprint makes Codex ask again.
- **#152, fewer approvals (15 Dec 2026):** the installed script's note no longer names a version, so a rules release alone needs no new approval.
- **#152, own session (15 Dec 2026):** `report` prints the running session's log. When the hook didn't run, the line comes out empty and the agent writes it, instead of copying another session's line.
- **The Reviewer checks it:** a story PR body without the line is a P1 finding.

**Example:** `Rules used: block v0.17.0 · role builder · skills refine-story, verify-ui · standards testing · agent Claude Code`

## Consequences

- **The dashboard can count it:** its refresh script reads the line from merged PRs to show skill use and Claude vs Codex.
- **Hand-written lines are self-reported:** a hand-written line is only as true as the agent's report. A hook line (Claude Code, and Codex since #138) is recorded, not recalled.
- **Codex shell reads are seen since #138:** the Codex hook scans shell commands (`Bash`, `shell`, `exec_command`) for role files, `skills/<name>/SKILL.md` and `standards/<name>.md`, so a file Codex opens with `cat` or `sed` counts. A command that only names such a path (for example `git add`) counts too. Claude Code's hook still matches `Skill` and `Read` only, so its shell reads aren't seen.
- **Claude Code has no such check:** it runs the repository's hook script without a per-hook approval, so the fingerprint protects Codex only.
- **Rollout needs install PRs:** repositories get the hook and rule when the installer runs there and that PR merges.
