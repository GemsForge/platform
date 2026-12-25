# 0013. A new Codex session finishes waiting story PRs

- Status: Accepted; merging without asking is superseded by [0018](0018-pr-finisher-waits-for-yes.md)
- Date: 2026-12-15
- Decided by: Owner, in the [project thread](https://claude.ai/code/project/chan_01646MSAErh5e75ABpLum2Sm?thread=cmsg_01646MSAErh5e75ABpLum2SmWtoFCVdaH75u9JJFQqR81W): "Codex should be capable of reviewing it's own work in a new session".
- Story: #130

## Context

- **The gap:** Codex ends its task when it opens a PR. On 15 Dec 2026, 7 portfolio story PRs were open and none merged: 5 green drafts, 1 ready PR with no review since 14 Dec, 1 with changes requested and no fix.
- **Rules already allowed it:** decision 0012 lets the lead review (or delegate the review) and merge into `staging`. Nothing started the session that does it.

## Decision

- **Decided:** a scheduled Codex task, the PR finisher (`agents/automations/pr-finisher.md`), runs every 2 hours. It marks green drafts ready, reviews each waiting story PR, fixes findings and merges approved, green PRs into `staging`.
- **Decided:** agents open story PRs ready for review, never as drafts, unless a `Decision needed` item blocks them.
- **Update, 15 Dec 2026 (#158):** the run works each PR in its own Codex session, inside a worktree of that repository's folder. The owner said "Absolutely" to starting the finisher inside each repository, so the approved hook records the rules used.
- **Unchanged:** release PRs, `master`/`main`, deploys and secrets still need the owner.

## Consequences

- **The Mac must be on** for runs; ChatGPT desktop scheduled tasks run locally. A missed run is caught by the next one.
- **To do (owner):** add the scheduled task in the ChatGPT app with the loader text in `pr-finisher.md`. Each repository gets the new block line when its install PR merges.
