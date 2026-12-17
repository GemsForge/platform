# Project keys

- **What a key is:** a 4–5 letter code for one repository. Put it in front of the issue number everywhere a story is named, so `PORT-399` says which project and which story at a glance.
- **Why one key per repository:** issue numbers restart in every repository. `platform#110` and `ui#110` are different stories, so they need different keys (`PLAT-110`, `GFUI-110`).
- **Decided:** owner, 17 Dec 2026 (`decisions/0014`). **Enforced by:** the GemsForge/.github commit, label and branch policies. **Machine copy:** `keys` in GemsForge/.github `scripts/commit-policy.json`; change both together.

## 1. The keys

| Key | Repository | Project |
|---|---|---|
| **AURA** | GemsForge/aura-logbook-api | Aura Logbook |
| **PORT** | GemsForge/professional-portfolio | Professional Portfolio and Owner Dashboard |
| **PLAT** | GemsForge/platform | Dev Engine: standards, skills, agent rules |
| **GFUI** | GemsForge/ui | Dev Engine: UI kit |
| **GHUB** | GemsForge/.github | Dev Engine: shared checks and workflows |
| **TMPL** | GemsForge/repo-template | Dev Engine: new-repository template |
| **GLIFE** | GemsForge/GemsForgeAPI | Gem Life Workspace (system of record) |
| **WIKI** | GemsForge/dev-wiki-api | DevWiki |
| **CTAX** | GemsForge-LLC/tax-client-platform | Capital Tax Pros |
| **NOTN** | GemsForge/cs-notion-automations | Notion Template Automation |
| **CHRMA** | GemsForge/Chromalock | Chromalock (inactive) |

**Reserved, no repository yet:** **BUDGT** (Budget Tracker), **HAIR** (Hair Care Log and its Shortcut workflow).
**Chats with no repository:** **GFOPS** for documentation, dashboard or business work that isn't a story.

## 2. Where the key goes

| Place | Form | Example |
|---|---|---|
| **Story title** | `type(scope): KEY-<issue> description` | `feat(dashboard): PORT-399 add release button` |
| **Commit subject** | same as the story title | `feat(dashboard): PORT-399 add release button` |
| **PR title** | same as the story title | `feat(dashboard): PORT-399 add release button` |
| **Branch** | `<type>/KEY-<issue>-<description>` | `feat/PORT-399-add-release-button` |
| **Release branch** | `chore/KEY-<issue>-release-<YYYY-MM-DD>` | `chore/PORT-526-release-2026-12-18` |
| **PR body** | unchanged: `Closes #<issue>` | `Closes #399` |
| **Chat or thread title** | `[KEY-<issue>] topic`, or `[KEY] topic` with no story | `[PORT-399] add release button`, `[GFOPS] tidy the doc catalog` |

**Why the PR body keeps `#`:** GitHub only links and closes an issue from `#399`. `PORT-399` becomes a link only where the repository has an autolink reference (Settings › Autolink references: prefix `PORT-`, URL `https://github.com/GemsForge/professional-portfolio/issues/<num>`, numeric). GitHub lists autolinks under its Pro, Team and Enterprise plans.

```mermaid
flowchart TD
  A[Story created: GitHub gives #399] --> B[Title: feat#40;dashboard#41;: PORT-399 add release button]
  B --> C[Branch: feat/PORT-399-add-release-button]
  C --> D[Commits and PR title: same as the story title]
  D --> E[PR body: Closes #399]
  E --> F{Policies pass?}
  F -- yes --> G[Merge to staging]
  F -- no --> H[Fix the key, number or title]
  H --> D
```

## 3. What the checks do

- **Wrong key fails:** `AURA-399` in a portfolio PR fails with "This repository's key is PORT".
- **Branch must match the title:** `feat/PORT-400-…` with a `PORT-399` title fails.
- **Transition:** `#399` titles and `feat/399-…` branches still pass until **1 Jan 2027** (`hashFormUntil`), so work already open can land. After that, the `#` title fails.
- **Not checked by CI:** chat titles. Agents fix them on their own (below).
- **Chat titles are automatic:** at the start of every chat, and again when the chat's story becomes clear, the agent checks its title. If it isn't `[KEY-<issue>] topic` (or `[KEY] topic` with no story), the agent renames it with the `rename-chat` skill, without being asked.
- **Tools that can't rename (Codex):** put the right title on its own line in the first reply.
- **Example:** a chat titled "release button" working on portfolio story #399 becomes `[PORT-399] Add release button`.

## 4. Adding or changing a key

- **New repository:** pick 4–5 capitals that no other key starts with (GitHub autolink prefixes can't overlap). Add it here and to `keys` in GemsForge/.github `scripts/commit-policy.json` in the same change, plus a decision-log line in this file's section 5.
- **Never reuse a retired key**, so old commit subjects stay unambiguous.

## 5. Change log

| Date | Change | Decided by |
|---|---|---|
| 17 Dec 2026 | First keys (this table) | Owner, Docs & Dashboards project thread "Set project keys for stories and commits" |
| 17 Dec 2026 | Agents rename chats to the key format automatically | Owner, same thread: "The rename should be auto too" |
