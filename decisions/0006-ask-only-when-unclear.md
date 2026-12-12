# 0006. Agents ask only when a story is unclear; otherwise they plan and start

- Status: Accepted
- Date: 2026-12-12
- Decided by: the founder, on a decision card in the Aura Logbook project ([project thread](https://claude.ai/code/project/chan_01LNxjmv1iN2fS25CcTkB2K2?thread=cmsg_01LNxjmv1iN2fS25CcTkB2K2HtxrzkfVagsKZ2MA9M1khr)). Question: "Should agents wait for your OK on their plan before coding?" Chosen: "Ask only when unclear". Rejected: "Codex waits, Claude doesn't" and "Every agent waits".
- Story: #78. Builds on `0003`.

## Context

Before handing backlog stories to Codex, the owner wanted Codex to behave as Claude does: ask clarifying questions and plan before coding. `0003` already has every agent write a Plan and start without the owner's sign-off. The open question was whether the plan should now wait for approval.

## Decision

- Every agent (Codex, Claude Code or another) writes the story's Plan before it builds, as before.
- If the story's goal, scope or acceptance is unclear, the agent asks the owner before writing the Plan and lists the question under Risks as `Decision needed`, which holds the story.
- Otherwise the agent does not wait for approval of the Plan. `0003` stands.
- The rule lives in the shared block (`agents/AGENTS-block.md`), which both Codex and Claude Code read through each repository's `AGENTS.md`; no tool gets its own copy (`standards/ai-workspace.md`, "Where each tool reads its instructions").

## Consequences

- Changed here: `agents/AGENTS-block.md` (v0.10.0), `standards/ai-workspace.md`.
- Each repository picks this up only when `scripts/install.mjs` runs against it and that PR merges.
