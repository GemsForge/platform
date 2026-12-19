import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { skillLayer, sync } from "../scripts/workspace-sync.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const skill = join(root, "skills/session-wrap");
const text = readFileSync(join(skill, "SKILL.md"), "utf8");

test("session-wrap is a brand skill: the personal profile gets it, the work profile never does", () => {
  assert.equal(skillLayer(text), "brand");
  const work = sync({ home: mkdtempSync(join(tmpdir(), "gf-wrap-work-")), profileName: "work", root });
  assert.ok(!work.rows.some((r) => r.name === "session-wrap"));
  assert.ok(work.writes.every((w) => !w.path.includes("session-wrap")));
  const personal = sync({ home: mkdtempSync(join(tmpdir(), "gf-wrap-personal-")), profileName: "personal", root });
  assert.ok(personal.rows.find((r) => r.name === "session-wrap")?.wanted);
});

test("it drafts and never sends without a yes in this chat", () => {
  assert.match(text, /\*\*Never:\*\* send the email, or any message, without the owner's yes to that draft, given in this chat after it is shown/);
  assert.match(text, /The request that started the wrap-up doesn't count/);
  assert.match(text, /Send only on a yes to this draft/);
  assert.match(text, /With no profile .* ask which computer this is/);
  assert.match(text, /stop and say this skill is for the personal computer/);
});

test("session-wrap ships 2–3 test prompts in skill-creator's case-folder layout", () => {
  const evals = join(skill, "evals");
  const cases = readdirSync(evals);
  assert.ok(cases.length >= 2 && cases.length <= 3, `${cases.length} cases`);
  for (const name of cases) {
    assert.match(readFileSync(join(evals, name, "case.yaml"), "utf8"), new RegExp(`^schema_version: "1.1"\\nname: ${name}\\n`));
    assert.ok(readdirSync(join(evals, name, "graders")).length >= 1);
  }
});
