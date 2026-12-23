# 0017. The gemsforge plugin is the single source of GemsForge skills for Claude and Codex

- **Status:** Accepted
- **Date:** 2026-12-20
- **Decided by:** the owner, in the "Gather skills into one plugin" project thread: asked "Do you want the plugin to be the single source of GemsForge skills for both Claude and Codex?", answered "Yes". Story: [platform#255](https://github.com/GemsForge/platform/issues/255).

## Context

- **Two deliveries:** Claude got GemsForge skills from the gemsforge plugin (GemsForge/gemsforge-plugin). Codex couldn't read it, so `workspace-sync` copied the same skills into `~/.agents/skills` ([#222](https://github.com/GemsForge/platform/issues/222)).
- **What changed:** on 20 Dec 2026 the plugin gained Codex's marketplace and plugin files, and the owner installed it in Codex. Codex then had two copies of each skill: the plugin's and the synced one.

## Decision

- **Decided:** the gemsforge plugin delivers GemsForge skills to both Claude and Codex. A computer whose Codex has the plugin enabled keeps no synced copy of a plugin skill.
- **Where skills are edited doesn't change:** the coding skills (`design-brief`, `refine-story`, `setup-repo-board`, `verify-ui`, `gemsforge-visuals`) are still edited here and copied into the plugin with its `scripts/sync-from-platform.mjs`. The other plugin skills are edited in the plugin.

## Options considered

| Option | Why not |
|---|---|
| **Keep syncing copies into Codex** | Two copies of one skill on a computer, and two update paths to keep in step |
| **Move every skill into platform** | Platform is public; the business skills hold contact details and Drive file IDs |

## Consequences

- **On a computer:** `workspace-sync` shows the old Codex copies as `duplicate of plugin`; `--prune` removes them. It already worked this way, so no script behaviour changes.
- **A Codex without the plugin** (for example a new computer before the plugin is added) still gets the synced copies from the plugin checkout, as in #222.
- **Skills outside the plugin** (`core` and `general` skills such as `keychain-tokens` and `new-skill`, and `gemsforge-promo`) keep installing through `workspace-sync`.
- **Example:** after adding the plugin in Codex, a dry run lists `studio` as `via plugin` for Claude and `duplicate of plugin` for Codex; `node scripts/workspace-sync.mjs --prune --write` leaves only `gemsforge:studio` (now `gemsforge-ai-kit:studio`).

## Update, 21 Dec 2026

- **Decided:** the plugin is renamed `gemsforge-ai-kit` (shown as "GemsForge AI Kit"); its skills are now `gemsforge-ai-kit:<skill>`. The owner picked the name on a decision card in the "[GFOPS] Rename the GemsForge plugin" project thread ([#306](https://github.com/GemsForge/platform/issues/306), GemsForge/gemsforge-plugin#39). The marketplace keeps the name `gemsforge`, and this decision stands unchanged otherwise.

## Update, 22 Dec 2026

- **Decided:** the plugin is renamed again, to **AI Workspace Kit** (`ai-workspace-kit`); its skills are now `ai-workspace-kit:<skill>`. The owner asked for it in chat because "GemsForge" showed three times on the plugin's card ([#320](https://github.com/GemsForge/platform/issues/320), GemsForge/gemsforge-plugin#41).
- **Unchanged:** the marketplace keeps the name `gemsforge`, and the rest of this decision stands.
- **Decided:** skill names leave out the company name too. `gemsforge-docs`, `gemsforge-email`, `gemsforge-posts`, `gemsforge-visuals` and `gemsforge-promo` are now `docs`, `email`, `posts`, `visuals` and `promo` here and in every repository. The owner chose "Don't use GemsForge" and "Rename them too" in chat ([#323](https://github.com/GemsForge/platform/issues/323)).
