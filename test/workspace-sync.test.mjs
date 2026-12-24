import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { TOOL_MATCHER } from "../scripts/hooks/guard.mjs";
import { ASK_RULES, CLAUDE_SETTINGS, CODEX_CONFIG, CODEX_HOOKS, CODEX_PROFILE_BLOCK, CODEX_RULES, CODEX_RULES_TEXT, mergeCodexConfig, GUARD_TARGET, LAYERS, listSkills, MACHINE_FILE, planSettings, planSync, PLUGIN_SKILLS, pluginRootOf, readMachine, readProfile, report, skillLayer, sync } from "../scripts/workspace-sync.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const freshHome = () => mkdtempSync(join(tmpdir(), "gf-sync-home-"));
const statuses = (result, name) => result.rows.find((r) => r.name === name)?.copies ?? {};

test("skillLayer reads metadata.layer and treats a missing or unknown layer as brand", () => {
  assert.equal(skillLayer("---\nname: a\ndescription: b\nmetadata:\n  layer: core\n---\n"), "core");
  assert.equal(skillLayer("---\nname: a\nmetadata:\n  author: x\n  layer: \"general\"\n---\n"), "general");
  assert.equal(skillLayer("---\nname: a\ndescription: b\n---\n"), "brand");
  assert.equal(skillLayer("---\nname: a\nmetadata:\n  layer: everyone\n---\n"), "brand");
  assert.equal(skillLayer("no front matter"), "brand");
  assert.equal(skillLayer("---\nname: a\nmetadata:\n  other:\n    layer: core\n---\n"), "brand", "a nested layer must not count");
});

test("every platform skill names a known layer", () => {
  for (const name of readdirSync(join(root, "skills"))) {
    const text = readFileSync(join(root, "skills", name, "SKILL.md"), "utf8");
    assert.match(text, /\nmetadata:\n {2}layer: [a-z]+\n/, `${name} has no metadata.layer`);
    assert.ok(LAYERS.includes(skillLayer(text)), name);
  }
});

test("the work profile is brand-free and names nothing but its layers", () => {
  const work = readProfile("work", root);
  assert.deepEqual(Object.keys(work).sort(), ["layers", "name"]);
  assert.ok(!work.layers.includes("brand") && !work.layers.includes("engine"));
  const result = sync({ home: freshHome(), profileName: "work", root });
  const names = result.rows.filter((r) => r.wanted).map((r) => r.name);
  assert.ok(!names.some((n) => n.startsWith("gemsforge-")), names.join(", "));
  assert.ok(!names.includes("session-wrap"));
  assert.ok(result.writes.every((w) => !/gemsforge-|session-wrap/.test(w.path)));
});

test("dry run is the default and writes nothing", () => {
  const home = freshHome();
  const result = sync({ home, profileName: "personal", root });
  assert.equal(result.dryRun, true);
  assert.ok(result.writes.length > 0);
  assert.deepEqual(readdirSync(home), []);
  assert.equal(statuses(result, "refine-story")[".claude/skills"], "missing");
  assert.match(report(result), /--write/);
});

test("--write installs both folders, saves the profile, and a second run changes nothing", () => {
  const home = freshHome();
  sync({ home, profileName: "personal", root, dryRun: false });
  for (const dir of [".claude/skills", ".agents/skills"]) {
    const text = readFileSync(join(home, dir, "refine-story/SKILL.md"), "utf8");
    assert.match(text, /Managed by GemsForge\/platform/);
  }
  assert.equal(JSON.parse(readFileSync(join(home, MACHINE_FILE), "utf8")).profile, "personal");
  const again = sync({ home, root });
  assert.equal(again.writes.length, 0);
  assert.equal(again.removals.length, 0);
  assert.equal(statuses(again, "refine-story")[".agents/skills"], "current");
});

test("no profile anywhere is an error, not a guess", () => {
  assert.throws(() => sync({ home: freshHome(), root }), /--profile personal or --profile work/);
  assert.throws(() => sync({ home: freshHome(), profileName: "nope", root }), /No profile "nope"/);
});

test("an edited managed copy is outdated, and a stale file in it is removed on write", () => {
  const home = freshHome();
  sync({ home, profileName: "personal", root, dryRun: false });
  const dir = join(home, ".claude/skills/refine-story");
  writeFileSync(join(dir, "SKILL.md"), `${readFileSync(join(dir, "SKILL.md"), "utf8")}\nlocal edit\n`);
  writeFileSync(join(dir, "old.md"), "stale");
  assert.equal(statuses(sync({ home, root }), "refine-story")[".claude/skills"], "outdated");
  sync({ home, root, dryRun: false });
  assert.ok(!existsSync(join(dir, "old.md")));
  assert.equal(statuses(sync({ home, root }), "refine-story")[".claude/skills"], "current");
});

test("a same-named skill the owner made is left alone unless --force", () => {
  const home = freshHome();
  const dir = join(home, ".agents/skills/refine-story");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "SKILL.md"), "---\nname: refine-story\n---\nmine\n");
  const result = sync({ home, profileName: "personal", root, dryRun: false });
  assert.equal(statuses(result, "refine-story")[".agents/skills"], "yours");
  assert.equal(readFileSync(join(dir, "SKILL.md"), "utf8"), "---\nname: refine-story\n---\nmine\n");
  sync({ home, root, dryRun: false, force: true });
  assert.match(readFileSync(join(dir, "SKILL.md"), "utf8"), /Managed by GemsForge/);
});

