# 0003. No owner sign-off between a planned story and its staging merge

- Status: Accepted
- Date: 2026-12-12
- Decided by: the founder, in the Professional Portfolio project ([project thread](https://claude.ai/code/project/chan_01JCyT1MvybsEYHXpDoJRSFZ?thread=cmsg_01JCyT1MvybsEYHXpDoJRSFZSNu9f3Mzg7cZf7m1L5m2P1)): "I don't want the approval requirements. The work should have been moved to starting by time I woke up." "We agreed to maintain the QA role, right?" "You don't need a human sign off for prs to Staging. Please change." "Make sure the shared policies know to do the same."
- Story: #55. Earlier step: #49 (agents merge QA-approved story PRs).

## Context

After #49, agents could merge QA-approved story PRs, but work still stopped for the owner before it started: `refine-story` said the owner moves a story to `Ready`, and the shared rules didn't say who merges. Stories planned overnight hadn't started by morning. GemsForge/professional-portfolio recorded the same decision locally in PR 316 (`docs/decisions/0002-autonomous-story-merges.md`).

## Decision

- A story with a Plan is `Ready`. The agent sets `Ready` itself and the Developer starts it without waiting for the owner. Only a `Decision needed` item in the Plan holds it.
- No human signs off a story PR into `staging`.
- The QA role and its gate stay: QA records an explicit verdict on every story PR, fixes small issues itself, and never merges.
- The Developer merges the story PR into `staging` with a merge commit once QA has approved and CI is green.
- Unchanged: release PRs into `master`/`main`, deploys, secrets, credentials, production data, destructive operations and shared-policy changes still need the owner. The owner reviews `staging` and sends bugs back as stories.

## Consequences

- Changed here: `agents/AGENTS-block.md` (v0.6.0), `skills/refine-story/SKILL.md`, the Developer, QA and Scrum Master roles, `agents/automations/scrum-master.md`, `standards/git-and-release.md`, `standards/ai-workspace.md`.
- Each repository picks this up only when `scripts/install.mjs` runs against it and that PR merges. The scheduled Scrum Master task picks it up only when its saved prompt is updated with the owner's approval.
