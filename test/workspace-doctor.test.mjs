import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gather, rate, readSlots } from "../skills/workspace-doctor/scripts/doctor.mjs";
import { sync } from "../scripts/workspace-sync.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const script = join(root, "skills/workspace-doctor/scripts/doctor.mjs");
const SECRET = "sk-test-not-a-real-token-123";

function put(home, path, text) {
  mkdirSync(join(home, path, ".."), { recursive: true });
  writeFileSync(join(home, path), text);
}

/** A home folder with a little of everything, including a secret the report must never print. */
function fixtureHome() {
  const home = mkdtempSync(join(tmpdir(), "gf-doctor-home-"));
  put(home, ".claude/CLAUDE.md", "Be brief.\n");
  put(home, ".claude/settings.json", JSON.stringify({ permissions: { allow: ["Bash(ls:*)"], deny: ["Read(.env)"] }, hooks: { PreToolUse: [{ hooks: [{ command: "x" }] }] } }));
  put(home, ".claude.json", JSON.stringify({ mcpServers: { notion: { url: "https://example.test/mcp", headers: { Authorization: SECRET } } } }));
  put(home, ".codex/config.toml", `sandbox_mode = "workspace-write"\n[mcp_servers.notion]\nurl = "https://example.test/mcp?key=${SECRET}"\n[mcp_servers.notion.env]\nTOKEN = "${SECRET}"\n`);
  put(home, ".claude/skills/only-claude/SKILL.md", "---\nname: only-claude\ndescription: x\n---\n");
  put(home, ".claude/skills/shared/SKILL.md", "---\nname: shared\ndescription: x\n---\nv1\n");
  put(home, ".agents/skills/shared/SKILL.md", "---\nname: shared\ndescription: x\n---\nv2\n");
  put(home, ".codex/skills/old/SKILL.md", "---\nname: old\n---\n");
  return home;
}

/** Every file under a folder with its content, to prove a run changed nothing. */
function snapshot(dir) {
  const out = {};
  const walk = (d) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) walk(p);
      else out[relative(dir, p)] = readFileSync(p, "utf8");
    }
  };
  walk(dir);
  return out;
}

test("the slot table is read from standards/ai-workspace.md: 11 slots, each with its check", () => {
  const slots = readSlots(root);
  assert.equal(slots.length, 11);
  assert.deepEqual(slots.map((s) => s.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.ok(slots.every((s) => s.check.length > 10), "every slot has a check");
});

test("a run changes nothing in the home folder", () => {
  const home = fixtureHome();
  const before = snapshot(home);
  execFileSync("node", [script, "--home", home, "--platform", root]);
  execFileSync("node", [script, "--home", home, "--platform", root, "--json"]);
  assert.deepEqual(snapshot(home), before);
});

test("the report names connectors but never prints their settings or secrets", () => {
  const home = fixtureHome();
  const text = execFileSync("node", [script, "--home", home, "--platform", root]).toString();
  const json = execFileSync("node", [script, "--home", home, "--platform", root, "--json"]).toString();
  for (const out of [text, json]) {
    assert.ok(!out.includes(SECRET), "secret leaked");
    assert.ok(!out.includes("example.test"), "connector URL leaked");
  }
  assert.match(text, /notion/);
  assert.deepEqual(JSON.parse(json).connectors.codex, ["notion"]);
});

test("one row per slot, rating skill drift, legacy folders, rules and missing profile", async () => {
  const facts = await gather({ home: fixtureHome(), platform: root });
  const rows = rate(facts);
  assert.equal(rows.length, 11);
  const by = Object.fromEntries(rows.map((r) => [r.n, r]));
  assert.ok(rows.every((r) => ["good", "weak", "empty", "judge"].includes(r.rating)));
  assert.equal(by[2].rating, "weak", "only Claude Code has rules");
  assert.equal(by[3].rating, "weak");
  assert.match(by[3].found, /only in Claude Code: only-claude/);
  assert.match(by[3].found, /different copies: shared/);
  assert.match(by[3].found, /older ~\/\.codex\/skills: old/);
  assert.equal(by[6].rating, "weak", "hooks only in Claude Code");
  assert.equal(by[11].rating, "empty", "no machine profile");
  assert.equal(by[7].rating, "judge");
});

test("after workspace-sync --write, slot 11 is good and slot 3 has no gaps", async () => {
  const home = mkdtempSync(join(tmpdir(), "gf-doctor-synced-"));
  sync({ home, profileName: "personal", root, dryRun: false });
  const by = Object.fromEntries(rate(await gather({ home })).map((r) => [r.n, r]));
  assert.equal(by[11].rating, "good", by[11].found);
  assert.equal(by[3].rating, "good", by[3].found);
});

test("on the work profile the doctor names no brand skill", async () => {
  const home = mkdtempSync(join(tmpdir(), "gf-doctor-work-"));
  sync({ home, profileName: "work", root, dryRun: false });
  const facts = await gather({ home });
  assert.equal(facts.profile, "work");
  assert.ok(![...facts.skills.claude, ...facts.skills.codex].some((n) => n.startsWith("gemsforge-")));
  assert.ok(facts.skills.claude.includes("workspace-doctor"));
});

test("the skill ships 2–3 test prompts in skill-creator's case-folder layout", () => {
  const evals = join(root, "skills/workspace-doctor/evals");
  const cases = readdirSync(evals);
  assert.ok(cases.length >= 2 && cases.length <= 3, `${cases.length} cases`);
  for (const name of cases) {
    assert.match(readFileSync(join(evals, name, "case.yaml"), "utf8"), new RegExp(`^schema_version: "1.1"\\nname: ${name}\\n`));
    assert.match(readFileSync(join(evals, name, "prompt.md"), "utf8"), /^---\n[\s\S]*?\n---\n\n\S/);
    assert.ok(readdirSync(join(evals, name, "graders")).length >= 1);
  }
});
