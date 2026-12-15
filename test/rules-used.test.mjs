import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { classify, classifyAll, currentSession, formatLine, gitDir, record, report } from "../scripts/hooks/rules-used.mjs";
import { apply, codexHookCommand, mergeCodexHooks, mergeSettings, scriptHash } from "../scripts/install.mjs";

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
  assert.match(readFileSync(hook, "utf8"), /^#!.*\n\/\/ Managed by GemsForge\/platform \(/);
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

test("classifyAll finds every rule file a Codex shell command opens", () => {
  const cmd = "sed -n 1,80p .github/agents/builder.agent.md && cat .agents/skills/verify-ui/SKILL.md 'standards/testing.md'";
  assert.deepEqual(classifyAll("Bash", { command: cmd }), [
    { kind: "roles", name: "builder" },
    { kind: "skills", name: "verify-ui" },
    { kind: "standards", name: "testing" },
  ]);
  assert.deepEqual(classifyAll("Bash", { command: ["cat", "agents/roles/reviewer.agent.md"] }), [{ kind: "roles", name: "reviewer" }]);
  assert.deepEqual(classifyAll("Bash", { command: "npm test" }), []);
  assert.deepEqual(classifyAll("Bash", { command: "ls myskills/x/SKILL.md" }), []);
  assert.deepEqual(classifyAll("Bash", { command: "cp skills/a/SKILL.md.bak x.agent.md.orig standards/t.md.orig" }), []);
  assert.deepEqual(classifyAll("Skill", { skill: "refine-story" }), [{ kind: "skills", name: "refine-story" }]);
});

test("a Codex event is logged with agent Codex and reported that way", () => {
  const dir = repo();
  record({ session_id: "cx1", cwd: dir, tool_name: "Bash", tool_input: { command: "cat .github/agents/reviewer.agent.md" } }, "Codex");
  assert.equal(report(dir, "cx1"), "Rules used: block v9.1.0 · role reviewer · skills none · agent Codex");
});

const HASH = "a".repeat(64);

test("mergeCodexHooks adds the hook once and keeps other hooks", () => {
  const other = { matcher: "apply_patch", hooks: [{ type: "command", command: "echo hi" }] };
  const once = mergeCodexHooks(JSON.stringify({ description: "mine", hooks: { PostToolUse: [other], Stop: [] } }), HASH);
  const config = JSON.parse(once);
  assert.equal(config.description, "mine");
  assert.deepEqual(config.hooks.Stop, []);
  assert.deepEqual(config.hooks.PostToolUse[0], other);
  assert.equal(config.hooks.PostToolUse[1].matcher, "Bash");
  assert.match(config.hooks.PostToolUse[1].hooks[0].command, /\.claude\/hooks\/rules-used\.mjs" record --agent Codex$/);
  assert.equal(mergeCodexHooks(once, HASH), once);
  assert.equal(JSON.parse(mergeCodexHooks(null, HASH)).hooks.PostToolUse.length, 1);
});

test("the installer writes .codex/hooks.json, and the installed hook records a Codex event end to end", () => {
  const dir = repo();
  apply(dir);
  const config = JSON.parse(readFileSync(join(dir, ".codex/hooks.json"), "utf8"));
  const command = config.hooks.PostToolUse.at(-1).hooks[0].command;
  assert.match(command, /record --agent Codex$/);
  assert.deepEqual(apply(dir).changed, []);
  const event = { session_id: "cx-e2e", cwd: dir, tool_name: "Bash", tool_input: { command: "cat .agents/skills/refine-story/SKILL.md" } };
  execFileSync("/bin/sh", ["-c", command], { cwd: dir, input: JSON.stringify(event) });
  const line = execFileSync(process.execPath, [join(dir, ".claude/hooks/rules-used.mjs"), "report", "cx-e2e"], { cwd: dir, encoding: "utf8" }).trim();
  assert.match(line, /^Rules used: block v\d+\.\d+\.\d+ · role none · skills refine-story · agent Codex$/);
});

test("a changed hook script is not run, and the shell call still succeeds", () => {
  const dir = repo();
  apply(dir);
  const command = JSON.parse(readFileSync(join(dir, ".codex/hooks.json"), "utf8")).hooks.PostToolUse.at(-1).hooks[0].command;
  const script = join(dir, ".claude/hooks/rules-used.mjs");
  const marker = join(dir, "ran.txt");
  writeFileSync(script, `${readFileSync(script, "utf8")}\nwriteFileSync(${JSON.stringify(marker)}, "ran");\n`);
  const event = { session_id: "cx-changed", cwd: dir, tool_name: "Bash", tool_input: { command: "cat standards/testing.md" } };
  const run = spawnSync("/bin/sh", ["-c", command], { cwd: dir, input: JSON.stringify(event), encoding: "utf8" });
  assert.equal(run.status, 0);
  assert.match(run.stderr, /GemsForge hook not run/);
  assert.ok(!existsSync(marker), "the changed script ran");
  assert.ok(!existsSync(join(dir, ".git/gemsforge/rules-used/cx-changed.json")));
});

test("a script change changes the Codex hook, and a block version bump alone doesn't", () => {
  const root = mkdtempSync(join(tmpdir(), "gf-root-"));
  for (const dir of ["agents/roles", "skills", "templates/design", "scripts/hooks"]) mkdirSync(join(root, dir), { recursive: true });
  for (const name of ["DESIGN-BRIEF.md", "design-prompt.md"]) writeFileSync(join(root, "templates/design", name), "x\n");
  const block = (v) => writeFileSync(join(root, "agents/AGENTS-block.md"), `<!-- gemsforge:agents-block:start ${v} -->\nx\n<!-- gemsforge:agents-block:end -->\n`);
  const source = join(root, "scripts/hooks/rules-used.mjs");
  writeFileSync(source, "#!/usr/bin/env node\n// one\n");
  block("v1.0.0");
  const dir = repo();
  apply(dir, { root });
  const hooks = () => readFileSync(join(dir, ".codex/hooks.json"), "utf8");
  const first = hooks();
  block("v1.1.0");
  assert.deepEqual(apply(dir, { root }).changed, ["AGENTS.md"]);
  assert.equal(hooks(), first);
  writeFileSync(source, "#!/usr/bin/env node\n// two\n");
  assert.deepEqual(apply(dir, { root }).changed.sort(), [".claude/hooks/rules-used.mjs", ".codex/hooks.json"]);
  assert.notEqual(hooks(), first);
});

test("the platform's own Codex hook carries the current script's fingerprint", () => {
  const own = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  assert.ok(own(".codex/hooks.json").includes(scriptHash(own("scripts/hooks/rules-used.mjs"))), "run `node scripts/install.mjs .`");
  assert.throws(() => codexHookCommand("x.mjs", undefined), /SHA-256/);
});

test("a missing hook script doesn't break the shell call", () => {
  const dir = repo();
  const run = spawnSync("/bin/sh", ["-c", codexHookCommand("gone.mjs", HASH)], { cwd: dir, input: "x".repeat(500_000), encoding: "utf8" });
  assert.equal(run.error, undefined, "a large event must not break the pipe");
  assert.equal(run.status, 0);
  assert.equal(run.stderr.trim(), "GemsForge hook not run: its script is missing or changed since this hook was installed.");
});

test("a checkout with Windows line endings still runs the hook", () => {
  const dir = repo();
  apply(dir);
  const command = JSON.parse(readFileSync(join(dir, ".codex/hooks.json"), "utf8")).hooks.PostToolUse.at(-1).hooks[0].command;
  const script = join(dir, ".claude/hooks/rules-used.mjs");
  writeFileSync(script, readFileSync(script, "utf8").replaceAll("\n", "\r\n"));
  const event = { session_id: "cx-crlf", cwd: dir, tool_name: "Bash", tool_input: { command: "cat standards/testing.md" } };
  const run = spawnSync("/bin/sh", ["-c", command], { cwd: dir, input: JSON.stringify(event), encoding: "utf8" });
  assert.equal(run.stderr, "");
  assert.ok(existsSync(join(dir, ".git/gemsforge/rules-used/cx-crlf.json")));
});

test("another command in the same hook entry is kept, for Codex and Claude Code", () => {
  const mine = { type: "command", command: "echo mine" };
  const shared = JSON.stringify({ hooks: { PostToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "node x/rules-used.mjs record" }, mine] }] } });
  for (const merged of [mergeCodexHooks(shared, HASH), mergeSettings(shared)]) {
    const post = JSON.parse(merged).hooks.PostToolUse;
    assert.equal(post.length, 2);
    assert.deepEqual(post[0], { matcher: "Bash", hooks: [mine] });
  }
});