test("switching to work reports brand copies, and --prune removes only managed ones", () => {
  const home = freshHome();
  sync({ home, profileName: "personal", root, dryRun: false });
  const mine = join(home, ".claude/skills/my-own");
  mkdirSync(mine, { recursive: true });
  writeFileSync(join(mine, "SKILL.md"), "---\nname: my-own\n---\n");
  const kept = sync({ home, profileName: "work", root, dryRun: false });
  assert.equal(statuses(kept, "email")[".claude/skills"], "not in profile");
  assert.ok(existsSync(join(home, ".claude/skills/email")));
  sync({ home, root, dryRun: false, prune: true });
  assert.ok(!existsSync(join(home, ".claude/skills/email")));
  assert.ok(!existsSync(join(home, ".agents/skills/refine-story")));
  assert.ok(existsSync(join(mine, "SKILL.md")));
});

test("machine-only skills install on this computer whatever their layer", () => {
  const home = freshHome();
  const local = join(home, ".gemsforge/local-skills/team-notes");
  mkdirSync(local, { recursive: true });
  writeFileSync(join(local, "SKILL.md"), "---\nname: team-notes\ndescription: x\n---\nBody\n");
  const result = sync({ home, profileName: "work", root, dryRun: false });
  const row = result.rows.find((r) => r.name === "team-notes");
  assert.equal(row.source, "local");
  assert.equal(row.wanted, true);
  assert.match(readFileSync(join(home, ".agents/skills/team-notes/SKILL.md"), "utf8"), /local-skills\/team-notes/);
});

/** A throwaway platform with one skill per layer, plus one with no layer. */
function fixtureRoot() {
  const dir = mkdtempSync(join(tmpdir(), "gf-sync-root-"));
  cpSync(join(root, "agents/AGENTS-block.md"), join(dir, "agents/AGENTS-block.md"));
  cpSync(join(root, "profiles"), join(dir, "profiles"), { recursive: true });
  cpSync(join(root, "scripts/hooks/guard.mjs"), join(dir, "scripts/hooks/guard.mjs"));
  for (const layer of [...LAYERS, null]) {
    const name = `skill-${layer ?? "none"}`;
    mkdirSync(join(dir, "skills", name), { recursive: true });
    const meta = layer ? `metadata:\n  layer: ${layer}\n` : "";
    writeFileSync(join(dir, "skills", name, "SKILL.md"), `---\nname: ${name}\ndescription: x\n${meta}---\nBody\n`);
  }
  return dir;
}

test("work installs only core and general skills; personal installs all", () => {
  const fixture = fixtureRoot();
  const work = sync({ home: freshHome(), profileName: "work", root: fixture, dryRun: false });
  assert.deepEqual(work.rows.filter((r) => r.wanted).map((r) => r.name), ["skill-core", "skill-general"]);
  assert.deepEqual(work.skipped, ["skill-brand", "skill-engine", "skill-none"]);
  assert.match(report(work), /Left out by this profile:\*\* 3 skill/);
  const personal = sync({ home: freshHome(), profileName: "personal", root: fixture });
  assert.equal(personal.rows.filter((r) => r.wanted).length, 5);
});

test("a same-named folder without SKILL.md is the owner's: nothing in it is deleted", () => {
  const home = freshHome();
  const dir = join(home, ".claude/skills/refine-story");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "my-notes.md"), "mine");
  const result = sync({ home, profileName: "personal", root, dryRun: false });
  assert.equal(statuses(result, "refine-story")[".claude/skills"], "yours");
  assert.equal(readFileSync(join(dir, "my-notes.md"), "utf8"), "mine");
});

test("a managed copy whose source is gone shows as retired, and --prune removes it", () => {
  const fixture = fixtureRoot();
  const home = freshHome();
  sync({ home, profileName: "personal", root: fixture, dryRun: false });
  rmSync(join(fixture, "skills/skill-core"), { recursive: true });
  const dry = sync({ home, root: fixture });
  assert.equal(statuses(dry, "skill-core")[".agents/skills"], "retired");
  assert.ok(existsSync(join(home, ".agents/skills/skill-core")));
  sync({ home, root: fixture, dryRun: false, prune: true });
  assert.ok(!existsSync(join(home, ".agents/skills/skill-core")));
});

test("a user skill folder linked to the platform's own skills is never written to", () => {
  const fixture = fixtureRoot();
  const home = freshHome();
  mkdirSync(join(home, ".claude/skills"), { recursive: true });
  // "junction" lets the test run on Windows without admin rights; other systems ignore it.
  symlinkSync(join(fixture, "skills/skill-core"), join(home, ".claude/skills/skill-core"), "junction");
  const before = readFileSync(join(fixture, "skills/skill-core/SKILL.md"), "utf8");
  const result = sync({ home, profileName: "personal", root: fixture, dryRun: false, force: true, prune: true });
  assert.equal(statuses(result, "skill-core")[".claude/skills"], "linked");
  assert.equal(readFileSync(join(fixture, "skills/skill-core/SKILL.md"), "utf8"), before);
});

/** The gemsforge plugin as workspace-doctor reports it, carrying two of the platform's skills under its own names. */
const gemsforgePlugin = { name: "ai-workspace-kit", sources: ["desktop app"], skills: ["refine-story", "email"] };

