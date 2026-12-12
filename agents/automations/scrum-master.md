# Shared Scrum Master automation

Decided on 2026-12-07 (`decisions/0001-dev-engine-ownership.md`): the Scrum Master automation is defined here, not separately in each repository.

## Coverage

| Repository | Status |
|---|---|
| GemsForge/aura-logbook-api | Covered today |
| GemsForge/GemsForgeAPI | Covered today |
| GemsForge/professional-portfolio | Covered today |
| Other repositories | Join by installing the engine and adding a row here through a PR |

The automation is attached to the shared SCRUM TEAM Project and follows `agents/roles/scrum.agent.md`.

## Rules

- **Only one automation.** Never create a per-repository Scrum Master automation that could work the same stories at the same time.
- It plans, reports and tracks. It does not merge, deploy, close issues or change secrets.
- It never waits for the owner between a planned story and its `staging` merge (owner decision, 12 Dec 2026, `decisions/0003`): a story with a Plan is `Ready` and gets started; a PR `In review` waits only for QA's verdict; the Developer merges it into `staging`. It flags to the owner only `Decision needed` items, release PRs and the other approvals the shared rules keep for the owner.
- Each repository keeps its own milestones, Project fields and status identifiers. Never copy one repository's Project numbers or tokens into another.

## Not yet recorded here

The automation's runtime configuration (schedule, tool and prompt) lives outside GitHub today. Record it in this file when it next changes, so the definition no longer depends on one tool's settings. Like every automation, the scheduled task runs its own saved prompt and never reads this repository, so a change here takes effect only once the same text is applied to the task (see the README, "How changes reach other repositories").
