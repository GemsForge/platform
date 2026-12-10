# 0001. Dev engine ownership: one owner per shared thing

- Status: Accepted
- Date: 2026-12-07
- Decided by: the founder, through decision cards in the GemsForge LLC project

## Context

Every GemsForge project, including client repositories in GemsForge-LLC, is meant to rely on a shared engineering foundation. Shared files were copied into each repository by hand and had drifted: three versions of `create-github-story.mjs`, two of `commit-policy.mjs`, three of the AI Scrum team doc and of the QA agent role. The tax client platform, the model for the release flow, had no AGENTS.md.

## Decision

1. **One owner per shared thing.** Product repositories reference it by version, or receive a managed copy marked "managed by GemsForge/platform" that is never edited by hand.
   - **GemsForge/platform**: the playbook. Shared AGENTS.md block, standards, agent roles, skills, the Scrum Master automation definition, the installer, deploy runbooks and cross-project decisions.
   - **GemsForge/.github**: the enforcer. Reusable workflows and the single copy of the shared scripts.
   - **GemsForge/ui**: the materials. Tokens, themes, kit adapters, components, catalog.
   - **GemsForge/repo-template**: the starting kit, generated from platform and .github.
   - **GemsForge/dev-wiki-api**: research and learning, and the first repository to adopt every engine change.
2. **Cross-project decisions live in `platform/decisions/`.**
3. **platform becomes public**, so it can be branch-protected on the current plan and read from GemsForge-LLC without extra tokens. It must never contain secrets or client data.
4. **The shared Scrum Master automation is defined in platform** (`agents/automations/scrum-master.md`).
5. **The tax client platform installs the engine through the same installer**, with its own client section.

This supersedes the 6 Dec 2026 proposed map that placed engineering standards in Dev Wiki, and dev configs, agent skills, shared UI and shared utilities in GemsForgeAPI. Shared utilities get a home only when two products need the same code.

## Consequences

- Product repositories stop hand-editing shared governance files. Local facts go in each AGENTS.md project section.
- platform needs an installer (platform #3) before managed copies can replace the drifted files.
- .github needs a story to hold the single copy of the story and commit scripts.