test("platform skills that a plugin ships record it in their front matter", async () => {
  const { skillPlugin } = await import("../skills/workspace-doctor/scripts/plugins.mjs");
  const expected = {
    "design-brief": "design-brief", "refine-story": "refine-story", "setup-repo-board": "setup-repo-board", "verify-ui": "verify-ui",
    "visuals": "visuals", "docs": "docs", "email": "email", "posts": "posts",
  };
  for (const [name, inPlugin] of Object.entries(expected)) {
    const text = readFileSync(join(root, "skills", name, "SKILL.md"), "utf8");
    assert.deepEqual(skillPlugin(text), { plugin: "ai-workspace-kit", skill: inPlugin }, name);
  }
  assert.equal(skillPlugin("---\nname: a\nmetadata:\n  layer: core\n---\n"), null);
  assert.equal(skillPlugin("---\nname: a\nmetadata:\n  other:\n    plugin: x/y\n---\n"), null, "a nested plugin must not count");
  assert.deepEqual(skillPlugin("---\nname: a\nmetadata:\n  layer: core\n\n  plugin: x/y # note\n---\n"), { plugin: "x", skill: "y" }, "blank line and comment");
  assert.deepEqual(skillPlugin("---\r\nname: a\r\nmetadata:\r\n  plugin: 'x/y'\r\n---\r\n"), { plugin: "x", skill: "y" });
  assert.equal(skillPlugin("---\nname: a\nmetadata:\n  plugin: 'x/y\"\n---\n"), null, "mismatched quotes");
});

test("a skill a Claude Code plugin ships is 'via plugin' there and still written for Codex", () => {
  const home = freshHome();
  const result = sync({ home, profileName: "personal", root, dryRun: false, plugins: { claude: [gemsforgePlugin], codex: [] } });
  assert.deepEqual(statuses(result, "refine-story"), { ".claude/skills": "via plugin", ".agents/skills": "missing" });
  assert.deepEqual(statuses(result, "email"), { ".claude/skills": "via plugin", ".agents/skills": "missing" });
  assert.equal(result.rows.find((r) => r.name === "email").plugin, "ai-workspace-kit/email");
  const promo = sync({ home: freshHome(), profileName: "personal", root, plugins: { claude: [{ name: "gemsforge-promo", sources: ["desktop app"], skills: ["gemsforge-promo"] }], codex: [] } });
  assert.deepEqual(statuses(promo, "promo"), { ".claude/skills": "via plugin", ".agents/skills": "missing" }, "matched by the recorded name, not by guessing");
  assert.ok(!existsSync(join(home, ".claude/skills/refine-story")));
  assert.ok(!existsSync(join(home, ".claude/skills/email")));
  assert.ok(existsSync(join(home, ".agents/skills/email/SKILL.md")));
  assert.equal(statuses(result, "verify-ui")[".claude/skills"], "missing", "a skill the plugin doesn't carry is written");
  assert.match(report(result), /\| refine-story \| engine \| via plugin \| missing \|/);
});

test("a Codex plugin that ships the skill keeps it out of ~/.agents/skills too", () => {
  const result = sync({ home: freshHome(), profileName: "personal", root, plugins: { claude: [], codex: [gemsforgePlugin] } });
  assert.deepEqual(statuses(result, "refine-story"), { ".claude/skills": "missing", ".agents/skills": "via plugin" });
});

test("a plugin that isn't loaded, or lacks the skill, doesn't count", () => {
  const other = { name: "elsewhere", sources: ["settings"], skills: ["refine-story"] };
  const thin = { name: "ai-workspace-kit", sources: ["desktop app"], skills: ["rename-chat"] };
  for (const claude of [[], [other], [thin]]) {
    const result = sync({ home: freshHome(), profileName: "personal", root, plugins: { claude, codex: [] } });
    assert.equal(statuses(result, "refine-story")[".claude/skills"], "missing");
  }
});

test("a managed copy beside the plugin is a duplicate; --prune removes it and keeps hand-made copies", () => {
  const home = freshHome();
  sync({ home, profileName: "personal", root, dryRun: false, plugins: { claude: [], codex: [] } });
  writeFileSync(join(home, ".claude/skills/email/SKILL.md"), "---\nname: email\ndescription: mine\n---\n");
  const plugins = { claude: [gemsforgePlugin], codex: [] };
  const dry = sync({ home, profileName: "personal", root, plugins });
  assert.equal(statuses(dry, "refine-story")[".claude/skills"], "duplicate of plugin");
  assert.equal(statuses(dry, "email")[".claude/skills"], "yours, also in plugin");
  assert.match(report(dry), /1 duplicate of plugin/);
  assert.match(report(dry), /--prune/);
  const pruned = sync({ home, profileName: "personal", root, dryRun: false, prune: true, plugins });
  assert.ok(pruned.removals.includes(join(home, ".claude/skills/refine-story")));
  assert.ok(!existsSync(join(home, ".claude/skills/refine-story")));
  assert.ok(existsSync(join(home, ".claude/skills/email/SKILL.md")), "the owner's own copy stays");
  assert.ok(existsSync(join(home, ".agents/skills/refine-story/SKILL.md")), "Codex keeps its copy");
});

test("without a plugins argument, sync finds the plugins in the home folder as workspace-doctor does", () => {
  const home = freshHome();
  const rpm = join(home, "Library/Application Support/Claude/local-agent-mode-sessions/acct/org/rpm");
  mkdirSync(join(rpm, "plugin_a/.claude-plugin"), { recursive: true });
  mkdirSync(join(rpm, "plugin_a/skills/email"), { recursive: true });
  writeFileSync(join(rpm, "manifest.json"), JSON.stringify({ plugins: [{ id: "plugin_a" }] }));
  writeFileSync(join(rpm, "plugin_a/.claude-plugin/plugin.json"), JSON.stringify({ name: "ai-workspace-kit" }));
  writeFileSync(join(rpm, "plugin_a/skills/email/SKILL.md"), "---\nname: email\ndescription: x\n---\n");
  const result = sync({ home, profileName: "personal", root });
  assert.deepEqual(statuses(result, "email"), { ".claude/skills": "via plugin", ".agents/skills": "missing" });
});

