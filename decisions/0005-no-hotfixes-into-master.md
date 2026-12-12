# 0005. No hotfixes straight into master

- Status: Accepted
- Date: 2026-12-12
- Decided by: the founder, in the Professional Portfolio project chat ([project](https://claude.ai/code/project/chan_01JCyT1MvybsEYHXpDoJRSFZ)): "Yeah, no hot fixes, straight into master. That's not good practice."
- Story: #69. Builds on 0002 (staging, then master).

## Context

0002 and `standards/git-and-release.md` already route production fixes through `staging`, but only implicitly. GemsForge/aura-logbook-api's `docs/story-and-delivery-workflows.md` still allowed "a hotfix merged directly into `master`", to be merged back into `staging` afterwards.

## Decision

- Nothing merges straight into `master`: not a hotfix branch, not a commit, not a PR from anything other than a `chore/<issue>-release-<date>` branch cut from `staging`.
- An urgent production fix is a normal `fix/<issue>-…` story: PR into `staging`, Reviewer verdict, Builder merge, then a release PR into `master` that the owner merges. The release PR can be cut as soon as the fix lands in `staging`.

## Consequences

- `staging` and `master` never diverge, so no back-merge step is needed.
- An urgent fix takes one extra PR (the release PR) and still needs the owner's merge into `master`.
- Repositories whose docs allow direct hotfixes update them; GemsForge/aura-logbook-api is the one found on 12 Dec 2026.
