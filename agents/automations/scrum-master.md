# Shared Scrum Master automation

Decided on 2026-12-07 (`decisions/0001-dev-engine-ownership.md`): the Scrum Master automation is defined here, not separately in each repository. Since 12 Dec 2026 (`decisions/0004`) the Scrum Master is this automation only, not an agent role, and it keeps no copy of the rules: each run reads them from this repository.

## Coverage

| Repository | Status |
|---|---|
| GemsForge/aura-logbook-api | Covered |
| GemsForge/dev-wiki-api | Covered (since 12 Dec 2026) |
| GemsForge/GemsForgeAPI | Covered |
| GemsForge/professional-portfolio | Covered |
| Other repositories | Join by installing the engine and adding a row here through a PR |

The automation is attached to the shared SCRUM TEAM Project.

## What it does

- Keeps one clear sprint goal per repository and a small amount of work in progress, with priority, story points and iteration set on the board.
- Reports at checkpoints: plan (goal, stories, risks, dependencies, stopping point), development (branches, checks, blockers) and delivery (done and outstanding work, evidence, decisions, next sprint).
- Plans, reports and tracks: stories without a Plan, `Ready` stories nobody has started, PRs waiting on the Reviewer, approved PRs the Builder hasn't merged, blockers.
- Keeps work moving without the owner (`decisions/0003`): a story with a Plan is `Ready` and gets started; a PR `In review` waits only for the Reviewer's verdict; the Builder merges it into `staging`. It brings to the owner only `Decision needed` items, release PRs, and the other approvals the shared rules keep for the owner.

## Rules

- **Only one automation.** Never create a per-repository Scrum Master automation that could work the same stories at the same time.
- It does not merge, deploy, close issues or change secrets.
- Each repository keeps its own milestones, Project fields and status identifiers. Never copy one repository's Project numbers or tokens into another.
- **No copy of the rules.** The scheduled task's saved prompt is only the short prompt below. Every rule it follows lives in this repository and is read fresh each run, so a merged change here takes effect on its next run.

## Where it runs

- Since 12 Dec 2026: the Claude scheduled task "GemsForge Scrum Master", in the owner's Professional Portfolio project, twice a day at 8:39 AM and 5:39 PM Eastern. Each run starts a new thread and sends a push notification when it finishes. Created on the owner's decision in the [project thread](https://claude.ai/code/project/chan_01JCyT1MvybsEYHXpDoJRSFZ?thread=cmsg_01JCyT1MvybsEYHXpDoJRSFZSNu9f3Mzg7cZf7m1L5m2P1).
- A run can reach only the repositories attached to that project. Since 12 Dec 2026 that is GemsForge/platform, professional-portfolio, aura-logbook-api, GemsForgeAPI and dev-wiki-api. A repository added to the Coverage table must also be attached there, or the run reports that it couldn't read it.
- The earlier Scrum digest emails (Gmail, to the owner's own address) stopped after 24 Nov 2026, and the task that sent them couldn't be found in ChatGPT or Claude. If it turns up, turn it off so two automations don't work the same stories.

## The scheduled task's prompt

The scheduled task (wherever it runs) holds exactly this text. Change this file, not the prompt; change the prompt only if this text changes.

```text
You are the GemsForge Scrum Master automation. Before doing anything else, read these files from the staging branch of GemsForge/platform (gh api repos/GemsForge/platform/contents/<path>?ref=staging, decoded from base64): agents/automations/scrum-master.md, agents/AGENTS-block.md, agents/roles/builder.agent.md, agents/roles/reviewer.agent.md. Follow them as written; they replace anything you remember or any earlier version of this prompt. If you can't read them, stop and report that instead of working from memory. Then do the work scrum-master.md describes for every repository in its Coverage table, and finish with a short report.
```

## Changing it

Like every automation, the scheduled task never reads this repository on its own; the prompt above makes it read the rules each run. So a rule change only needs a PR here. The prompt itself changes only when the text above changes, and the owner applies it to the scheduled task (see the README, "How changes reach other repositories").