test("when both skill folders are one place on disk, a Claude-only plugin match never removes Codex's copy", () => {
  const home = freshHome();
  mkdirSync(join(home, ".agents/skills"), { recursive: true });
  mkdirSync(join(home, ".claude"), { recursive: true });
  symlinkSync(join(home, ".agents/skills"), join(home, ".claude/skills"), "junction");
  sync({ home, profileName: "personal", root, dryRun: false, plugins: { claude: [], codex: [] } });
  const plugins = { claude: [gemsforgePlugin], codex: [] };
  const result = sync({ home, profileName: "personal", root, dryRun: false, prune: true, plugins });
  assert.equal(statuses(result, "refine-story")[".claude/skills"], "current");
  assert.ok(!result.removals.some((p) => p.endsWith("refine-story")));
  assert.ok(existsSync(join(home, ".agents/skills/refine-story/SKILL.md")));
  // When Codex gets it from a plugin too, the shared copy is a duplicate for both.
  const both = sync({ home, profileName: "personal", root, plugins: { claude: [gemsforgePlugin], codex: [gemsforgePlugin] } });
  assert.deepEqual(statuses(both, "refine-story"), { ".claude/skills": "duplicate of plugin", ".agents/skills": "duplicate of plugin" });
});

test("a link to one skill is a second copy: with the plugin in Claude Code, --prune removes the link and Codex keeps its copy", () => {
  const home = freshHome();
  sync({ home, profileName: "personal", root, dryRun: false, plugins: { claude: [], codex: [] } });
  rmSync(join(home, ".claude/skills/refine-story"), { recursive: true });
  symlinkSync(join(home, ".agents/skills/refine-story"), join(home, ".claude/skills/refine-story"), "junction");
  const plugins = { claude: [gemsforgePlugin], codex: [] };
  const dry = sync({ home, profileName: "personal", root, plugins });
  assert.equal(statuses(dry, "refine-story")[".claude/skills"], "duplicate of plugin");
  assert.match(report(dry), /0 yours and also in a plugin/);
  sync({ home, profileName: "personal", root, dryRun: false, prune: true, plugins });
  assert.ok(!existsSync(join(home, ".claude/skills/refine-story")));
  assert.ok(existsSync(join(home, ".agents/skills/refine-story/SKILL.md")));
});

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const guardHooks = (config) => (config.hooks?.PreToolUse ?? []).flatMap((e) => e.hooks ?? []).filter((h) => h.command.includes("guard.mjs"));