test("report uses the running session's log, and never another session's", () => {
  const dir = repo();
  const script = new URL("../scripts/hooks/rules-used.mjs", import.meta.url).pathname;
  const { CODEX_THREAD_ID: _c, CLAUDE_CODE_SESSION_ID: _s, ...clean } = process.env;
  const run = (env, ...args) => execFileSync(process.execPath, [script, "report", ...args], { cwd: dir, env: { ...clean, ...env }, encoding: "utf8" }).trim();
  record({ session_id: "claude-1", cwd: dir, tool_name: "Skill", tool_input: { skill: "verify-ui" } });
  assert.equal(run({ CODEX_THREAD_ID: "codex-1" }), "Rules used: block v9.1.0 · role none · skills none · agent Codex");
  assert.match(run({ CLAUDE_CODE_SESSION_ID: "claude-1" }), /skills verify-ui · agent Claude Code$/);
  assert.match(run({}), /skills verify-ui · agent Claude Code$/, "run by hand, the newest log is used");
  const both = { CODEX_THREAD_ID: "codex-1", CLAUDE_CODE_SESSION_ID: "claude-1" };
  assert.match(run(both), /skills none · agent Codex$/, "Codex started by Claude Code");
  assert.match(run(both, "--agent", "Claude Code"), /skills verify-ui · agent Claude Code$/, "Claude Code started by Codex");
  assert.match(run({ CODEX_THREAD_ID: "codex-1" }, "codex-1"), /skills none · agent Codex$/);
  assert.match(run({}, "--agent", "Codex"), /skills none · agent Codex$/);
  assert.deepEqual(currentSession({}), {});
});
