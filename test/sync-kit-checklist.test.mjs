import assert from "node:assert/strict";
import { test } from "node:test";
import { checklistRules, syncPage } from "../scripts/sync-kit-checklist.mjs";

// PLAT-305: the shared checklist styles are copied into the client kit's one-file Start Here page.
const componentsCss = `@layer gf.base, gf.components;
@layer gf.base { p { margin: 0; } }
/* .gf-checklist in a comment is ignored */
@layer gf.components {
  .gf-st-ok { --gf-st: var(--ok); }
  .gf-status-pill,
  .gf-time-badge { color: var(--gf-st, var(--muted)); }
  .gf-other { color: red; }
}
@layer gf.components {
  .gf-checklist__row { gap: var(--space-1) var(--space-3); color: var(--ink); }
}`;
const tokensCss = ":root {\n  --space-1: 4px;\n  --space-3: 12px;\n  --space-9: 64px;\n}\n:root { --brand: #365e3c; }";
const page = "<style>:root{--ink:#111}.x{--ok:green;--muted:grey}\n/* shared checklist: start (old) */\nold\n/* shared checklist: end */\n.y{}</style>";
const source = { componentsCss, tokensCss, version: "1.2.3" };

test("copies only the checklist parts and the size tokens they use", () => {
  const out = syncPage(page, source);
  assert.match(out, /start \(copied from @gemsforge\/tokens 1\.2\.3 by/);
  assert.ok(out.includes(".gf-checklist{--space-1:4px;--space-3:12px}\n"));
  assert.ok(out.includes(".gf-checklist__row{gap:var(--space-1) var(--space-3);color:var(--ink)}"));
  assert.ok(out.includes(".gf-status-pill,.gf-time-badge{"));
  assert.ok(!out.includes("old") && !out.includes("gf-other") && !out.includes("--space-9"));
  assert.ok(out.startsWith("<style>:root{--ink:#111}") && out.endsWith("\n.y{}</style>"), "the rest of the page is untouched");
});

test("running it again changes nothing", () => {
  const once = syncPage(page, source);
  assert.equal(syncPage(once, source), once);
});

test("stops on an unmapped colour, missing markers or a rule it would miss", () => {
  assert.throws(() => syncPage(page.replace("--muted:grey", ""), source), /Map these shared colours in the page first: --muted/);
  assert.throws(() => syncPage("<style></style>", source), /no shared checklist markers/);
  assert.throws(() => checklistRules(`${componentsCss}\n@media print { .gf-checklist { color: black; } }`), /doesn't look/);
});