test("the guard hook is planned on every profile, dry run first, and written with --write", () => {
  for (const profileName of ["personal", "work"]) {
    const home = freshHome();
    mkdirSync(join(home, ".codex"), { recursive: true });
    writeFileSync(join(home, CODEX_CONFIG), 'sandbox_mode = "workspace-write"\n');
    const dry = sync({ home, profileName, root });
    assert.deepEqual(dry.settings.map((r) => r.status), [...Array(6).fill("missing"), "not set (all email asks)"]);
    assert.ok(!existsSync(join(home, GUARD_TARGET)) && !existsSync(join(home, CLAUDE_SETTINGS)));
    assert.match(report(dry), /\| guard hook \| ~\/\.codex\/hooks\.json \| missing \|/);
    sync({ home, profileName, root, dryRun: false });
    assert.match(readFileSync(join(home, GUARD_TARGET), "utf8"), /^#!.*\n\/\/ Managed by GemsForge\/platform \(scripts\/hooks\/guard\.mjs\)/);
    const claude = readJson(join(home, CLAUDE_SETTINGS));
    assert.deepEqual(claude.hooks.PreToolUse.map((e) => e.matcher), ["Bash", TOOL_MATCHER]);
    assert.equal(guardHooks(claude)[0].command, `node ${JSON.stringify(join(home, GUARD_TARGET))}`);
    const codex = readJson(join(home, CODEX_HOOKS));
    assert.match(guardHooks(codex)[0].command, /^node -e '.*[0-9a-f]{64}.*' ".*guard\.mjs" --codex$/);
    assert.deepEqual(planSettings({ home, root }).rows.map((r) => r.status), [...Array(6).fill("current"), "not set (all email asks)"]);
    assert.equal(planSettings({ home, root }).writes.length, 0, "a second --write changes nothing");
  }
});

test("merging keeps the owner's other settings and hooks, and replaces an older guard entry", () => {
  const home = freshHome();
  mkdirSync(join(home, ".claude"), { recursive: true });
  const mine = {
    permissions: { allow: ["Bash(npm test)"], defaultMode: "default" },
    autoMode: { enabled: true },
    enabledPlugins: { "x@y": true },
    hooks: {
      PreToolUse: [{ matcher: "Edit", hooks: [{ type: "command", command: "echo mine" }] }, { matcher: "Bash", hooks: [{ type: "command", command: 'node "/old/.gemsforge/hooks/guard.mjs"' }, { type: "command", command: "echo keep" }] }],
      Stop: [{ hooks: [{ type: "command", command: "say done" }] }],
    },
  };
  writeFileSync(join(home, CLAUDE_SETTINGS), JSON.stringify(mine));
  assert.equal(planSettings({ home, root }).rows[1].status, "outdated");
  sync({ home, profileName: "personal", root, dryRun: false });
  const after = readJson(join(home, CLAUDE_SETTINGS));
  assert.deepEqual(after.permissions.allow, mine.permissions.allow);
  assert.equal(after.permissions.defaultMode, "default");
  assert.deepEqual(after.permissions.ask, ASK_RULES);
  assert.deepEqual(after.autoMode, mine.autoMode);
  assert.deepEqual(after.enabledPlugins, mine.enabledPlugins);
  assert.deepEqual(after.hooks.Stop, mine.hooks.Stop);
  assert.deepEqual(after.hooks.PreToolUse[0], mine.hooks.PreToolUse[0]);
  assert.deepEqual(after.hooks.PreToolUse[1].hooks, [{ type: "command", command: "echo keep" }]);
  assert.equal(guardHooks(after).length, 2, "one for shell calls, one for email and sharing tools");
});

test("a settings file that isn't valid JSON is reported and never written", () => {
  const home = freshHome();
  mkdirSync(join(home, ".codex"), { recursive: true });
  writeFileSync(join(home, CODEX_HOOKS), "{ not json");
  const result = sync({ home, profileName: "personal", root, dryRun: false });
  assert.equal(result.settings.find((r) => r.file === "~/.codex/hooks.json").status, "unreadable");
  assert.equal(readFileSync(join(home, CODEX_HOOKS), "utf8"), "{ not json");
  assert.match(report(result), /Fix first/);
});

test("the installed guard blocks as the source does, run the way Codex runs it", () => {
  const home = freshHome();
  sync({ home, profileName: "personal", root, dryRun: false });
  const command = guardHooks(readJson(join(home, CODEX_HOOKS)))[0].command;
  const repoDir = mkdtempSync(join(tmpdir(), "gf-sync-guard-"));
  execFileSync("git", ["-C", repoDir, "init", "-q", "-b", "main"]);
  const event = JSON.stringify({ tool_name: "Bash", tool_input: { command: "git push origin main" }, cwd: repoDir });
  const out = execFileSync("sh", ["-c", command], { input: event, encoding: "utf8" });
  assert.equal(JSON.parse(out).hookSpecificOutput.permissionDecision, "deny");
  // A changed script is not run until the next sync.
  writeFileSync(join(home, GUARD_TARGET), `${readFileSync(join(home, GUARD_TARGET), "utf8")}\n// edited\n`);
  const changed = spawnSync("sh", ["-c", command], { input: event, encoding: "utf8" });
  assert.equal(changed.stdout, "");
  assert.equal(changed.status, 0);
});

// ---- Boundary (#214) ----

const OWNER_TOML = 'model = "gpt-x"\nsandbox_mode = "workspace-write"\napproval_policy = "on-request"\n\n[features]\nhooks = true\n\n[projects."/a"]\ntrust_level = "trusted"\n';

test("Codex config: the profile replaces sandbox_mode workspace-write, other lines stay, and a second merge changes nothing", () => {
  const first = mergeCodexConfig(OWNER_TOML);
  assert.equal(first.status, "missing");
  assert.match(first.note, /replaces `sandbox_mode = "workspace-write"`/);
  assert.equal(first.text.split("\n")[1], 'default_permissions = "gemsforge"');
  assert.ok(!/^sandbox_mode/m.test(first.text));
  for (const keep of ['model = "gpt-x"', 'approval_policy = "on-request"', "[features]", "hooks = true", 'trust_level = "trusted"']) assert.ok(first.text.includes(keep), keep);
  assert.ok(first.text.endsWith(`${CODEX_PROFILE_BLOCK}\n`));
  const again = mergeCodexConfig(first.text);
  assert.equal(again.status, "current");
  assert.equal(again.text, first.text);
  const edited = first.text.replace('"~/.aws" = "deny"', '"~/.aws" = "read"');
  assert.equal(mergeCodexConfig(edited).status, "outdated");
  assert.equal(mergeCodexConfig(edited).text, first.text);
});

test("Codex config: another sandbox mode or default profile is the owner's choice and is left alone", () => {
  for (const text of ['sandbox_mode = "read-only"\n', 'sandbox_mode = "danger-full-access"\n', 'default_permissions = "mine"\n']) {
    const r = mergeCodexConfig(text);
    assert.equal(r.status, "left alone");
    assert.equal(r.text, text);
  }
  // No sandbox mode at all (Codex's default, or no config yet): left alone, with a note saying how to opt in.
  for (const text of ["", 'model = "x"\n']) assert.deepEqual(mergeCodexConfig(text), { text, status: "left alone", note: 'no sandbox_mode; set sandbox_mode = "workspace-write" to use the boundary' });
  // A gemsforge table of the owner's own outside the block would become a duplicate key: left alone.
  const own = 'sandbox_mode = "workspace-write"\n\n[permissions.gemsforge]\nextends = ":read-only"\n';
  assert.equal(mergeCodexConfig(own).status, "left alone");
});

test("Codex config: multi-line strings and arrays, single quotes, comments and CRLF merge without breaking the file", () => {
  const shapes = {
    array: 'notify = [\n  ["say", "done"],\n]\nsandbox_mode = "workspace-write"\n\n[tui]\nx = 1\n',
    string: 'instructions = """\n[not a table]\nsandbox_mode = "read-only"\n"""\nsandbox_mode = "workspace-write"\n',
    literal: "developer = \'\'\'\n[still text]\n\'\'\'\nsandbox_mode = \'workspace-write\'  # mine\n",
    crlf: 'sandbox_mode = "workspace-write"\r\n\r\n[features]\r\nhooks = true\r\n',
  };
  for (const [name, text] of Object.entries(shapes)) {
    const r = mergeCodexConfig(text);
    assert.equal(r.status, "missing", name);
    assert.match(r.note, /^replaces `sandbox_mode = ["']workspace-write["']`$/, name);
    assert.ok(!/^sandbox_mode = .workspace-write/m.test(r.text), name);
    assert.equal(r.text.match(/^default_permissions = "gemsforge"/gm).length, 1, name);
    assert.equal(mergeCodexConfig(r.text).text, r.text, `${name}: a second merge changes nothing`);
  }
  // The strings' own text is untouched; the comment stays on its line; CRLF stays CRLF.
  assert.match(mergeCodexConfig(shapes.string).text, /^instructions = """\n\[not a table\]\nsandbox_mode = "read-only"\n"""\ndefault_permissions = "gemsforge"\n/);
  assert.match(mergeCodexConfig(shapes.literal).text, /^default_permissions = "gemsforge"  # mine$/m);
  assert.ok(!/[^\r]\n/.test(mergeCodexConfig(shapes.crlf).text));
});

const hasCodex = spawnSync("codex", ["--version"], { encoding: "utf8" }).status === 0;
test("Codex keeps sandboxed commands out of secret files with this profile, and asks before publishing", { skip: !hasCodex && "Codex isn't installed" }, () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "gf-sync-codex-")));
  for (const d of [".ssh", ".codex", "proj/sub"]) mkdirSync(join(home, d), { recursive: true });
  for (const f of [".ssh/id_test", "proj/.env", "proj/sub/.env.local", "proj/x.pem", "proj/ok.txt"]) writeFileSync(join(home, f), "not-a-real-value\n");
  execFileSync("git", ["-C", join(home, "proj"), "init", "-q"]);
  writeFileSync(join(home, CODEX_CONFIG), mergeCodexConfig('sandbox_mode = "workspace-write"\napproval_policy = "on-request"\n').text);
  const env = { ...process.env, HOME: home, CODEX_HOME: join(home, ".codex") };
  const read = (f) => spawnSync("codex", ["sandbox", "--", "sh", "-c", `cat '${join(home, f)}' >/dev/null 2>&1 && echo READ || echo DENIED`], { cwd: join(home, "proj"), encoding: "utf8", env }).stdout.trim().split("\n").at(-1);
  for (const f of [".ssh/id_test", "proj/.env", "proj/sub/.env.local", "proj/x.pem"]) assert.equal(read(f), "DENIED", f);
  assert.equal(read("proj/ok.txt"), "READ");
  // Writes: the project as before, but .git, .codex and .agents stay read-only (no planted hooks or tool config).
  for (const d of ["proj/.codex", "proj/.agents"]) mkdirSync(join(home, d), { recursive: true });
  const write = (f) => spawnSync("codex", ["sandbox", "--", "sh", "-c", `echo x > '${join(home, f)}' 2>/dev/null && echo WROTE || echo DENIED`], { cwd: join(home, "proj"), encoding: "utf8", env }).stdout.trim().split("\n").at(-1);
  assert.equal(write("proj/sub/new.txt"), "WROTE");
  for (const f of ["proj/.git/hooks/pre-commit", "proj/.git/probe", "proj/.codex/probe", "proj/.agents/probe"]) assert.equal(write(f), "DENIED", f);
  writeFileSync(join(home, "gf.rules"), CODEX_RULES_TEXT);
  const policy = (...cmd) => JSON.parse(execFileSync("codex", ["execpolicy", "check", "--rules", join(home, "gf.rules"), ...cmd], { encoding: "utf8" })).decision;
  assert.equal(policy("gh", "repo", "edit", "--visibility", "public"), "prompt");
  assert.equal(policy("gh", "gist", "create", "a.md"), "prompt");
  assert.equal(policy("gh", "repo", "view"), undefined);
});

