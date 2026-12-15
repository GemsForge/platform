# Definition of done

Implementation, verification, deployment and acceptance are **separate states**. Report each one with evidence.

A story is done for review when:
- every acceptance criterion is met, or each exception is documented;
- existing behavior is preserved;
- the changes are on the issue-numbered branch with compliant commits;
- API and UI contracts, migrations, and seed or import boundaries stay consistent;
- the checks in `testing.md` pass, and anything not verified is named;
- the UI was inspected in a running app (`testing.md`, UI section);
- accessibility, responsive behavior, privacy and security were reviewed;
- docs changed with the behavior;
- a delivery report lists what changed, the evidence, what's outstanding and any owner approval still needed.

A story is **Done** when the review verdict is approved, the lead agent has merged the PR into `staging`, and the story is closed. The lead may review directly or use a subagent (see `decisions/0012`). Release PRs into `master`/`main` and deployments require owner approval. The owner reviews staging for acceptance.
