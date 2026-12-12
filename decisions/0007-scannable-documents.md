# 0007. Every document is scannable

**Status:** Accepted
**Date:** 2026-12-12
**Decided by:** the owner, in the Docs & Dashboards project (decision card "Approve and roll out"; page-type rules and flowcharts added in the same thread)

## Context
- **Problem:** docs, PR bodies and reports often arrive as long prose, which is slow to scan and easy to misread.
- **What existed:** the Google Doc page criteria already set bold bullet leads and an emphasis key, but nothing applied to Markdown, PRs or reports, and nothing was checked automatically.

## Decision
- **Decided:** every GemsForge document follows [standards/scannability.md](../standards/scannability.md): labels on every block, paragraphs of 60 words or fewer, no more than 2 prose paragraphs in a row, one job per text style, descriptive links, a summary first and next steps last.
- **Decided:** any process of 3 or more steps, and any system of 3 or more connected parts, gets a Mermaid flowchart.
- **Decided:** each page type (plan, SOP, reference, standard, decision record, report, template, dashboard doc, notes, Markdown, client deliverable, sheet) adds its own required blocks.

## Consequences
- **Agents:** the shared block's Communication section points every agent at the standard for docs, PR bodies, issues and delivery reports.
- **Checks:** `scripts/check-scannability.mjs` checks Markdown; the monthly Doc Catalog audit checks Google Docs and Notion pages under the Formatted test.
- **To do:** each repository gets the rule when `scripts/install.mjs` is run against it and that PR is merged.
