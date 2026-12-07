# 0002. Every repository releases through staging, then master

- Status: Accepted
- Date: 2026-12-07
- Decided by: the founder, in the GemsForge LLC project ("every development workflow must include merging development into a staging branch, and then we'll merge those staging changes into master. That should be the flow for every repo.")

## Context

The five product repositories release differently today: the portfolio deploys `main` by hand, Aura and the Console work straight on `master`, Dev Wiki deploys through a Cloudflare integration, and only the tax client platform uses `staging` → `master`.

## Decision

Every GemsForge repository uses one flow: story branch → `staging` → release PR → `master`. `staging` is the default branch and `master` is production. Details in `standards/git-and-release.md`.

## Consequences

- Each repository needs a `staging` branch, `staging` as its default branch, and `ALLOWED_BASE_BRANCHES=staging,master`. These are repository settings changes, rolled out one repository at a time with the owner's approval.
- The portfolio's production branch is `main`, not `master`. Renaming it to `master` is part of its rollout (open question for the owner).
- Repositories with automatic deploys need a staging environment (the portfolio has stories #162–#164 for this). Until one exists, `staging` is still the integration branch, and the release PR is the production gate.
- Open story PRs that target `master` today are retargeted to `staging` as each repository adopts the flow.
