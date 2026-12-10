# Testing and verification

## Every change
- Run the repository's own checks for what you changed: lint, type check, tests, build. Name the exact commands and results.
- A failing check is fixed at its root cause. Never skip, disable or weaken a test to get green.
- If a check cannot run here, write exactly what was not verified and why.

## UI changes (visual smoke testing is the default, not on request)
1. Inspect the design brief, existing components and tokens.
2. Build and launch the app (use synthetic API stubs when the API is unavailable).
3. Inspect the rendered screens at desktop (1280px) and phone (390px) widths, in light and dark where the product supports both.
4. Test the interactions and navigation the story touches, including keyboard access and focus.
5. Run an automated accessibility check (axe) and fix serious or critical findings.
6. Capture screenshots as evidence.
7. Fix defects, retest, and report.

Passing tests or builds do not prove the UI is visually correct.

## Data
- Tests, mocks and fixtures use synthetic data only. Never personal, client or production data.
