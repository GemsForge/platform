# 0008. Informational docs include examples

**Status:** Accepted
**Date:** 2026-12-12
**Decided by:** the owner, in the Docs & Dashboards project chat: "examples are expected for informational documentation, like what we're capturing."

## Context
- **Problem:** standards, how-tos and explainers stated rules in words only, so the reader had to picture what a passing case looks like.
- **What existed:** [decisions/0007](0007-scannable-documents.md) made every document scannable but did not ask for examples.

## Decision
- **Decided:** standards, SOPs, how-tos, references and explainers show at least one concrete example for each rule or procedure, in a block labelled **Example**: a filled-in sample, a command with its output, a before and after, or a worked case.
- **Decided:** examples use synthetic data only, never secrets, client data or personal details.

## Consequences
- **Standard:** a base rule and per-type example blocks in [standards/scannability.md](../standards/scannability.md).
- **Checks:** `node scripts/check-scannability.mjs --informational` fails an informational Markdown file with no labelled example; the monthly Doc Catalog audit checks Google Docs and Notion pages.
- **To do:** each repository gets the rule when `scripts/install.mjs` is run against it and that PR is merged.
