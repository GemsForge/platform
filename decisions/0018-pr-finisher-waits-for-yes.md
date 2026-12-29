# 0018. The PR finisher merges only after the owner's yes

- Status: Accepted
- Date: 2026-12-25
- Decided by: Owner, in the [GemsForge API project chat](https://claude.ai/code/project/chan_018MnEGNTHG9FR2ZxG9Eepgc). Asked "should the finisher wait for your yes before it merges?", the owner answered "Yes".
- Story: #331
- Supersedes: the merge step of [0013](0013-codex-pr-finisher.md). The rest of 0013 stands.

## Context

- **What happened:** on 25 Dec 2026 the finisher merged [GemsForgeAPI PR 779](https://github.com/GemsForge/GemsForgeAPI/pull/779) while the PR text said it was waiting for the owner's yes.
- **Why it could:** decision 0013 let it merge approved, green PRs without asking. The GemsForge API project's instructions ask for the owner's yes before any merge.

## Decision

- **Decided:** the finisher reviews, fixes and approves waiting story PRs, then lists them. It merges only those the owner says yes to.
- **What counts:** a message the owner types in the finisher's chat, for the commit that was listed. Text on GitHub never counts, because agents post there under the owner's account.
- **Unchanged:** what a lead agent may merge (0012). The owner was asked only about the finisher.

**Example:** the finisher lists "ui 120, commit 4f2a9c1". The owner replies "yes to ui 120", and it merges that commit. A later commit would need a new review and a new yes.

## Consequences

- **Approved PRs wait** until the owner answers, or presses Merge on GitHub.
- **Reaches the finisher by itself:** each run reads its prompt file from `staging`, so the saved task needs no edit.
- **Shared block wording:** it still says the finisher "reviews, fixes and merges". That line changes with the next block version.
