# 0016. The project notebook is a platform standard

- **Status:** Accepted
- **Date:** 2026-12-18
- **Decided by:** the owner, in the "AI workspace suite" thread: asked "platform standard or reusable skill?", answered "Platform standard". Story: [platform#194](https://github.com/GemsForge/platform/issues/194).

## Context

- **A shape worth repeating:** the "AI workspace suite" dashboard became one live page that remembers a project: decisions, criteria, inventory, ratings and diagrams. The owner wants the same shape for other projects.
- **Plain words:** the owner finds jargon confusing, so the definition names each slot by the question it answers.

## Decision

- **Decided:** `standards/project-notebook.md` defines the ten slots, the starter three (At a glance, Decision log, Waiting on you) and the display rules every notebook follows.

## Options considered

| Option | Why not |
|---|---|
| **A reusable skill** | Asking for a notebook hasn't repeated yet; under Earned structure a skill comes when it does |
| **A line in the shared block** | It costs context in every session in every repository; the standard is read only when a notebook is wanted |

## Consequences

- **How agents find it:** the owner's request names the standard; agents read it from GemsForge/platform.
- **Example:** "Make me a project notebook for the newsletter" gives a page with three slots; a rating tab appears only after the owner asks for one.
