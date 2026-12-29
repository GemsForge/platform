# Git and release

## Branches, commits and PRs (enforced by GemsForge/.github `@v1`)
- Branch: `<type>/<KEY>-<issue>-<short-description>`, e.g. `feat/PORT-399-add-release-button`; types `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `ci`.
- Commit subject and PR title: `type(scope): KEY-issue imperative description`, e.g. `feat(dashboard): PORT-399 add release button`. PR body: `Closes #<issue>` (GitHub only closes issues from the `#` form).
- **Project keys** (owner decision, 17 Dec 2026, `decisions/0014`): KEY is the repository's 4–5 letter key in `standards/project-keys.md`. The older `#issue` title and key-less branch still pass until 1 Jan 2027, so open work can land.
- PR bases: the default branch, or `ALLOWED_BASE_BRANCHES` when a repository sets it.
- **Release branch is checked:** a PR into `master` or `main` (where that isn't the default branch) must come from `chore/<KEY>-<issue>-release-<YYYY-MM-DD>`, or the branch policy fails it (owner decision, 12 Dec 2026, `decisions/0009`). Example: `chore/AURA-526-release-2026-12-12` passes; `chore/AURA-526-promote-staging` fails.
- **Callers use `pull_request`:** on a public repository `pull_request_target` ends in `startup_failure` and adds no check, so the policy silently never runs; re-run GemsForge/.github `scripts/install-callers.sh` to fix it.
- No AI attribution on GitHub: no AI co-author or `Claude-Session` trailers, no "Generated with/by" lines or session links in PRs, issues or comments, and no AI name as commit author or committer. Commits use the repository owner's git identity. Work runs in cloud sessions; a footer a cloud environment appends to an issue, PR or comment doesn't block the work, and the GemsForge/.github footer-cleanup workflow removes it (owner decision, 12 Dec 2026).
- Tools that add attribution by default are configured off: for Claude Code, `.claude/settings.json` has `"attribution": {"commit": "", "pr": "", "sessionUrl": false}` (installed by `scripts/install.mjs`); on each machine, set the same in `~/.claude/settings.json`.
- Never commit to a default or release branch directly; never force-push or rewrite shared history.

## Release model (required in every repository, decision 0002)
Every repository uses the same three-step flow:

1. **Story branch → `staging`.** Each `<type>/<KEY>-<issue>-…` branch opens a PR into `staging`. The lead performs or delegates a documented review. Once the verdict is approved and CI is green, the lead merges with a merge commit and verifies the story closes. Owner sign-off is reserved for production (decisions/0012), except that the scheduled PR finisher merges only after the owner's yes (decisions/0018).
2. **`staging` is checked.** Where the repository deploys, merging into `staging` deploys the staging environment and runs a smoke check. The owner reviews `staging` (pulling it locally or on the staging site) and sends any bugs back as stories.
3. **Release PR → `master`.** A `chore/<KEY>-<issue>-release-<date>` branch cut from `staging` opens a PR into `master`. A human merges it; that is the production release. The shared branch policy rejects a PR straight from `staging`, so the release branch carries it.

**Release button** (owner decision, 14 Dec 2026, `decisions/0011`): the owner releases from the Owner Dashboard.
- **How it runs:** the button dispatches `.github/workflows/release-to-production.yml` here with `owner/repo@<staging sha>`; `scripts/release.mjs` opens the release story, branch and PR, waits for checks and merges with a merge commit.
- **What stops it:** a moved `staging`, red checks or a refused merge leave that repository's PR open.
- **Which repositories:** only those in `agents/release-targets.json`.
- **Example:** `GemsForge/ui@3f9c…` releases `ui` only if `staging` is still at `3f9c…` and its checks are green.

Rules:
- `staging` is the default branch; `master` is production. Set `ALLOWED_BASE_BRANCHES=staging,master`.
- Never open a story PR into `master`. Never merge `master` work that didn't pass through `staging`.
- **No hotfixes straight into `master`** (owner decision, 12 Dec 2026, `decisions/0005`). A fix found in production goes through the same flow: a `fix/<KEY>-<issue>-…` story PR into `staging`, the review verdict and the lead's merge, then a release PR into `master`, which can be cut as soon as the fix lands in `staging`.
- Production deploys stay behind explicit gates, with a documented rollback.

Reference implementation: the tax client platform's `docs/deployment/release-flow.md`. Cloudflare Worker sites get this flow from the shared workflows in GemsForge/.github; see `cloudflare-site-lifecycle.md`. Each repository documents its own environments, deploy trigger, smoke check and rollback in its AGENTS.md project section. Repositories that don't deploy yet still use the same branches.

## Shared packages and engine updates
- Consumers pin exact versions of `@gemsforge/*` packages and engine tags, and upgrade through a PR that runs their own CI.
- Engine changes roll out to Dev Wiki first, then the other repositories.
- Rollback = pin the previous version or tag.
