import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import vm from "node:vm";
import { apply } from "../scripts/install.mjs";

const kit = "skills/gemsforge-visuals/dashboard";
const read = (p) => readFileSync(p, "utf8");
const css = read(join(kit, "kit.css"));
const js = read(join(kit, "kit.js"));

/** Loads kit.js the way a page does and returns window.GF. */
function loadGF() {
  const window = {};
  vm.runInNewContext(js, { window, Intl, Date, Math, String, Infinity });
  return window.GF;
}

test("the installer copies the dashboard kit for Claude Code and Codex", () => {
  const dir = mkdtempSync(join(tmpdir(), "gf-kit-"));
  apply(dir);
  for (const root of [".claude/skills", ".agents/skills"]) {
    for (const f of ["dashboard/kit.css", "dashboard/kit.js", "dashboard/example.html", "references/dashboards.md"]) {
      assert.ok(read(join(dir, root, "gemsforge-visuals", f)).length > 0, `${root}/${f}`);
    }
    // The logo travels as text because the installer copies files as UTF-8.
    assert.match(read(join(dir, root, "gemsforge-visuals/dashboard/logo.datauri.txt")).trim(), /^data:image\/png;base64,[A-Za-z0-9+/=]+$/);
  }
});

test("kit.css keeps every colour in its token block", () => {
  const tokens = css.match(/:root\{color-scheme:light dark;[\s\S]*?\}/)[0];
  const rest = css.replace(tokens, "").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.deepEqual(rest.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [], [], "components must use --gf-* tokens, not raw hex");
  for (const s of ["ok", "watch", "broken"]) assert.ok(tokens.includes(`--gf-${s}:`) && tokens.includes(`--gf-${s}-bg:`), s);
});

test("every gf- class the example and helpers use is styled", () => {
  const used = new Set([...(read(join(kit, "example.html")) + js).matchAll(/class="([^"$]*)/g)].flatMap((m) => m[1].split(/\s+/)).filter((c) => c.startsWith("gf-")));
  for (const c of used) assert.ok(css.includes(`.${c}`), `.${c} is not in kit.css`);
});

test("helpers escape the text they are given and keep the status trio", () => {
  const GF = loadGF();
  assert.match(GF.pill("broken", "<b>x</b>"), /&lt;b&gt;x&lt;\/b&gt;/);
  assert.match(GF.time("8:39 AM"), /gf-time/);
  assert.match(GF.who("you", "Approve"), /gf-who you/);
  assert.match(GF.pill("nonsense"), /gf-pill watch/, "an unknown status falls back to watch, never to no status");
  assert.equal(GF.dur(1.5), "1h 30m");
  const { next } = GF.day([{ name: "A", times: [[8, 0]], status: "ok" }, { name: "B", times: [[9, 0]], status: "broken", days: [5] }]);
  assert.equal(next.length, 2);
  assert.ok(next.every((n) => n.hours > 0 && n.hours <= 24 * 7));
});

test("countdowns omit unscheduled lanes and round across unit boundaries", () => {
  const GF = loadGF();
  assert.equal(GF.dur(0.999), "1h 0m");
  assert.equal(GF.dur(1.999), "2h 0m");
  assert.equal(GF.dur(47.999), "2d 0h");
  assert.equal(GF.dur(Infinity), "Not scheduled");
  const { next } = GF.day([
    { name: "No times", times: [], status: "ok" },
    { name: "No days", times: [[8, 0]], days: [], status: "ok" },
    { name: "Scheduled", times: [[8, 0]], status: "ok" },
  ]);
  assert.equal(next.length, 1);
  assert.equal(next[0].name, "Scheduled");
  assert.match(GF.next({ name: "Unknown", hours: Infinity }), /gf-next watch.*Not scheduled/);
});

test("the section nav is plain anchors built from safe ids, and is styled sticky", () => {
  const GF = loadGF();
  const nav = GF.nav([["sites", "Sites <b>"], ["fix-list", "Fixes"], ['x" onclick="y', "Bad"]]);
  assert.match(nav, /^<nav class="gf-nav" aria-label="Sections">/);
  assert.match(nav, /<a href="#sites">Sites &lt;b&gt;<\/a><a href="#fix-list">Fixes<\/a>/);
  assert.ok(!nav.includes("Bad") && !nav.includes("onclick"), "an id outside letters, digits and hyphens is left out");
  assert.match(css, /\.gf-nav\{position:sticky;top:0/);
  assert.ok(!/\.gf-nav\{position:static/.test(css), "the nav stays sticky on phones too");
  assert.match(css, /\.gf-nav a\{[^}]*min-height:44px/);
  // Every nav link in the example points at an id that exists exactly once.
  const html = read(join(kit, "example.html"));
  const ids = [...html.match(/GF\.nav\(\[(.*?)\]\)/)[1].matchAll(/\['([^']+)'/g)].map((m) => m[1]);
  assert.ok(ids.length >= 3);
  for (const id of ids) assert.equal(html.split(`id="${id}"`).length - 1, 1, id);
});
