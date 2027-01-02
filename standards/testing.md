# Testing and verification

## Every change
- Run the repository's own checks for what you changed: lint, type check, tests, build. Name the exact commands and results.
- A failing check is fixed at its root cause. Never skip, disable or weaken a test to get green.
- If a check cannot run here, write exactly what was not verified and why.

## UI changes (visual smoke testing is the default, not on request)
1. Inspect the design brief, existing components and tokens.
2. Build and launch the app (use synthetic API stubs when the API is unavailable).
3. Inspect the rendered screens at desktop (1280px) and phone (390px) widths, in light and dark where the product supports both. An app's page doesn't scroll at 1280×800 ([decision 0020](../decisions/0020-app-size-by-default.md)); `capture.mjs` fails it when the page uses `@gemsforge/tokens` at its default size. It also fails a page with a code block drawn in one color ([decision 0023](../decisions/0023-colored-code-blocks.md)).
4. Test the interactions and navigation the story touches, including keyboard access and focus.
5. Run an automated accessibility check (axe) and fix serious or critical findings.
6. Capture screenshots as evidence, and run the `verify-ui` scan check on them ([decision 0021](../decisions/0021-scannable-app-screens.md)).
7. Record a short demo video of the change working (`verify-ui` skill, "Record a demo video"): one change, 10 to 45 seconds, synthetic data only, nothing real on screen. Name it `<issue>-<what-it-shows>.mp4` and attach it to the delivery report; don't commit it. Owner request, 12 Dec 2026 (GemsForge/platform#71): the owner checks UI by watching it work before anything merges.
8. Fix defects, retest, and report.

Passing tests or builds do not prove the UI is visually correct.

## Data
- Tests, mocks and fixtures use synthetic data only. Never personal, client or production data.
