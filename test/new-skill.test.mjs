import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { LAYERS, skillLayer } from "../scripts/workspace-sync.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const skill = join(root, "skills/new-skill");

test("new-skill is a core skill, so every computer gets it", () => {
  assert.equal(skillLayer(readFileSync(join(skill, "SKILL.md"), "utf8")), "core");
});

test("the template has the standard front matter and names a layer slot", () => {
  const text = readFileSync(join(skill, "template/SKILL.template.md"), "utf8");
  assert.match(text, /^---\nname: <skill-name>\ndescription: .+ Use when .+\nmetadata:\n {2}layer: <core \| general \| engine \| brand>\n---\n/);
  for (const layer of LAYERS) {
    assert.equal(skillLayer(text.replace(/<core \| general \| engine \| brand>/, layer)), layer);
  }
});

test("the template is not itself a skill folder the tools would load", () => {
  assert.ok(!readdirSync(join(skill, "template")).includes("SKILL.md"));
});

test("new-skill ships 2–3 test prompts in skill-creator's case-folder layout", () => {
  const evals = join(skill, "evals");
  const cases = readdirSync(evals);
  assert.ok(cases.length >= 2 && cases.length <= 3, `${cases.length} cases`);
  for (const name of cases) {
    assert.match(readFileSync(join(evals, name, "case.yaml"), "utf8"), new RegExp(`^schema_version: "1.1"\\nname: ${name}\\n`));
    assert.match(readFileSync(join(evals, name, "prompt.md"), "utf8"), /^---\n[\s\S]*?\n---\n\n\S/);
    assert.ok(readdirSync(join(evals, name, "graders")).length >= 1);
  }
});

test("the work-computer path keeps skills out of repositories and skips Notion", () => {
  const text = readFileSync(join(skill, "SKILL.md"), "utf8");
  assert.match(text, /~\/\.gemsforge\/local-skills\/<name>\//);
  assert.match(text, /Skip this step on a `work` profile/);
});

test("every home still names a layer: the machine-only home is not a layer", () => {
  const text = readFileSync(join(skill, "SKILL.md"), "utf8");
  assert.ok(!/^\| none \|/m.test(text), "no 'none' layer row");
  assert.match(text, /every skill names a layer, wherever it lives/);
  assert.match(text, /Work profile always \(usually layer `general`\)/);
});

test("the template passes the scannability check, and step 2 drops its managed note", async () => {
  const { check } = await import("../scripts/check-scannability.mjs");
  const text = readFileSync(join(skill, "template/SKILL.template.md"), "utf8");
  assert.deepEqual(check(text), []);
  assert.match(readFileSync(join(skill, "SKILL.md"), "utf8"), /delete its "Managed by GemsForge\/platform" line/);
});