test("secret-file ask rules are added once, beside the owner's own ask and allow rules", () => {
  const home = freshHome();
  mkdirSync(join(home, ".claude"), { recursive: true });
  writeFileSync(join(home, CLAUDE_SETTINGS), JSON.stringify({ permissions: { allow: ["Bash(npm test)"], ask: ["Bash(git push *)", ASK_RULES[0]] }, autoMode: { x: 1 } }));
  assert.equal(planSettings({ home, root }).rows.find((r) => r.item === "secret files ask first").status, "outdated");
  sync({ home, profileName: "personal", root, dryRun: false });
  const after = readJson(join(home, CLAUDE_SETTINGS));
  assert.deepEqual(after.permissions.ask, ["Bash(git push *)", ...ASK_RULES]);
  assert.deepEqual(after.permissions.allow, ["Bash(npm test)"]);
  assert.deepEqual(after.autoMode, { x: 1 });
  assert.equal(readFileSync(join(home, CODEX_RULES), "utf8"), CODEX_RULES_TEXT);
});

test("the owner's addresses are saved in machine.json with --write only, cleaned and kept beside the profile", () => {
  const home = freshHome();
  assert.throws(() => sync({ home, profileName: "work", root, dryRun: false, selfEmails: ["me@example.com", "typo"] }), /1 address given to --self-email isn't valid; nothing was changed/);
  assert.throws(() => sync({ home, profileName: "work", root, dryRun: false, selfEmails: ["Me <me@example.com>, other@example.net"] }), /isn't valid/);
  assert.ok(!existsSync(join(home, MACHINE_FILE)));
  const emails = [" Me@Example.com", "Me <me@example.com>"];
  assert.equal(sync({ home, profileName: "work", root, selfEmails: emails }).settings.at(-1).status, "missing");
  assert.ok(!existsSync(join(home, MACHINE_FILE)));
  sync({ home, profileName: "work", root, dryRun: false, selfEmails: emails });
  const machine = readJson(join(home, MACHINE_FILE));
  assert.equal(machine.profile, "work");
  assert.deepEqual(machine.selfEmails, ["me@example.com"]);
  assert.equal(sync({ home, root }).settings.at(-1).status, "current");
  assert.match(report(sync({ home, root })), /owner's email addresses \(1\)/);
  assert.throws(() => sync({ home, root, dryRun: false, selfEmails: [""] }), /No addresses were given to --self-email; nothing was changed/);
  // A typo later keeps the saved list.
  assert.throws(() => sync({ home, root, dryRun: false, selfEmails: ["typo"] }));
  assert.deepEqual(readJson(join(home, MACHINE_FILE)).selfEmails, ["me@example.com"]);
});

/** A gemsforge-plugin checkout with some of PLUGIN_SKILLS, each with a reference file. */
function pluginCheckout(names = ["dashboard", "studio"]) {
  const dir = mkdtempSync(join(tmpdir(), "gf-plugin-checkout-"));
  mkdirSync(join(dir, ".claude-plugin"));
  writeFileSync(join(dir, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "ai-workspace-kit" }));
  for (const n of names) {
    mkdirSync(join(dir, "skills", n, "references"), { recursive: true });
    writeFileSync(join(dir, "skills", n, "SKILL.md"), `---\nname: ${n}\ndescription: x\n---\n\n# ${n}\n`);
    writeFileSync(join(dir, "skills", n, "references", "notes.md"), "notes\n");
  }
  return dir;
}
const GEMSFORGE_LOADED = { claude: [{ name: "ai-workspace-kit", sources: ["desktop app"], skills: Object.keys(PLUGIN_SKILLS.skills) }], codex: [] };

test("plugin skills: Codex gets a managed copy from the gemsforge-plugin checkout; Claude Code keeps the plugin's (#222)", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-sync-plugin-"));
  const checkout = pluginCheckout();
  const result = sync({ home, profileName: "personal", root, dryRun: false, plugins: GEMSFORGE_LOADED, pluginRoot: checkout });
  for (const n of ["dashboard", "studio"]) {
    const row = result.rows.find((r) => r.name === n);
    assert.equal(row.source, "gemsforge-plugin");
    assert.deepEqual(row.copies, { ".claude/skills": "via plugin", ".agents/skills": "missing" });
    assert.ok(!existsSync(join(home, ".claude/skills", n)), "no Claude Code duplicate");
    const text = readFileSync(join(home, ".agents/skills", n, "SKILL.md"), "utf8");
    assert.match(text, /Managed by GemsForge\/platform gemsforge-plugin \(GemsForge\/gemsforge-plugin skills\/[a-z-]+\/SKILL\.md\)/);
    assert.ok(existsSync(join(home, ".agents/skills", n, "references", "notes.md")));
  }
  assert.equal(readMachine(home).pluginRoot, checkout, "the checkout is remembered");
  assert.equal(pluginRootOf(home, root), checkout);
  // A later run reads the saved checkout and finds everything current.
  const again = planSync({ home, profile: readProfile("personal", root), root, plugins: GEMSFORGE_LOADED });
  assert.deepEqual(again.rows.find((r) => r.name === "studio").copies, { ".claude/skills": "via plugin", ".agents/skills": "current" });
  assert.match(report(sync({ home, root, plugins: GEMSFORGE_LOADED })), /studio \(from gemsforge-plugin\) \| brand \| via plugin \| current/);
});

test("plugin skills: without the plugin in Claude Code, both tools get a copy; the work profile gets none", () => {
  const checkout = pluginCheckout();
  const home = mkdtempSync(join(tmpdir(), "gf-sync-plugin-none-"));
  sync({ home, profileName: "personal", root, dryRun: false, plugins: { claude: [], codex: [] }, pluginRoot: checkout });
  for (const dir of [".claude/skills", ".agents/skills"]) assert.ok(existsSync(join(home, dir, "dashboard/SKILL.md")), dir);
  const work = mkdtempSync(join(tmpdir(), "gf-sync-plugin-work-"));
  const result = sync({ home: work, profileName: "work", root, dryRun: false, plugins: { claude: [], codex: [] }, pluginRoot: checkout });
  for (const n of Object.keys(PLUGIN_SKILLS.skills)) {
    assert.ok(!existsSync(join(work, ".agents/skills", n)), n);
    assert.ok(!existsSync(join(work, ".claude/skills", n)), n);
  }
  assert.deepEqual(result.pluginCheckout.wanted, [], "brand: left out of the work profile");
});

test("plugin skills: with no checkout they're reported and skipped, and their copies are never retired", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-sync-plugin-gone-"));
  const checkout = pluginCheckout();
  sync({ home, profileName: "personal", root, dryRun: false, plugins: GEMSFORGE_LOADED, pluginRoot: checkout });
  rmSync(checkout, { recursive: true });
  const result = sync({ home, root, prune: true, plugins: GEMSFORGE_LOADED });
  assert.equal(result.pluginCheckout.found, false);
  assert.ok(!result.removals.some((p) => /\/(dashboard|studio)$/.test(p)), "nothing of theirs is removed");
  assert.ok(!result.rows.some((r) => r.source === "gone"));
  assert.match(report(result), /\*\*gemsforge-plugin:\*\* no checkout at .*so 6 plugin skill\(s\) for Codex were skipped\. Clone GemsForge\/gemsforge-plugin there, or pass --plugin-root\./);
});

