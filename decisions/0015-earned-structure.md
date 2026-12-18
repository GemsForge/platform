# 0015. Earned structure, and the 11-slot workspace schema

- **Status:** Accepted
- **Date:** 2026-12-18
- **Decided by:** the owner, in the "AI workspace suite" thread: approved the name and five principles ("Approve the wording") and chose to apply all three vendor-backed schema changes. Story: [platform#192](https://github.com/GemsForge/platform/issues/192).

## Context

- **No shared language:** the owner wanted every agent in every repository to know how they work, but had no name for it, so each session rebuilt the idea from scratch.
- **Same tools, different names:** Claude, Codex, Copilot and Gemini all have rules files, skills, hooks, subagents, MCP and memory under different file names, so a vendor-neutral schema is possible.

## Decision

- **Decided:** the philosophy is **Earned structure**, with five principles, recorded at the top of `standards/ai-workspace.md`.
- **Decided:** every workspace is rated against the same **11-slot schema** in 5 branches, and new pieces are chosen with the 8-question decision path in that standard.
- **Decided:** the shared block carries a short summary (five lines or fewer), so every agent reads it each session.

## Options considered

| Option | Why not |
|---|---|
| **Keep the 11 slots from the first draft** | Vendor docs bundle scripts inside skills, enforce the boundary with settings rather than rules, and sync with plugins and settings scopes |
| **Put the full schema in the shared block** | It costs context in every session in every repository; the block points to the standard instead |

## Consequences

- **Schema changes from the draft:** Mechanical steps folds into Procedures; Boundary moves under Control with a new **Settings** tool type; Sync's tool type becomes **Plugins and settings scopes**.
- **Rollout:** block v0.23.0 reaches other repositories through the rollout workflow after the merge into `staging`.
- **Example:** a request to "remember to run the linter before every commit" fails question 1, then hits question 3, "must never be skipped", so it becomes a hook, not a line in `AGENTS.md`.
