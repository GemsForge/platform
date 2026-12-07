# Git and release

## Branches, commits and PRs (enforced by GemsForge/.github `@v1`)
- Branch: `<type>/<issue>-<short-description>`; types `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `ci`.
- Commit subject and PR title: `type(scope): #issue imperative description`. PR body: `Closes #<issue>`.
- PR bases: the default branch, or `ALLOWED_BASE_BRANCHES` when a repository sets it.
- No AI attribution on GitHub.
- Never commit to a default or release branch directly; never force-push or rewrite shared history.

## Release model
Reference flow (tax client platform): **feature → staging (automatic deploy + smoke check) → release PR from `chore/<issue>-release-…` → production (automatic deploy + smoke check)**, with production behind explicit gates and a documented rollback.

Each repository documents its own parameters in its AGENTS.md project section: production branch, environments, deploy trigger, smoke check, rollback. Don't apply one repository's flow to another without that repository's own decision.

## Shared packages and engine updates
- Consumers pin exact versions of `@gemsforge/*` packages and engine tags, and upgrade through a PR that runs their own CI.
- Engine changes roll out to Dev Wiki first, then the other repositories.
- Rollback = pin the previous version or tag.
