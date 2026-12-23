import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { SECRET_ASK_RULES, claudePlugins, codexPlugins, gather, rate, readSlots } from "../skills/workspace-doctor/scripts/doctor.mjs";
import { isGemsForgePlugin } from "../skills/workspace-doctor/scripts/plugins.mjs";
import { ASK_RULES, planSync, readProfile, sync } from "../scripts/workspace-sync.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const script = join(root, "skills/workspace-doctor/scripts/doctor.mjs");
const SECRET = "sk-test-not-a-real-token-123";

function put(home, path, text) {
  mkdirSync(join(home, path, ".."), { recursive: true });
  writeFileSync(join(home, path), text);
}

/** A home folder with a little of everything, including a secret the report must never print. */
function fixtureHome({ profile = false } = {}) {
  const home = mkdtempSync(join(tmpdir(), "gf-doctor-home-"));
  if (profile) put(home, ".gemsforge/machine.json", JSON.stringify({ profile: "personal", platform: root }));
  put(home, ".claude/CLAUDE.md", "Be brief.\n");
  put(home, ".claude/settings.json", JSON.stringify({ permissions: { allow: ["Bash(ls:*)"], deny: ["Read(.env)"] }, hooks: { PreToolUse: [{ hooks: [{ command: "x" }] }] } }));
  put(home, ".claude.json", JSON.stringify({ mcpServers: { notion: { url: "https://example.test/mcp", headers: { Authorization: SECRET } } } }));
  put(home, ".codex/config.toml", `sandbox_mode = "workspace-write" # ${SECRET}\n[mcp_servers.notion]\nurl = "https://example.test/mcp?key=${SECRET}"\n[mcp_servers.notion.env]\nTOKEN = "${SECRET}"\n`);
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

test("a run changes nothing in the home folder, sync check included", () => {
  const home = fixtureHome({ profile: true });
  const before = snapshot(home);
  execFileSync("node", [script, "--home", home, "--platform", root]);
  execFileSync("node", [script, "--home", home, "--platform", root, "--json"]);
  assert.deepEqual(snapshot(home), before);
});

test("the report names connectors but never prints their settings, comments or secrets", () => {
  const home = fixtureHome({ profile: true });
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
  // only-claude has no platform or local-skills source: information, not a parity gap (#218).
  assert.doesNotMatch(by[3].found, /only in Claude Code/);
  assert.match(by[3].found, /For information: .*1 loose skills with no GemsForge source are in one tool only: only-claude/);
  assert.match(by[3].found, /different copies: shared/);
  assert.match(by[3].found, /older ~\/\.codex\/skills: old/);
  assert.equal(by[6].rating, "weak", "hooks only in Claude Code");
  assert.equal(by[11].rating, "empty", "no machine profile");
  assert.equal(by[7].rating, "judge");
});

test("a skill whose script differs or is missing in one tool is drift, even with the same SKILL.md (#312)", async () => {
  const home = mkdtempSync(join(tmpdir(), "gf-doctor-scripts-"));
  const text = "---\nname: x\ndescription: x\n---\n";
  for (const tool of [".claude/skills", ".agents/skills"]) for (const n of ["same", "changed", "missing"]) put(home, `${tool}/${n}/SKILL.md`, text);
  for (const tool of [".claude/skills", ".agents/skills"]) put(home, `${tool}/same/scripts/run.mjs`, "v1\n");
  put(home, ".claude/skills/same/.DS_Store", "finder");
  put(home, ".claude/skills/changed/scripts/run.mjs", "v1\n");
  put(home, ".agents/skills/changed/scripts/run.mjs", "v2\n");
  put(home, ".claude/skills/missing/scripts/run.mjs", "v1\n");
  const facts = await gather({ home, platform: root });
  assert.deepEqual(facts.skills.drift, ["changed", "missing"]);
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

/** Plugins in every place they load, plus loose skills that overlap them. */
function pluginHome() {
  const home = mkdtempSync(join(tmpdir(), "gf-doctor-plugins-"));
  const rpm = "Library/Application Support/Claude/local-agent-mode-sessions/acct/org/rpm";
  put(home, `${rpm}/manifest.json`, JSON.stringify({ plugins: [{ id: "plugin_a", displayName: "GemsForge" }, { id: "plugin_b", displayName: "Rename chat" }] }));
  put(home, `${rpm}/plugin_a/.claude-plugin/plugin.json`, JSON.stringify({ name: "ai-workspace-kit", repository: "https://github.com/GemsForge/gemsforge-plugin" }));
  put(home, `${rpm}/plugin_a/skills/gemsforge-email/SKILL.md`, "---\nname: gemsforge-email\ndescription: x\n---\n");
  put(home, `${rpm}/plugin_a/skills/devwiki-authoring/SKILL.md`, "---\nname: devwiki-authoring\ndescription: x\n---\n");
  put(home, `${rpm}/plugin_b/.claude-plugin/plugin.json`, JSON.stringify({ name: "rename-chat" }));
  put(home, `${rpm}/plugin_b/skills/rename-chat/SKILL.md`, "---\nname: rename-chat\ndescription: x\n---\n");
  put(home, `${rpm}/plugin_old/.claude-plugin/plugin.json`, JSON.stringify({ name: "left-over" }));
  put(home, "Library/Application Support/Claude/local-agent-mode-sessions/skills-plugin/org/acct/.claude-plugin/plugin.json", JSON.stringify({ name: "anthropic-skills" }));
  put(home, "Library/Application Support/Claude/local-agent-mode-sessions/skills-plugin/org/acct/skills/pdf/SKILL.md", "---\nname: pdf\ndescription: x\n---\n");
  put(home, ".claude/settings.json", JSON.stringify({ enabledPlugins: { "cloudflare@cloudflare": true, "off@market": false } }));
  put(home, ".claude/plugins/cache/cloudflare/cloudflare/1.2.0/skills/wrangler/SKILL.md", "---\nname: wrangler\ndescription: x\n---\n");
  put(home, ".codex/config.toml", '[plugins."notion@openai-curated"]\nenabled = true\n[plugins."slack@openai-curated"]\nenabled = false\n');
  put(home, ".codex/plugins/cache/openai-curated/notion/3.0.9/skills/notion-find/SKILL.md", "---\nname: notion-find\ndescription: x\n---\n");
  put(home, ".claude/skills/devwiki-authoring/SKILL.md", "---\nname: devwiki-authoring\ndescription: x\n---\n");
  put(home, ".agents/skills/gemsforge-email/SKILL.md", "---\nname: gemsforge-email\ndescription: x\n---\n");
  return home;
}

/** Adds the owner's gemsforge-promo upload: the one plugin that ships a platform skill (`promo`) under another name. */
function addPromoPlugin(home) {
  const rpm = "Library/Application Support/Claude/local-agent-mode-sessions/acct/org/rpm";
  const manifest = JSON.parse(readFileSync(join(home, rpm, "manifest.json"), "utf8"));
  manifest.plugins.push({ id: "plugin_c", displayName: "GemsForge promo" });
  put(home, `${rpm}/manifest.json`, JSON.stringify(manifest));
  put(home, `${rpm}/plugin_c/.claude-plugin/plugin.json`, JSON.stringify({ name: "gemsforge-promo" }));
  put(home, `${rpm}/plugin_c/skills/gemsforge-promo/SKILL.md`, "---\nname: gemsforge-promo\ndescription: x\n---\n");
}

test("plugins are counted from the desktop app, settings and Codex config, by name", async () => {
  const f = await gather({ home: pluginHome() });
  assert.deepEqual(f.plugins.claude.map((p) => p.name), ["ai-workspace-kit", "anthropic-skills", "cloudflare", "rename-chat"]);
  assert.deepEqual(f.plugins.claude.find((p) => p.name === "cloudflare"), { name: "cloudflare", sources: ["settings"], skills: ["wrangler"], gemsforge: false });
  assert.equal(f.plugins.claude.find((p) => p.name === "ai-workspace-kit").gemsforge, true);
  assert.deepEqual(f.plugins.claude.find((p) => p.name === "ai-workspace-kit").sources, ["desktop app"]);
  assert.deepEqual(f.plugins.codex, [{ name: "notion", sources: ["config"], skills: ["notion-find"], gemsforge: false }]);
  const slot4 = rate(f).find((r) => r.n === 4).found;
  assert.match(slot4, /Plugins: Claude Code 4 \(desktop app 3, settings 1\), Codex 1/);
});

test("plugin skills are counted apart from loose skills, and each skill says where it comes from", async () => {
  const f = await gather({ home: pluginHome() });
  assert.deepEqual(f.skills.plugin, { claude: 5, codex: 1 });
  assert.deepEqual(f.skills.onlyCodex, [], "gemsforge-email reaches Claude Code through a plugin");
  assert.deepEqual(f.skills.onlyClaude, ["devwiki-authoring"]);
  assert.deepEqual(f.skills.sources["gemsforge-email"], { claude: ["plugin ai-workspace-kit"], codex: ["~/.agents/skills"] });
  assert.match(f.skills.alsoInPlugin[0], /devwiki-authoring \(Claude Code: ~\/\.claude\/skills and plugin ai-workspace-kit\)/);
  const slot3 = rate(f).find((r) => r.n === 3).found;
  assert.match(slot3, /Claude Code: 1 in ~\/\.claude\/skills \+ 5 from 4 plugins; Codex: 1 in ~\/\.agents\/skills \+ 1 from 1 plugins/);
  assert.ok(!/only in Codex/.test(slot3));
});

test("a mode that skips every prompt is no boundary, whatever rules sit beside it", async () => {
  const home = fixtureHome();
  put(home, ".claude/settings.json", JSON.stringify({ permissions: { defaultMode: "bypassPermissions", ask: ["Bash(rm:*)"] } }));
  put(home, ".codex/config.toml", 'sandbox_mode = "danger-full-access"\napproval_policy = "never"\n');
  const slot5 = rate(await gather({ home })).find((r) => r.n === 5);
  assert.equal(slot5.rating, "weak");
  assert.match(slot5.found, /no boundary: Claude Code mode bypassPermissions, Codex sandbox off/);
});

test("hand-made copies of platform skills make slot 11 weak, by name", async () => {
  const home = mkdtempSync(join(tmpdir(), "gf-doctor-yours-"));
  sync({ home, profileName: "personal", root, dryRun: false });
  for (const dir of [".claude/skills", ".agents/skills"]) put(home, `${dir}/refine-story/SKILL.md`, "---\nname: refine-story\ndescription: mine\n---\n");
  const slot11 = rate(await gather({ home })).find((r) => r.n === 11);
  assert.equal(slot11.rating, "weak");
  assert.match(slot11.found, /2 hand-made \(hand-made copies: refine-story\)/);
});

test("connectors in dotted keys, spaced headers and project scopes are named", async () => {
  const home = fixtureHome();
  put(home, ".codex/config.toml", 'mcp_servers.linear.url = "https://example.test"\n[ mcp_servers."my docs" ]\ncommand = "x"\n');
  put(home, ".claude.json", JSON.stringify({ mcpServers: { a: {} }, projects: { "/p": { mcpServers: { b: {}, a: {} } } } }));
  const f = await gather({ home });
  assert.deepEqual(f.connectors.codex.sort(), ["linear", "my docs"]);
  assert.deepEqual(f.connectors.claude, ["a", "b"]);
});

test("a description line below the front matter doesn't count", async () => {
  const home = fixtureHome();
  put(home, ".claude/skills/bare/SKILL.md", "---\nname: bare\n---\ndescription: not front matter\n");
  const f = await gather({ home });
  assert.ok(f.skills.noDescription.includes("bare"));
});

test("odd plugin data is skipped, not a crash", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-doctor-odd-"));
  const rpm = "Library/Application Support/Claude/local-agent-mode-sessions/acct/org/rpm";
  put(home, `${rpm}/manifest.json`, JSON.stringify({ plugins: [null, { id: 5 }, { id: "plugin_a" }] }));
  put(home, `${rpm}/plugin_a/.claude-plugin/plugin.json`, JSON.stringify({ name: "ok" }));
  put(home, ".claude/plugins/installed_plugins.json", JSON.stringify({ plugins: { "x@m": [{ installPath: 42 }] } }));
  const { plugins, unread } = claudePlugins(home, { enabledPlugins: "yes" });
  assert.deepEqual(plugins.map((p) => p.name), ["ok", "x"]);
  assert.deepEqual(unread, []);
});

test("only the account the app loads counts, and plugins turned off in settings don't", () => {
  const home = pluginHome();
  const old = "Library/Application Support/Claude/local-agent-mode-sessions/old/org/rpm";
  put(home, `${old}/manifest.json`, JSON.stringify({ lastUpdated: 1, plugins: [{ id: "plugin_z" }] }));
  put(home, `${old}/plugin_z/.claude-plugin/plugin.json`, JSON.stringify({ name: "stale-account" }));
  const cur = "Library/Application Support/Claude/local-agent-mode-sessions/acct/org/rpm/manifest.json";
  put(home, cur, JSON.stringify({ lastUpdated: 2, plugins: [{ id: "plugin_a" }, { id: "plugin_b" }] }));
  put(home, ".claude/plugins/installed_plugins.json", JSON.stringify({ plugins: { "off@market": [{}] } }));
  const names = claudePlugins(home, { enabledPlugins: { "off@market": false } }).plugins.map((p) => p.name);
  assert.ok(!names.includes("stale-account"));
  assert.ok(!names.includes("off"));
});

test("Codex plugin headers with comments, spaces or an inline table are found", () => {
  const toml = '[plugins."a@m"] # note\n[ plugins.b ]\nenabled = true\n[plugins]\n"c@m" = { enabled = true }\n"d@m" = { enabled = false }\n';
  assert.deepEqual(codexPlugins(mkdtempSync(join(tmpdir(), "gf-doctor-toml-")), toml).map((p) => p.name), ["a", "b", "c"]);
});

test("the owner's own folder for a skill the profile leaves out is not a hand-made copy", async () => {
  const home = mkdtempSync(join(tmpdir(), "gf-doctor-work-own-"));
  sync({ home, profileName: "work", root, dryRun: false });
  put(home, ".claude/skills/refine-story/SKILL.md", "---\nname: refine-story\ndescription: mine\n---\n");
  const f = await gather({ home });
  assert.equal(f.sync.yours, 0);
});

test("a loose skill counts as present in the tool whose plugin ships it under its recorded name", async () => {
  const home = pluginHome();
  put(home, ".agents/skills/gemsforge-posts/SKILL.md", "---\nname: gemsforge-posts\ndescription: x\nmetadata:\n  layer: brand\n  plugin: ai-workspace-kit/posts\n---\n");
  put(home, "Library/Application Support/Claude/local-agent-mode-sessions/acct/org/rpm/plugin_a/skills/posts/SKILL.md", "---\nname: posts\ndescription: x\n---\n");
  const f = await gather({ home });
  assert.ok(!f.skills.onlyCodex.includes("gemsforge-posts"));
  assert.deepEqual(f.skills.sources["gemsforge-posts"], { claude: ["plugin ai-workspace-kit (as posts)"], codex: ["~/.agents/skills"] });
  assert.ok(!f.skills.gemsforgeOnlyClaude.includes("posts"), "the plugin skill has a Codex form");
  assert.ok(!f.skills.alsoInPlugin.some((d) => d.startsWith("gemsforge-posts")));
});

test("a loose copy beside the plugin skill it records is a duplicate, and slot 11 counts it", async () => {
  const home = pluginHome();
  for (const skill of ["refine-story", "posts"]) {
    put(home, `Library/Application Support/Claude/local-agent-mode-sessions/acct/org/rpm/plugin_a/skills/${skill}/SKILL.md`, `---\nname: ${skill}\ndescription: x\n---\n`);
  }
  sync({ home, profileName: "personal", root, dryRun: false, plugins: { claude: [], codex: [] } });
  const f = await gather({ home });
  assert.ok(f.skills.alsoInPlugin.some((d) => d.startsWith("refine-story (Claude Code: ~/.claude/skills and plugin ai-workspace-kit")));
  assert.ok(f.skills.alsoInPlugin.some((d) => d === "posts (Claude Code: ~/.claude/skills and plugin ai-workspace-kit)"));
  const slot11 = rate(f).find((r) => r.n === 11);
  assert.equal(slot11.rating, "weak");
  assert.match(slot11.found, /2 duplicate of plugin/);
  // After a pruning sync, nothing is duplicated and the skills are counted as via plugin.
  sync({ home, profileName: "personal", root, dryRun: false, prune: true });
  const after = await gather({ home });
  assert.ok(!after.skills.alsoInPlugin.some((d) => /^(refine-story|posts) /.test(d)));
  assert.match(rate(after).find((r) => r.n === 11).found, /2 via plugin/);
});

test("a Codex copy's plugin record counts even when the Claude copy has none", async () => {
  const home = pluginHome();
  put(home, "Library/Application Support/Claude/local-agent-mode-sessions/acct/org/rpm/plugin_a/skills/posts/SKILL.md", "---\nname: posts\ndescription: x\n---\n");
  put(home, ".claude/skills/gemsforge-posts/SKILL.md", "---\nname: gemsforge-posts\ndescription: x\nmetadata:\n  layer: brand\n---\n");
  put(home, ".agents/skills/gemsforge-posts/SKILL.md", "---\nname: gemsforge-posts\ndescription: x\nmetadata:\n  layer: brand\n  plugin: ai-workspace-kit/posts\n---\n");
  const f = await gather({ home });
  assert.ok(f.skills.alsoInPlugin.some((d) => d.startsWith("gemsforge-posts (Claude Code")));
  assert.ok(!f.skills.gemsforgeOnlyClaude.includes("posts"));
});

test("a hand-made copy beside a plugin is a gap that says to remove it by hand, not --force", async () => {
  const home = pluginHome();
  put(home, "Library/Application Support/Claude/local-agent-mode-sessions/acct/org/rpm/plugin_a/skills/refine-story/SKILL.md", "---\nname: refine-story\ndescription: x\n---\n");
  sync({ home, profileName: "personal", root, dryRun: false, plugins: { claude: [], codex: [] } });
  put(home, ".claude/skills/refine-story/SKILL.md", "---\nname: refine-story\ndescription: mine\n---\n");
  const slot11 = rate(await gather({ home })).find((r) => r.n === 11);
  assert.equal(slot11.rating, "weak");
  assert.match(slot11.found, /1 hand-made beside a plugin \(remove by hand\)/);
  assert.ok(!/hand-made copies: [^)]*refine-story/.test(slot11.found), "not listed among copies --force would replace");
  assert.doesNotMatch(slot11.next ?? "", /^Delete/, "other gaps remain here, so the usual next step stands");
});

test("slot 6 is good once workspace-sync installs the guard in both tools, and names each must-never", async () => {
  const home = mkdtempSync(join(tmpdir(), "gf-doctor-guard-"));
  const before = rate(await gather({ home })).find((r) => r.n === 6);
  assert.equal(before.rating, "empty");
  sync({ home, profileName: "work", root, dryRun: false });
  const after = rate(await gather({ home })).find((r) => r.n === 6);
  assert.equal(after.rating, "good");
  for (const m of ["commits and pushes to staging, master or main", "AI attribution", "secrets"]) assert.match(after.found, new RegExp(m));
  assert.match(after.found, /guard hook \(Claude Code and Codex\)/);
  // Guard in one tool only, or a missing script, is weak.
  put(home, ".codex/hooks.json", JSON.stringify({ hooks: {} }));
  assert.match(rate(await gather({ home })).find((r) => r.n === 6).found, /^Guard hook only in Claude Code/);
});

test("slot 5 is good once workspace-sync sets the boundary in both tools, and names what each tool can't do", async () => {
  assert.deepEqual(SECRET_ASK_RULES, ASK_RULES, "the doctor checks the rules workspace-sync writes");
  const home = mkdtempSync(join(tmpdir(), "gf-doctor-boundary-"));
  put(home, ".codex/config.toml", 'sandbox_mode = "workspace-write"\napproval_policy = "on-request"\n');
  put(home, ".claude/settings.json", JSON.stringify({ permissions: { allow: ["Bash(npm test)"] } }));
  assert.equal(rate(await gather({ home })).find((r) => r.n === 5).rating, "weak");
  sync({ home, profileName: "work", root, dryRun: false, selfEmails: ["me@example.com"] });
  const five = rate(await gather({ home })).find((r) => r.n === 5);
  assert.equal(five.rating, "good");
  assert.match(five.found, /Secret files ask first/);
  assert.match(five.found, /1 own address/);
  assert.match(five.found, /Codex can't read recipients/);
  // Take one piece away: weak, and it says which.
  rmSync(join(home, ".codex/rules/gemsforge.rules"));
  const weak = rate(await gather({ home })).find((r) => r.n === 5);
  assert.equal(weak.rating, "weak");
  assert.match(weak.found, /Codex publishing rules/);
  // A second gemsforge table of the owner's (a duplicate key Codex refuses) isn't rated as the boundary.
  sync({ home, profileName: "work", root, dryRun: false });
  const toml = readFileSync(join(home, ".codex/config.toml"), "utf8");
  put(home, ".codex/config.toml", `${toml}\n[permissions.gemsforge]\nextends = ":read-only"\n`);
  const dup = rate(await gather({ home })).find((r) => r.n === 5);
  assert.match(dup.found, /the Codex secret-files profile/);
  assert.match(dup.next, /~\/\.codex\/config\.toml: a \[permissions\.gemsforge\] table of yours is outside the managed block; then run workspace-sync --write/);
});

test("slot 5 says how to opt Codex in when it has no sandbox mode, instead of sending the owner back to sync", async () => {
  const home = mkdtempSync(join(tmpdir(), "gf-doctor-nosandbox-"));
  sync({ home, profileName: "work", root, dryRun: false, selfEmails: ["me@example.com"] });
  const five = rate(await gather({ home })).find((r) => r.n === 5);
  assert.equal(five.rating, "weak");
  assert.match(five.next, /no sandbox_mode; set sandbox_mode = "workspace-write" to use the boundary; then run workspace-sync --write/);
});

test("GemsForge plugins are known by name, author or repository", () => {
  assert.ok(isGemsForgePlugin("gemsforge"));
  assert.ok(isGemsForgePlugin("gemsforge-email"));
  assert.ok(isGemsForgePlugin("rename-chat", { author: { name: "GemsForge LLC" } }));
  assert.ok(isGemsForgePlugin("ai-workspace-kit", null, { marketplaceName: "gemsforge" }));
  assert.ok(isGemsForgePlugin("tools", { repository: "https://github.com/GemsForge/gemsforge-plugin" }));
  for (const [name, manifest] of [["cloudflare", { author: { name: "Cloudflare" }, repository: "https://github.com/cloudflare/skills" }], ["notgemsforge", null], ["resend", { homepage: "https://example.com/gemsforge" }]]) {
    assert.equal(isGemsForgePlugin(name, manifest), false, name);
  }
});

test("slot 3: only GemsForge plugin skills count toward parity; third-party ones are information", async () => {
  const home = pluginHome();
  // pluginHome: gemsforge carries gemsforge-email (in Codex) and devwiki-authoring (not). cloudflare, anthropic-skills
  // and rename-chat (no GemsForge name, author or repository here) are third-party and have no Codex form.
  rmSync(join(home, ".claude/skills/devwiki-authoring"), { recursive: true });
  const f = await gather({ home });
  assert.deepEqual(f.skills.gemsforgeOnlyClaude, ["devwiki-authoring"]);
  assert.deepEqual(f.skills.thirdPartyOnlyClaude, ["pdf", "rename-chat", "wrangler"]);
  assert.deepEqual(f.skills.pluginOnlyClaude, ["devwiki-authoring", "pdf", "rename-chat", "wrangler"], "--json keeps the full list");
  const three = rate(f).find((r) => r.n === 3);
  assert.equal(three.rating, "weak");
  assert.match(three.found, /GemsForge plugin skills with no Codex form: devwiki-authoring/);
  assert.equal(three.next, "Run workspace-sync from a platform checkout to give Codex devwiki-authoring");
  assert.match(three.found, /For information: 3 third-party plugin skills are in Claude Code only, as expected/);
  // Give Codex the GemsForge skill: third-party ones alone never make the slot weak.
  put(home, ".agents/skills/devwiki-authoring/SKILL.md", "---\nname: devwiki-authoring\ndescription: x\n---\n");
  const good = rate(await gather({ home })).find((r) => r.n === 3);
  assert.equal(good.rating, "good", good.found);
  assert.match(good.found, /For information: 3 third-party plugin skills/);
});

test("slot 3: a copy installed before its plugin record existed is matched through the platform source", async () => {
  const home = pluginHome();
  addPromoPlugin(home);
  // An older install: no metadata.plugin in the copy itself.
  put(home, ".claude/skills/promo/SKILL.md", "---\nname: promo\ndescription: x\nmetadata:\n  layer: brand\n---\n");
  put(home, ".agents/skills/promo/SKILL.md", "---\nname: promo\ndescription: x\nmetadata:\n  layer: brand\n---\n");
  const without = await gather({ home });
  assert.ok(!without.skills.alsoInPlugin.some((d) => d.startsWith("promo ")), "no platform checkout: no record to go on");
  const f = await gather({ home, platform: root });
  assert.ok(f.skills.alsoInPlugin.includes("promo (Claude Code: ~/.claude/skills and plugin gemsforge-promo (as gemsforge-promo))"));
  assert.ok(!f.skills.gemsforgeOnlyClaude.includes("gemsforge-promo"), "Codex has it as promo");
});

const PLUGIN_A = "Library/Application Support/Claude/local-agent-mode-sessions/acct/org/rpm/plugin_a";

test("slot 3: a loose skill from local-skills counts toward parity", async () => {
  const home = fixtureHome();
  put(home, ".gemsforge/local-skills/only-claude/SKILL.md", "---\nname: only-claude\ndescription: x\n---\n");
  const three = rate(await gather({ home, platform: root })).find((r) => r.n === 3);
  assert.match(three.found, /only in Claude Code: only-claude/);
  assert.match(three.next, /Run workspace-sync --write to install only-claude in the other tool/);
});

test("slot 3 fallbacks: no platform checkout counts every loose skill; no sync plan keeps the plugin's copy", async () => {
  const home = fixtureHome();
  const three = rate(await gather({ home })).find((r) => r.n === 3);
  assert.match(three.found, /only in Claude Code: only-claude/, "no checkout: the source can't be told");
  assert.match(three.next, /Move each loose skill into platform or local-skills/);
  const dup = pluginHome();
  put(dup, ".gemsforge/machine.json", JSON.stringify({ profile: "bogus", platform: root }));
  const f = await gather({ home: dup });
  assert.ok(f.sync?.error, "an unknown profile fails the sync check");
  assert.match(rate(f).find((r) => r.n === 3).next, /Keep only the plugin's copy of devwiki-authoring/);
});

test("slot 3: prune is offered for the copies sync's own plan removes, beside other gaps", async () => {
  const home = pluginHome();
  put(home, `${PLUGIN_A}/skills/refine-story/SKILL.md`, "---\nname: refine-story\ndescription: x\n---\n");
  sync({ home, profileName: "personal", root, dryRun: false, plugins: { claude: [], codex: [] } });
  const f = await gather({ home });
  const three = rate(f).find((r) => r.n === 3);
  assert.equal(three.rating, "weak");
  assert.match(three.next, /^Run workspace-sync --write --prune to remove the loose copies of refine-story; the plugin's copy stays/);
  // Other gaps keep their own step: devwiki-authoring is a GemsForge plugin skill Codex lacks.
  assert.match(three.next, /give Codex devwiki-authoring/);
  const removals = planSync({ home, profile: readProfile("personal", root), root, prune: true }).removals;
  assert.ok(removals.includes(join(home, ".claude/skills/refine-story")), "sync's prune removes what the doctor says it will");
});

test("slot 3: a hand-made or name-only duplicate is never sent to prune", async () => {
  const home = pluginHome();
  put(home, `${PLUGIN_A}/skills/refine-story/SKILL.md`, "---\nname: refine-story\ndescription: x\n---\n");
  sync({ home, profileName: "personal", root, dryRun: false, plugins: { claude: [], codex: [] } });
  for (const dir of [".claude/skills", ".agents/skills"]) put(home, `${dir}/refine-story/SKILL.md`, readFileSync(join(root, "skills/refine-story/SKILL.md"), "utf8"));
  const three = rate(await gather({ home })).find((r) => r.n === 3);
  assert.match(three.found, /also in a plugin: .*refine-story/);
  assert.doesNotMatch(three.next, /--prune to remove the loose copies of [^;]*refine-story/);
  assert.match(three.next, /Delete the loose copy of [^;]*refine-story[^;]* by hand/);
  assert.ok(!planSync({ home, profile: readProfile("personal", root), root, prune: true }).removals.includes(join(home, ".claude/skills/refine-story")));
  // pluginHome's loose devwiki-authoring matches plugin ai-workspace-kit by name only: by hand too.
  assert.match(three.next, /Delete the loose copy of [^;]*devwiki-authoring/);
});

test("slot 3: a skill with one synced and one hand-made copy beside a plugin gets both steps", async () => {
  const home = pluginHome();
  put(home, `${PLUGIN_A}/skills/refine-story/SKILL.md`, "---\nname: refine-story\ndescription: x\n---\n");
  sync({ home, profileName: "personal", root, dryRun: false, plugins: { claude: [], codex: [] } });
  // refine-story's Claude Code copy is hand-made (no managed note); design-brief's stays sync's own.
  put(home, ".claude/skills/refine-story/SKILL.md", readFileSync(join(root, "skills/refine-story/SKILL.md"), "utf8"));
  put(home, `${PLUGIN_A}/skills/design-brief/SKILL.md`, "---\nname: design-brief\ndescription: x\n---\n");
  const f = await gather({ home });
  assert.ok(f.sync.duplicateNames.includes("design-brief") && f.sync.handDuplicateNames.includes("refine-story"));
  const next = rate(f).find((r) => r.n === 3).next;
  assert.match(next, /--prune to remove the loose copies of [^;]*design-brief/);
  assert.match(next, /Delete the loose copy of [^;]*refine-story/);
});

test("slot 3: local-skills' record wins over the platform's, as in workspace-sync", async () => {
  const home = pluginHome();
  addPromoPlugin(home);
  const mine = "---\nname: promo\ndescription: mine\nmetadata:\n  layer: brand\n---\n";
  put(home, ".claude/skills/promo/SKILL.md", mine);
  const flagged = await gather({ home, platform: root });
  assert.ok(flagged.skills.duplicates.includes("promo"), "the platform records gemsforge-promo/gemsforge-promo");
  put(home, ".gemsforge/local-skills/promo/SKILL.md", mine);
  const f = await gather({ home, platform: root });
  assert.ok(!f.skills.duplicates.includes("promo"), "the owner's own skill records no plugin");
});

test("GemsForge plugins are found by upload, marketplace, author and Codex manifest", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-doctor-owner-"));
  const rpm = "Library/Application Support/Claude/local-agent-mode-sessions/acct/org/rpm";
  put(home, `${rpm}/manifest.json`, JSON.stringify({ plugins: [
    { id: "plugin_u", displayName: "rename-chat", isOwnUpload: true },
    { id: "plugin_k", displayName: "resolve-chat", marketplaceKind: "account_uploads" },
    { id: "plugin_d", displayName: "design", marketplaceName: "anthropic-plugin-directory", upstreamRepoUrl: "https://github.com/anthropics/knowledge-work-plugins" },
  ] }));
  put(home, `${rpm}/plugin_u/.claude-plugin/plugin.json`, JSON.stringify({ name: "rename-chat" }));
  put(home, `${rpm}/plugin_u/skills/rename-chat/SKILL.md`, "---\nname: rename-chat\ndescription: x\n---\n");
  put(home, `${rpm}/plugin_k/.claude-plugin/plugin.json`, JSON.stringify({ name: "resolve-chat" }));
  put(home, `${rpm}/plugin_d/.claude-plugin/plugin.json`, JSON.stringify({ name: "design", author: { name: "Anthropic" } }));
  put(home, `${rpm}/plugin_d/skills/ux-copy/SKILL.md`, "---\nname: ux-copy\ndescription: x\n---\n");
  const installPath = join(home, ".claude/plugins/cache/tools-market/helpers/1.0.0");
  put(home, ".claude/plugins/installed_plugins.json", JSON.stringify({ plugins: { "helpers@tools-market": [{ installPath }], "notes@gemsforge-plugin": [] } }));
  put(home, ".claude/plugins/cache/tools-market/helpers/1.0.0/.claude-plugin/plugin.json", JSON.stringify({ name: "helpers", author: { name: "GemsForge LLC" } }));
  put(home, ".claude/plugins/cache/tools-market/helpers/1.0.0/skills/help/SKILL.md", "---\nname: help\ndescription: x\n---\n");
  const by = Object.fromEntries(claudePlugins(home, {}).plugins.map((p) => [p.name, p.gemsforge]));
  assert.deepEqual(by, { design: false, helpers: true, notes: true, "rename-chat": true, "resolve-chat": true });
  put(home, ".codex/plugins/cache/market/tools/2.0.0/.codex-plugin/plugin.json", JSON.stringify({ name: "tools", repository: "https://github.com/GemsForge/tools" }));
  put(home, ".codex/plugins/cache/market/other/1.0.0/.codex-plugin/plugin.json", JSON.stringify({ name: "other", author: "gemsforge-community" }));
  const codex = codexPlugins(home, '[plugins."tools@market"]\nenabled = true\n[plugins."other@market"]\nenabled = true\n');
  assert.deepEqual(Object.fromEntries(codex.map((p) => [p.name, p.gemsforge])), { other: false, tools: true });
});

test("a skill in both a GemsForge and a third-party plugin counts once, as GemsForge's", async () => {
  const home = pluginHome();
  put(home, ".claude/plugins/cache/cloudflare/cloudflare/1.2.0/skills/devwiki-authoring/SKILL.md", "---\nname: devwiki-authoring\ndescription: x\n---\n");
  const f = await gather({ home });
  assert.ok(f.skills.gemsforgeOnlyClaude.includes("devwiki-authoring"));
  assert.ok(!f.skills.thirdPartyOnlyClaude.includes("devwiki-authoring"));
});

/** A gemsforge-plugin checkout holding the named PLUGIN_SKILLS. */
function pluginRepo(names) {
  const dir = mkdtempSync(join(tmpdir(), "gf-doctor-plugin-repo-"));
  put(dir, ".claude-plugin/plugin.json", JSON.stringify({ name: "ai-workspace-kit", repository: "https://github.com/GemsForge/gemsforge-plugin" }));
  mkdirSync(join(dir, "skills"), { recursive: true });
  for (const n of names) put(dir, `skills/${n}/SKILL.md`, `---\nname: ${n}\ndescription: x\n---\n`);
  return dir;
}

/** A home whose desktop app loads plugin ai-workspace-kit with only `names`, and nothing else loose. */
function gemsforgeOnlyHome(names) {
  const home = mkdtempSync(join(tmpdir(), "gf-doctor-gf-only-"));
  put(home, `${PLUGIN_A.replace("/plugin_a", "")}/manifest.json`, JSON.stringify({ plugins: [{ id: "plugin_a", displayName: "GemsForge" }] }));
  put(home, `${PLUGIN_A}/.claude-plugin/plugin.json`, JSON.stringify({ name: "ai-workspace-kit", repository: "https://github.com/GemsForge/gemsforge-plugin" }));
  for (const n of names) put(home, `${PLUGIN_A}/skills/${n}/SKILL.md`, `---\nname: ${n}\ndescription: x\n---\n`);
  return home;
}

test("slot 3 (#222): sync installs the plugin skills Codex lacks, and Procedures is good once it has", async () => {
  const home = gemsforgeOnlyHome(["dashboard", "studio"]);
  const repo = pluginRepo(["dashboard", "studio"]);
  // Before: the skills are on disk for Claude Code (plugin) but not Codex; sync's dry run says how to fix it.
  sync({ home, profileName: "personal", root, dryRun: false });
  const before = rate(await gather({ home })).find((r) => r.n === 3);
  assert.equal(before.rating, "weak");
  assert.match(before.found, /GemsForge plugin skills with no Codex form: dashboard, studio/);
  assert.match(before.next, /Clone GemsForge\/gemsforge-plugin to ~\/\.gemsforge\/gemsforge-plugin \(or pass --plugin-root\), then run workspace-sync --write to give Codex dashboard, studio/);
  // With the checkout saved but nothing written yet, the step is a plain sync.
  const machine = JSON.parse(readFileSync(join(home, ".gemsforge/machine.json"), "utf8"));
  put(home, ".gemsforge/machine.json", JSON.stringify({ ...machine, pluginRoot: repo }));
  assert.match(rate(await gather({ home })).find((r) => r.n === 3).next, /^Run workspace-sync --write to install dashboard, studio in Codex$/);
  sync({ home, root, dryRun: false });
  const f = await gather({ home });
  assert.deepEqual(f.skills.gemsforgeOnlyClaude, []);
  assert.ok(!f.skills.claude.includes("dashboard"), "Claude Code keeps the plugin's copy");
  const after = rate(f).find((r) => r.n === 3);
  assert.equal(after.rating, "good", after.found);
  assert.equal(rate(f).find((r) => r.n === 11).rating, "good");
});

test("slot 3 (#222): a GemsForge plugin skill with no repository source says so", async () => {
  const home = gemsforgeOnlyHome(["gemsforge-made-up"]);
  sync({ home, profileName: "personal", root, dryRun: false, pluginRoot: pluginRepo([]) });
  const three = rate(await gather({ home })).find((r) => r.n === 3);
  assert.match(three.next, /No repository source for gemsforge-made-up: move each into platform or gemsforge-plugin, or remove the upload \(owner's choice\)/);
});

test("slot 3 (#222): on the work profile the plugin skills are information, not a gap", async () => {
  const home = gemsforgeOnlyHome(["dashboard"]);
  sync({ home, profileName: "work", root, dryRun: false, pluginRoot: pluginRepo(["dashboard"]) });
  const three = rate(await gather({ home })).find((r) => r.n === 3);
  assert.doesNotMatch(three.found, /no Codex form/);
  assert.match(three.found, /the work profile keeps dashboard out of Codex/);
});

test("slot 3 (review 2): a skill the checkout lacks says to pull it, not to sync again", async () => {
  const home = gemsforgeOnlyHome(["dashboard", "studio"]);
  sync({ home, profileName: "personal", root, dryRun: false, pluginRoot: pluginRepo(["dashboard"]) });
  const three = rate(await gather({ home })).find((r) => r.n === 3);
  assert.match(three.next, /Pull GemsForge\/gemsforge-plugin at .*: it lacks studio/);
  assert.doesNotMatch(three.next, /install [^;]*studio in Codex/);
});
