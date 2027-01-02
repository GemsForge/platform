// capture.mjs against a stand-in browser: this repository has no dependencies, so Playwright and axe-core are faked.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("../skills/verify-ui/scripts/capture.mjs", import.meta.url));

// Every page has a strict policy: an injected <script> is refused, evaluate() is not.
const FAKE_PLAYWRIGHT = `
const code = JSON.parse(process.env.FAKE_CODE ?? "[]").map((parts) => {
  const text = (data) => ({ nodeType: 3, data });
  const spans = parts.map(([data, color]) => ({ color, childNodes: [text(data)] }));
  return { color: "black", childNodes: spans, querySelectorAll: () => spans, textContent: parts.map(([data]) => data).join(""), getClientRects: () => [1] };
});
globalThis.document = { querySelectorAll: () => code, documentElement: { scrollWidth: 0, dataset: {}, ...JSON.parse(process.env.FAKE_ROOT ?? "{}") } };
globalThis.getComputedStyle = (el) => ({ color: el.color, getPropertyValue: (name) => el.tokens?.[name] ?? "" });
exports.chromium = { launch: async () => ({
  close: async () => {},
  newContext: async (options) => {
    if (options.bypassCSP) throw new Error("the page's policy was turned off");
    globalThis.window = { innerWidth: 0, innerHeight: options.viewport.height };
    return {
      route: async () => {},
      close: async () => {},
      newPage: async () => ({
        on() {},
        goto: async () => {},
        screenshot: async () => {},
        addScriptTag: async () => { throw new Error("refused by Content-Security-Policy"); },
        evaluate: async (code) => (typeof code === "string" ? (0, eval)(code) : code()),
      }),
    };
  },
}) };`;

const axeFinding = (violations) => `window.axe = { run: async () => ({ violations: ${JSON.stringify(violations)} }) };`;

/** Runs the script once with the given axe-core source; returns its exit code, output and report. */
function capture(t, axeSource, root = {}, flags = [], code = []) {
  const dir = mkdtempSync(join(tmpdir(), "capture-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, file, source] of [["playwright", "index.js", FAKE_PLAYWRIGHT], ["axe-core", "axe.min.js", axeSource]]) {
    mkdirSync(join(dir, "node_modules", name), { recursive: true });
    writeFileSync(join(dir, "node_modules", name, file), source);
  }
  const run = spawnSync(process.execPath, [SCRIPT, "http://localhost:1", "out", "/", ...flags], { cwd: dir, encoding: "utf8", env: { ...process.env, FAKE_ROOT: JSON.stringify(root), FAKE_CODE: JSON.stringify(code) } });
  return { status: run.status, stdout: run.stdout, report: JSON.parse(readFileSync(join(dir, "out", "report.json"), "utf8")) };
}

test("axe runs on a page whose policy refuses inline scripts", (t) => {
  const { status, stdout, report } = capture(t, axeFinding([
    { id: "link-name", impact: "serious", nodes: [1] },
    { id: "region", impact: "moderate", nodes: [1] },
  ]));
  assert.equal(status, 1);
  assert.equal(report.length, 4);
  for (const entry of report) {
    assert.deepEqual(entry.errors, []);
    assert.deepEqual(entry.violations, [{ id: "link-name", impact: "serious", nodes: 1 }]);
  }
  assert.match(stdout, /1 serious\/critical axe rules, 0 page errors/);
});

test("a clean page passes", (t) => {
  const { status, stdout } = capture(t, axeFinding([]));
  assert.equal(status, 0);
  assert.match(stdout, /0 serious\/critical axe rules, 0 page errors/);
});

test("a page where axe can't run says so and fails", (t) => {
  const { status, stdout, report } = capture(t, `throw new Error("axe is broken");`);
  assert.equal(status, 1);
  assert.match(stdout, /axe did not run, 1 page errors/);
  assert.doesNotMatch(stdout, /0 serious/);
  assert.ok(report.every((entry) => entry.violations === null));
});

const APP = { tokens: { "--target-touch": "44px" } };

test("an app page that scrolls on a desktop fails, and its phone layout may scroll", (t) => {
  const { status, stdout, report } = capture(t, axeFinding([]), { ...APP, scrollHeight: 1000 });
  assert.equal(status, 1);
  assert.match(stdout, /desktop light: overflow 0px, page scrolls 200px/);
  assert.deepEqual(report.map((entry) => [entry.viewport, entry.pageScroll]), [["desktop", 200], ["desktop", 200], ["phone", null], ["phone", null]]);
});

test("a page that fits passes; large pages, pages without the tokens and --allow-scroll may scroll", (t) => {
  assert.equal(capture(t, axeFinding([]), { ...APP, scrollHeight: 800 }).status, 0);
  for (const [root, flags] of [[{ ...APP, dataset: { size: "large" } }], [{}], [APP, ["--allow-scroll"]]]) {
    const run = capture(t, axeFinding([]), { ...root, scrollHeight: 5000 }, flags);
    assert.equal(run.status, 0);
    assert.doesNotMatch(run.stdout, /page scrolls/);
  }
});

test("a code block in one color fails and is named, unless plain is on purpose", (t) => {
  const plain = [[["const bed", "black"], [" = 4;\nsow();", "black"]]];
  const { status, stdout, report } = capture(t, axeFinding([]), {}, [], plain);
  assert.equal(status, 1);
  assert.match(stdout, /code block in one color: const bed = 4;\n/);
  assert.ok(report.every((entry) => entry.plainCode.length === 1));
  assert.equal(capture(t, axeFinding([]), {}, ["--allow-plain-code"], plain).status, 0);
  assert.equal(capture(t, axeFinding([]), {}, [], [[["const", "purple"], [" bed = 4;", "black"]]]).status, 0);
});
