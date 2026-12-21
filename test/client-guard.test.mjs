import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import vm from "node:vm";

// PLAT-246: the client kit's guard hook. One rules file, two runners (Mac and Windows), one list of cases.
const hooks = "clients/kit/codex/hooks";
const rules = JSON.parse(readFileSync(join(hooks, "client-guard-rules.json"), "utf8"));
const fixture = JSON.parse(readFileSync("test/fixtures/client-guard-cases.json", "utf8"));
const reasons = { delete: [rules.patchDelete.reason, ...rules.shell.concat(rules.tools).filter((r) => r.kind === "delete").map((r) => r.reason)], send: rules.shell.concat(rules.tools).filter((r) => r.kind === "send").map((r) => r.reason), notNamed: [rules.clients.notNamed], copyOut: [rules.clients.copyOut], search: [rules.clients.search] };

/** The runner's checks, loaded as the Mac loads them (one plain script). */
function loadGuard() {
  const sandbox = { module: { exports: {} } };
  vm.runInNewContext(readFileSync(join(hooks, "client-guard.js"), "utf8"), sandbox);
  return sandbox.module.exports;
}
const Guard = loadGuard();

/** A pretend home folder with the hook installed and a workspace holding the fixture's client files. */
function pretendHome() {
  const home = mkdtempSync(join(tmpdir(), "gf-client-guard-"));
  const ws = join(home, "My AI Workspace");
  for (const f of fixture.workspace.folders) mkdirSync(join(ws, f), { recursive: true });
  for (const f of fixture.workspace.files) writeFileSync(join(ws, f), "synthetic\n");
  writeFileSync(join(ws, "How my AI helper is set up.md"), "synthetic\n");
  mkdirSync(join(home, ".codex", "hooks"), { recursive: true });
  for (const f of readdirSync(hooks)) cpSync(join(hooks, f), join(home, ".codex", "hooks", f));
  writeFileSync(join(home, ".codex", "My workspace location.txt"), ws + "\n");
  return { home, ws };
}
const fill = (event, ws) => JSON.parse(JSON.stringify(event).replaceAll("{ws}", ws.replaceAll("\\", "/")));
const verdict = (out) => {
  if (!out.trim()) return "allow";
  const reason = JSON.parse(out).hookSpecificOutput.permissionDecisionReason;
  return Object.keys(reasons).find((k) => reasons[k].includes(reason)) ?? `unknown reason: ${reason}`;
};

