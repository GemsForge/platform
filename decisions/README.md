# Cross-project decisions

Decisions that govern more than one GemsForge repository live here (decided 2026-12-07). Product-only decisions stay in the product repository; research stays in Dev Wiki.

Format: `NNNN-short-title.md` with status, date, context, decision, consequences. Never edit an accepted decision; supersede it with a new one and link both ways.

| # | Decision | Status |
|---|---|---|
| [0001](0001-dev-engine-ownership.md) | Dev engine ownership: one owner per shared thing | Accepted; the two-product rule is replaced by 0019 |
| [0002](0002-staging-then-master.md) | Every repository releases through staging, then master | Accepted |
| [0003](0003-no-owner-signoff-before-staging.md) | No owner sign-off between a planned story and its staging merge | Accepted |
| [0004](0004-three-roles.md) | Three roles: Builder, Reviewer, Owner; the Scrum Master task reads platform each run | Accepted |
| [0005](0005-no-hotfixes-into-master.md) | No hotfixes straight into master | Accepted |
| [0006](0006-ask-only-when-unclear.md) | Agents ask only when a story is unclear; otherwise they plan and start | Accepted |
| [0007](0007-scannable-documents.md) | Every document is scannable: labels, short blocks, flowcharts for processes | Accepted |
| [0008](0008-examples-in-informational-docs.md) | Standards, SOPs, how-tos, references and explainers include concrete examples | Accepted |
| [0009](0009-release-branch-name-enforced.md) | CI enforces the release branch name; policy callers use `pull_request` | Accepted |
| [0010](0010-rules-used-line.md) | Reports and PRs name the rules an agent used; a Claude Code hook records them | Accepted |
| [0011](0011-owner-releases-from-dashboard.md) | The owner releases from the dashboard button; a platform workflow merges the release PRs | Accepted |
| [0012](0012-agent-owned-delivery.md) | The lead agent reviews (or delegates the review) and merges into staging | Accepted |
| [0013](0013-codex-pr-finisher.md) | A scheduled Codex session reviews, fixes and merges waiting story PRs; PRs open ready, not draft | Accepted; merge step superseded by 0018 |
| [0014](0014-project-keys.md) | Story numbers carry a 4–5 letter project key (PORT-399) in titles, commits and branches | Accepted |
| [0015](0015-earned-structure.md) | The owner's philosophy is Earned structure; every workspace is rated on the 11-slot schema | Accepted |
| [0016](0016-project-notebook.md) | A project notebook (one live page that remembers a project) follows one platform standard | Accepted |
| [0017](0017-plugin-single-source.md) | The gemsforge plugin is the single source of GemsForge skills for Claude and Codex | Accepted |
| [0018](0018-pr-finisher-waits-for-yes.md) | The PR finisher merges a story PR only after the owner's yes | Accepted |
| [0019](0019-build-once-then-share.md) | A piece built in one app and worth reusing becomes a shared package, starting with the PDF writer | Accepted |
| [0020](0020-app-size-by-default.md) | The UI library is app-sized by default, and an app's page doesn't scroll on a laptop | Accepted |
| [0021](0021-scannable-app-screens.md) | Every app screen is easy to scan by default: what needs you, a grouped table with a Board button, strong color, icons and logos, a flow map | Accepted |
| [0022](0022-studio-product-and-sharing.md) | The tax platform is the site we sell, as a base plan plus add-ons; both studios share the content editor and image manager | Accepted |
| [0023](0023-colored-code-blocks.md) | Code blocks are colored in every app, and `capture.mjs` fails a plain one | Accepted |

Earlier records to move here: the UI library direction (GemsForge/dev-wiki-api PR #77, `docs/roadmap/GemsForge-UI-Library-Milestone.md`).
