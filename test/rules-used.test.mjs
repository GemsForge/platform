import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { classify, formatLine, gitDir, record, report } from "../scripts/hooks/rules-used.mjs";
import { apply, mergeSettings } from "../scripts/install.mjs";

/** A throwaway checkout with a .git folder and an AGENTS.md block marker. */
function repo() {
  const dir = mkdtempSync(join(tmpdir(), "gf-rules-"));
  mkdirSync(join(dir, ".git"));
  writeFileSync(join(dir, "AGENTS.md"), "<!-- gemsforge:agents-block:start v9.1.0 -->\nx\n<!-- gemsforge:agents-block:end -->\n");
  return dir;
}

test("classify picks out roles, skills and standards, and ignores everything else", () => {
  assert.deepEqual(classify("Skill", { skill: "anthropic-skills:verify-ui" }), { kind: "skills", name: "verify-ui" });
  assert.deepEqual(classify("Read", { file_path: "/r/.github/agents/builder.agent.md" }), { kind: "roles", name: "builder" });
  assert.deepEqual(classify("Read", { file_path: "/r/.agents/skills/refine-story/SKILL.md" }), { kind: "skills", name: "refine-story" });
  assert.deepEqual(classify("Read", { file_path: "/p/standards/testing.md" }), { kind: "standards", name: "testing" });
  assert.equal(classify("Read", { file_path: "/r/src/app.ts" }), null);
  assert.equal(classify("Bash", { command: "cat x" }), null);
  assert.equal(classify("Read", {}), null);
});

test("record logs each rule once inside .git, and report prints the line", () => {
  const dir = repo();
  const base = { session_id: "s-1", cwd: dir };
  record({ ...base, tool_name: "Read", tool_input: { file_path: join(dir, ".github/agents/builder.agent.md") } });
  record({ ...base, tool_name: "Skill", tool_input: { skill: "refine-story" } });
  record({ ...base, tool_name: "Skill", tool_input: { skill: "refine-story" } });
  record({ ...base, tool_name: "Read", tool_input: { file_path: join(dir, "README.md") } });
  const log = JSON.parse(readFileSync(join(dir, ".git/gemsforge/rules-used/s-1.json"), "utf8"));
  assert.deepEqual([log.roles, log.skills, log.standards], [["builder"], ["refine-story"], []]);
  assert.equal(report(dir, "s-1"), "Rules used: block v9.1.0 · role builder · skills refine-story · agent Claude Code");
  assert.equal(report(dir), report(dir, "s-1"), "with no session, the newest log is used");
});

test("report says none when nothing was recorded", () => {
  assert.equal(report(repo(), "missing"), "Rules used: block v9.1.0 · role none · skills none · agent Claude Code");
  assert.equal(formatLine({ roles: [], skills: ["a"], standards: ["security"] }, "v1"), "Rules used: block v1 · role none · skills a · standards security · agent Claude Code");
});

test("a damaged session log is started over by record and read as empty by report", () => {
  const dir = repo();
  const logs = join(dir, ".git/gemsforge/rules-used");
  mkdirSync(logs, { recursive: true });
  writeFileSync(join(logs, "bad.json"), "{not json");
  assert.equal(report(dir), "Rules used: block v9.1.0 · role none · skills none · agent Claude Code");
  record({ session_id: "bad", cwd: dir, tool_name: "Skill", tool_input: { skill: "verify-ui" } });
  assert.equal(report(dir, "bad"), "Rules used: block v9.1.0 · role none · skills verify-ui · agent Claude Code");
});

test("a worktree's .git file is followed to its git directory", () => {
  const dir = repo();
  const wt = mkdtempSync(join(tmpdir(), "gf-wt-"));
  writeFileSync(join(wt, ".git"), `gitdir: ${join(dir, ".git")}\n`);
  assert.equal(gitDir(wt), join(dir, ".git"));
});

test("the hook never fails a tool call, even on bad input", () => {
  const script = new URL("../scripts/hooks/rules-used.mjs", import.meta.url).pathname;
  for (const input of ["not json", "{}", JSON.stringify({ tool_name: "Skill", tool_input: { skill: "x" } })]) {
    const run = spawnSync(process.execPath, [script, "record"], { input, encoding: "utf8" });
    assert.equal(run.status, 0, input);
  }
});

test("the installer copies the hook and wires it into settings, keeping other hooks", () => {
  const dir = repo();
  mkdirSync(join(dir, ".claude"), { recursive: true });
  const other = { matcher: "Bash", hooks: [{ type: "command", command: "echo hi" }] };
  writeFileSync(join(dir, ".claude/settings.json"), JSON.stringify({ hooks: { PostToolUse: [other], Stop: [] }, model: "x" }));
  apply(dir);
  const settings = JSON.parse(readFileSync(join(dir, ".claude/settings.json"), "utf8"));
  assert.equal(settings.model, "x");
  assert.deepEqual(settings.hooks.Stop, []);
  assert.equal(settings.hooks.PostToolUse.length, 2);
  assert.deepEqual(settings.hooks.PostToolUse[0], other);
  assert.equal(settings.hooks.PostToolUse[1].matcher, "Skill|Read");
  assert.match(settings.hooks.PostToolUse[1].hooks[0].command, /\.claude\/hooks\/rules-used\.mjs" record$/);
  const hook = join(dir, ".claude/hooks/rules-used.mjs");
  assert.match(readFileSync(hook, "utf8"), /^#!.*\n\/\/ Managed by GemsForge\/platform v/);
  assert.deepEqual(apply(dir).changed, []);

  // The installed copy works end to end: hook input in, line out.
  const event = { session_id: "e2e", cwd: dir, tool_name: "Skill", tool_input: { skill: "verify-ui" } };
  execFileSync(process.execPath, [hook, "record"], { input: JSON.stringify(event) });
  const line = execFileSync(process.execPath, [hook, "report", "e2e"], { cwd: dir, encoding: "utf8" }).trim();
  assert.match(line, /^Rules used: block v\d+\.\d+\.\d+ · role none · skills verify-ui · agent Claude Code$/);
  assert.ok(existsSync(join(dir, ".git/gemsforge/rules-used/e2e.json")));
});

test("an older copy of the hook entry is replaced, not duplicated", () => {
  const old = JSON.stringify({ hooks: { PostToolUse: [{ matcher: "Skill", hooks: [{ type: "command", command: "node old/rules-used.mjs record" }] }] } });
  const merged = JSON.parse(mergeSettings(old));
  assert.equal(merged.hooks.PostToolUse.length, 1);
  assert.equal(merged.hooks.PostToolUse[0].matcher, "Skill|Read");
});

test("the hook runs when started through a symlinked path, as on macOS /var temp folders", () => {
  const real = mkdtempSync(join(tmpdir(), "gf-real-"));
  const link = join(mkdtempSync(join(tmpdir(), "gf-link-")), "here");
  symlinkSync(real, link);
  copyFileSync(new URL("../scripts/hooks/rules-used.mjs", import.meta.url), join(real, "rules-used.mjs"));
  const line = execFileSync(process.execPath, [join(link, "rules-used.mjs"), "report", "none"], { cwd: repo(), encoding: "utf8" }).trim();
  assert.equal(line, "Rules used: block v9.1.0 · role none · skills none · agent Claude Code");
});