test("the rules' patterns are plain enough for both PowerShell and JavaScript", () => {
  const patterns = [...rules.shell, ...rules.tools, rules.patchDelete].map((r) => r.pattern).concat(rules.clients.copyVerbs, rules.clients.searchVerbs);
  for (const p of patterns) {
    assert.doesNotThrow(() => new RegExp(p, "i"), p);
    assert.doesNotMatch(p, /\(\?<|\(\?i\)|\\p\{|\(\?=|\(\?!/, `no lookbehind, inline flags, Unicode classes or lookahead: ${p}`);
  }
  for (const r of [...rules.shell, ...rules.tools, rules.patchDelete]) assert.match(r.reason, /^I stopped this: .+ yourself\.$/, "every reason is plain and says what she can do");
});

test("the Node copy of the checks agrees with every case", () => {
  const { ws } = pretendHome();
  const clientsDir = join(ws, "Clients");
  const entries = readdirSync(clientsDir);
  const files = [];
  const walk = (rel) => { for (const n of readdirSync(join(clientsDir, rel))) { const r = `${rel}/${n}`; statSync(join(clientsDir, r)).isDirectory() ? walk(r) : files.push(r); } };
  for (const e of entries) if (statSync(join(clientsDir, e)).isDirectory()) walk(e);
  const states = {};
  for (const c of fixture.cases) {
    const event = fill(c.event, ws);
    const session = c.session ?? "none";
    if (c.mode === "prompt") { states[session] = Guard.merge(states[session], Guard.namedIn(event.prompt, entries, files)); continue; }
    const result = Guard.check(event, { rules, workspace: ws, clientEntries: entries, topEntries: readdirSync(ws), state: states[session] ?? {} });
    assert.equal(verdict(result ? Guard.answer(result) : ""), c.expect, c.name);
  }
  assert.deepEqual(JSON.parse(JSON.stringify(states.a)), { clients: ["Acme Co"], files: ["Acme Co/contract.docx"] }, "a message keeps only the names it mentions");
});

const mac = process.platform === "darwin" && existsSync("/usr/bin/osascript");
test("on a Mac the installed runner gives every case's answer through osascript", { skip: !mac && "not a Mac" }, () => {
  const { home, ws } = pretendHome();
  const script = join(home, ".codex", "hooks", "client-guard.js");
  for (const c of fixture.cases) {
    const event = { session_id: c.session ?? "none", ...fill(c.event, ws) };
    const r = spawnSync("/usr/bin/osascript", ["-l", "JavaScript", script, c.mode ?? "pre"], { input: JSON.stringify(event), encoding: "utf8", env: { ...process.env, GEMSFORGE_GUARD_HOME: home } });
    assert.equal(r.status, 0, c.name);
    assert.equal(verdict(r.stdout), c.expect, c.name);
  }
  // What it keeps is names only, one small file per chat.
  const kept = readdirSync(join(home, ".codex", "hooks", "state")).sort();
  assert.deepEqual(kept, ["a.json", "c.json"]);
  assert.deepEqual(JSON.parse(readFileSync(join(home, ".codex", "hooks", "state", "c.json"), "utf8")), { clients: [], files: ["Beta Bakery/2026/receipts.csv"] });
  for (const f of kept) assert.doesNotMatch(readFileSync(join(home, ".codex", "hooks", "state", f), "utf8"), /synthetic|contract dates|Open receipts/, "no file contents and no message text are kept");
});

test("a broken event or missing rules let the action go ahead and print nothing", { skip: !mac && "not a Mac" }, () => {
  const { home } = pretendHome();
  const script = join(home, ".codex", "hooks", "client-guard.js");
  for (const input of ["not json", ""]) {
    const r = spawnSync("/usr/bin/osascript", ["-l", "JavaScript", script, "pre"], { input, encoding: "utf8", env: { ...process.env, GEMSFORGE_GUARD_HOME: home } });
    assert.equal(r.status, 0);
    assert.equal(r.stdout.trim(), "");
  }
  const r = spawnSync("/usr/bin/osascript", ["-l", "JavaScript", script, "pre"], { input: JSON.stringify({ tool_name: "Bash", tool_input: { command: "rm x" } }), encoding: "utf8", env: { ...process.env, GEMSFORGE_GUARD_HOME: join(home, "nowhere") } });
  assert.equal(r.stdout.trim(), "", "without its rules it allows");
});

test("neither runner reads a file's contents, logs or sends anything", () => {
  const js = readFileSync(join(hooks, "client-guard.js"), "utf8");
  const ps = readFileSync(join(hooks, "client-guard.ps1"), "utf8");
  // The only files they read are the rules, the remembered workspace place and their own per-chat names.
  assert.deepEqual([...js.matchAll(/readText\(([^)]*)\)/g)].map((m) => m[1]).filter((a) => a !== "p"), ['hookDir + "/client-guard-rules.json"', 'home + "/.codex/My workspace location.txt"', "stateFile"]);
  assert.deepEqual([...ps.matchAll(/ReadAllText\(([^)]*\)?)\)/g)].map((m) => m[1]), ["(Join-Path $hookDir 'client-guard-rules.json')", "$locFile", "$stateFile"]);
  for (const text of [js, ps]) {
    assert.doesNotMatch(text, /Invoke-WebRequest\s|Invoke-RestMethod\s|NSURLSession|fetch\(|Write-EventLog|Add-Content|Out-File|console\.log/, "no network and no log");
    assert.doesNotMatch(text, /Get-Content/, "the Windows runner opens no file with Get-Content");
  }
});

// The setups install the guard and the boundary (Mac here; Windows in the Client kit installers workflow).
const runMac = (home) => spawnSync("/bin/bash", ["clients/kit/Setup-MyAI.sh", "--home", home, "--no-pause"], { encoding: "utf8" });

test("Mac setup installs the guard and the boundary, and a second run changes nothing", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-guard-setup-"));
  const first = runMac(home);
  assert.equal(first.status, 0, first.stderr);
  const codexHome = join(home, ".codex");
  for (const f of ["client-guard.js", "client-guard-rules.json"]) assert.equal(readFileSync(join(codexHome, "hooks", f), "utf8"), readFileSync(join(hooks, f), "utf8"), f);
  const settings = JSON.parse(readFileSync(join(codexHome, "hooks.json"), "utf8"));
  const runner = `/usr/bin/osascript -l JavaScript '${join(codexHome, "hooks", "client-guard.js")}'`;
  assert.equal(settings.hooks.PreToolUse[0].hooks[0].command, `${runner} pre`);
  assert.equal(settings.hooks.UserPromptSubmit[0].hooks[0].command, `${runner} prompt`);
  assert.equal(settings.hooks.PreToolUse[0].matcher, undefined, "it checks every tool");
  const config = readFileSync(join(codexHome, "config.toml"), "utf8");
  assert.match(config, /^# >>> GemsForge kit: boundary choice[^\n]*\ndefault_permissions = "gemsforge-workspace"\n/);
  assert.ok(config.includes(`"${join(home, "My AI Workspace")}" = "write"`), "only the workspace is writable");
  assert.match(config, /":root" = "deny"\n/);
  assert.match(config, /\[permissions\.gemsforge-workspace\.network\]\nenabled = false\n# <<< GemsForge kit: boundary profile\n$/);
  assert.match(first.stdout, /Codex now works only inside /);
  const second = runMac(home);
  assert.doesNotMatch(second.stdout, /Added:|Updated|Made folder/);
  assert.equal(readFileSync(join(codexHome, "config.toml"), "utf8"), config);
});

test("Mac setup leaves settings that choose their own sandbox alone, and backs up a guard she changed", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-guard-setup-"));
  mkdirSync(join(home, ".codex", "hooks"), { recursive: true });
  const own = 'sandbox_mode = "workspace-write"\n';
  writeFileSync(join(home, ".codex", "config.toml"), own);
  writeFileSync(join(home, ".codex", "hooks", "client-guard-rules.json"), "{}\n");
  const r = runMac(home);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(join(home, ".codex", "config.toml"), "utf8"), own, "her own sandbox choice stays");
  assert.match(r.stdout, /already choose how far Codex can reach, so I left them/);
  assert.match(r.stdout, /Boundary not added: your Codex settings \(config\.toml\) already choose their own\./);
  const backups = readdirSync(join(home, ".codex", "hooks")).filter((f) => f.startsWith("client-guard-rules.json.backup-"));
  assert.deepEqual(backups.map((f) => readFileSync(join(home, ".codex", "hooks", f), "utf8")), ["{}\n"], "the changed guard is kept as a backup");
});

test("both setups fill in the same hook settings and boundary from the kit's one copy", () => {
  const ps = readFileSync("clients/kit/Setup-MyAI.ps1", "utf8");
  const sh = readFileSync("clients/kit/Setup-MyAI.sh", "utf8");
  for (const text of [ps, sh]) {
    assert.match(text, /hooks.template.json/);
    assert.match(text, /boundary\.toml/);
    assert.match(text, /Codex now works only inside /);
    assert.match(text, /Boundary not added: your Codex settings \(config\.toml\) already choose their own\./);
  }
  assert.match(ps, /\$HookFiles = @\('client-guard\.ps1', 'client-guard-rules\.json'\)/);
  assert.match(sh, /for name in client-guard\.js client-guard-rules\.json; do/);
  const boundary = readFileSync(join(hooks, "boundary.toml"), "utf8");
  assert.equal(boundary.split(/^---\n/m).length, 2, "one top block and one end block");
});
