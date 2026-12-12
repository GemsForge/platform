# 0004. Three roles: Builder, Reviewer, Owner

- Status: Accepted
- Date: 2026-12-12
- Decided by: the founder, in the Professional Portfolio project ([project thread](https://claude.ai/code/project/chan_01JCyT1MvybsEYHXpDoJRSFZ?thread=cmsg_01JCyT1MvybsEYHXpDoJRSFZSNu9f3Mzg7cZf7m1L5m2P1)): "Yeah, I wanna slim down the rolls. Just show me how we're gonna do it how you're gonna do it or how you did it. The Scrum Master task should not operate like that."
- Story: #57. Source: the "Three roles instead of six" recommendation in `standards/ai-workspace.md` (12 Dec 2026 review). Builds on `decisions/0003`.

## Context

Six role files (Business Analyst, Scrum Master, GitHub Steward, Developer, UX Designer, QA Engineer) were installed into every repository. In practice one agent session did the analyst, design, development and steward work in sequence, so the split added handoffs without adding a check. The only role that is a real check is QA. The Scrum Master automation also ran from its own saved prompt, which drifted from the shared rules (it didn't know about `decisions/0003`).

## Decision

| Former role | Now |
|---|---|
| Business Analyst, UX Designer, Developer, GitHub Steward | **Builder** (`agents/roles/builder.agent.md`) |
| QA Engineer | **Reviewer** (`agents/roles/reviewer.agent.md`); still called QA or QA-PP, and still records the `QA-PP:` verdict line the sync workflow reads |
| Scrum Master | No role. The one Scrum Master automation (`agents/automations/scrum-master.md`) |
| (the owner) | **Owner**: decisions, `staging` review, releases, deploys, secrets |

- The Reviewer never merges and reviews in a separate session where it can. The Builder merges into `staging` once the Reviewer approves and CI is green (`decisions/0003`).
- The Scrum Master task keeps no copy of the rules: its saved prompt only tells it to read the platform rules from `staging` each run.

## Consequences

- The installer ships two role files and deletes the six retired ones from `.github/agents/` where they still carry the managed note (shared block v0.7.0).
- Each repository picks this up when `scripts/install.mjs` runs there and that PR merges. Repositories whose own `AGENTS.md` project section names Developer, QA or other old roles update that section in the same PR.
- The owner replaces the Scrum Master task's saved prompt once with the prompt in `agents/automations/scrum-master.md`. After that, rule changes need only a PR here.
- Supersedes nothing; `decisions/0003` still holds, with Builder for Developer and Reviewer for QA.
