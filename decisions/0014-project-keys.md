# 0014. Project keys prefix story numbers

- **Status:** Accepted
- **Date:** 2026-12-17
- **Decided by:** the founder, in the Docs & Dashboards project (thread "Set project keys for stories and commits"): "identify 4 to 5 letter acronyms for my project … to prefix the numbers with the abbreviation." Keys approved on a decision card.
- **Branch form:** set by the founder: "Change branch name to feat/PROJ-399-add-release-button".
- **Enforced by:** GemsForge/.github commit, label and branch policies (GemsForge/.github#31). Story: #181.

## Context

- **Numbers alone are ambiguous:** every repository restarts at #1, so "#399" in a chat, commit or dashboard doesn't say which project it belongs to.
- **Chats need findable names:** the founder names chats `[KEY-133] topic` so they're easy to identify.

## Decision

- **One 4–5 letter key per repository,** listed in `standards/project-keys.md` (for example **PORT** for professional-portfolio).
- **Titles and commits:** `type(scope): KEY-<issue> description`. **Branches:** `<type>/KEY-<issue>-<description>`. **Release branches:** `chore/KEY-<issue>-release-<date>`.
- **PR body keeps `Closes #<issue>`,** because GitHub only closes issues from the `#` form.

**Example:** story #399 in professional-portfolio → title `feat(dashboard): PORT-399 add release button`, branch `feat/PORT-399-add-release-button`, body `Closes #399`.

## Consequences

- **Transition window:** `#<issue>` titles and key-less branches pass until 1 Jan 2027; after that a `#` title fails.
- **Scripts that write titles** (`scripts/release.mjs`, `scripts/rollout.mjs`) must switch to keys before 1 Jan 2027.
- **Links:** `KEY-123` links only where the repository has a GitHub autolink reference, which the founder sets in repository settings.
