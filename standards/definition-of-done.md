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
- a delivery report lists what changed, the evidence, what's outstanding and the approval requested.

A story is **Done** when its PR is merged by a human and the story is closed. Deployment and acceptance remain separate approvals: a merged PR is not deployed, and a deployed change is not accepted.
