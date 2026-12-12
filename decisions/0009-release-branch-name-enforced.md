# 0009. CI enforces the release branch name

- Status: Accepted
- Date: 2026-12-12
- Decided by: the founder, in the Professional Portfolio project ([thread](https://claude.ai/code/project/chan_01JCyT1MvybsEYHXpDoJRSFZ?thread=cmsg_01JCyT1MvybsEYHXpDoJRSFZMmBRKicHUAJeq8Lua1cA9V)), on GemsForge/aura-logbook-api#527: "Resolve. The CI should have failed no?"
- Story: #95. Builds on 0002 (staging, then master) and 0005 (no hotfixes into master).

## Context

- **What happened:** Aura's release PR #527 came from `chore/526-promote-staging`, not `chore/<issue>-release-<date>`, and every check passed.
- **Gap 1, the check never ran:** Aura's `gemsforge-policy.yml` caller used `pull_request_target`, which GitHub refuses on public repositories. Runs ended in `startup_failure`, which adds no check to the PR, so nothing looked red. GemsForgeAPI's caller has the same trigger.
- **Gap 2, the rule wasn't checked:** the branch policy only required `<type>/<N>-<desc>`, which the misnamed branch satisfies.

## Decision

- **Release branch is checked:** the shared branch policy (GemsForge/.github#28) fails a PR into `master` or `main`, where that isn't the default branch, unless its head is `chore/<issue-number>-release-<YYYY-MM-DD>`.
- **Callers trigger on `pull_request`:** a repository whose `gemsforge-policy.yml` uses `pull_request_target` re-runs `scripts/install-callers.sh` from GemsForge/.github.

**Example:** `chore/526-release-2026-12-12` → `master` passes; `chore/526-promote-staging` → `master` fails with "Pull requests into master are releases".

## Consequences

- **Misnamed releases fail:** a misnamed release PR fails CI; the fix is a new branch with the right name from the same `staging` commit.
- **Rollout waits for `v1`:** repositories get the rule when GemsForge/.github moves `v1`, which the owner approves.
- **Startup failures matter:** a `startup_failure` on GemsForge policy is a defect to fix, not noise.