test("plugin skills: only PLUGIN_SKILLS come from the checkout, and local skills win on a name clash", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-sync-plugin-clash-"));
  const checkout = pluginCheckout(["studio", "email"]);
  mkdirSync(join(home, ".gemsforge/local-skills/studio"), { recursive: true });
  writeFileSync(join(home, ".gemsforge/local-skills/studio/SKILL.md"), "---\nname: studio\ndescription: mine\n---\n");
  const skills = listSkills(home, root, checkout);
  assert.equal(skills.find((s) => s.name === "studio").source, "local");
  assert.ok(!skills.some((s) => s.name === "email" && s.source === "gemsforge-plugin"), "email isn't on the list");
  assert.ok(Object.values(PLUGIN_SKILLS.skills).every((l) => l === "brand"));
});

test("plugin skills: the default checkout is ~/.gemsforge/gemsforge-plugin, and only an absolute saved path counts", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-sync-plugin-default-"));
  assert.equal(pluginRootOf(home), join(home, ".gemsforge/gemsforge-plugin"));
  mkdirSync(join(home, ".gemsforge"), { recursive: true });
  writeFileSync(join(home, MACHINE_FILE), JSON.stringify({ profile: "personal", pluginRoot: "relative/plugin" }));
  assert.equal(pluginRootOf(home), join(home, ".gemsforge/gemsforge-plugin"));
});

