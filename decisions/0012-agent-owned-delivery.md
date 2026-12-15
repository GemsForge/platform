# 0012. Agent ownership of delivery through staging

- Status: Accepted
- Date: 2026-12-14
- Decided by: Owner, in [#126](https://github.com/GemsForge/platform/issues/126).
- Story: #126

## Decision

- The lead agent creates and plans stories from the owner's goals, implements them, verifies them and merges approved PRs into staging.
- The lead may perform the review or use one or more subagents. The lead remains accountable for the verdict and merge.
- A review rereads the story and current diff, maps acceptance criteria to evidence, checks security and policy, runs relevant checks, fixes findings and records the verdict and evidence on the PR.
- The owner reviews staging and authorizes production releases and deployments.

## Consequences

This updates the role separation in decisions 0003 and 0004. The review and green checks remain required. Each repository receives the new rules when the platform installer runs and its update PR merges.