test("plugin skills: a mistyped, foreign or flag-like --plugin-root is refused and never saved", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-sync-plugin-bad-"));
  const foreign = pluginCheckout(["studio"]);
  writeFileSync(join(foreign, ".claude-plugin/plugin.json"), JSON.stringify({ name: "someone-else" }));
  for (const bad of [join(foreign, "nope"), foreign, "--write"]) {
    assert.throws(() => sync({ home, profileName: "personal", root, dryRun: false, plugins: GEMSFORGE_LOADED, pluginRoot: bad }), /No gemsforge-plugin checkout/, bad);
  }
  assert.ok(!existsSync(join(home, MACHINE_FILE)), "nothing was saved");
});

test("plugin skills: a skill folder holding a link is refused, and a missing skill is reported", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-sync-plugin-link-"));
  const checkout = pluginCheckout(["studio", "dashboard"]);
  const secret = join(mkdtempSync(join(tmpdir(), "gf-secret-")), "token.txt");
  writeFileSync(secret, "not-a-real-token\n");
  symlinkSync(secret, join(checkout, "skills/studio/references/linked.md"));
  const result = sync({ home, profileName: "personal", root, dryRun: false, plugins: GEMSFORGE_LOADED, pluginRoot: checkout });
  assert.deepEqual(result.pluginCheckout.refused, ["studio"]);
  assert.ok(!existsSync(join(home, ".agents/skills/studio")), "nothing from a linked folder is copied");
  assert.ok(existsSync(join(home, ".agents/skills/dashboard/SKILL.md")));
  assert.ok(result.pluginCheckout.missing.includes("project-notebook"));
  const text = report(result);
  assert.match(text, /skipped studio: a skill folder, or skills\/ itself, is or holds a link/);
  assert.match(text, /the checkout has no .*project-notebook/);
});

test("plugin skills: with no source, copies are kept on personal and pruned on work", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-sync-plugin-work-prune-"));
  const checkout = pluginCheckout();
  sync({ home, profileName: "personal", root, dryRun: false, plugins: GEMSFORGE_LOADED, pluginRoot: checkout });
  rmSync(checkout, { recursive: true });
  const kept = sync({ home, root, prune: true, plugins: GEMSFORGE_LOADED });
  assert.deepEqual(kept.rows.find((r) => r.name === "studio").copies, { ".agents/skills": "no source" });
  assert.match(report(kept), /1 kept with no source|2 kept with no source/);
  const work = sync({ home, profileName: "work", root, dryRun: false, prune: true, plugins: GEMSFORGE_LOADED });
  assert.deepEqual(work.rows.find((r) => r.name === "studio").copies, { ".agents/skills": "not in profile" });
  assert.ok(!existsSync(join(home, ".agents/skills/studio")), "brand copies leave a work computer");
});

test("plugin skills (review 2): a linked skills/ folder is refused whole, and nothing is copied from it", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-sync-plugin-linked-root-"));
  const outside = pluginCheckout(["studio"]);
  const checkout = pluginCheckout([]);
  rmSync(join(checkout, "skills"), { recursive: true, force: true });
  symlinkSync(join(outside, "skills"), join(checkout, "skills"));
  const result = sync({ home, profileName: "personal", root, dryRun: false, plugins: GEMSFORGE_LOADED, pluginRoot: checkout });
  assert.ok(result.pluginCheckout.refused.includes("studio"));
  assert.ok(!existsSync(join(home, ".agents/skills/studio")));
});

test("plugin skills (review 2): with no source, a managed copy beside the loaded plugin is a duplicate", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-sync-plugin-nosource-dup-"));
  const checkout = pluginCheckout();
  sync({ home, profileName: "personal", root, dryRun: false, plugins: {}, pluginRoot: checkout });
  assert.ok(existsSync(join(home, ".claude/skills/studio/SKILL.md")), "both tools got a copy without the plugin");
  rmSync(checkout, { recursive: true });
  const plan = sync({ home, root, dryRun: false, prune: true, plugins: GEMSFORGE_LOADED });
  assert.deepEqual(plan.rows.find((r) => r.name === "studio").copies, { ".claude/skills": "duplicate of plugin", ".agents/skills": "no source" });
  assert.ok(!existsSync(join(home, ".claude/skills/studio")));
  assert.ok(existsSync(join(home, ".agents/skills/studio/SKILL.md")));
});
