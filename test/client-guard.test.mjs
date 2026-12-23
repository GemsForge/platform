import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

// PLAT-246: the client kit's guard. guard.js (Mac) and guard.ps1 (Windows) must give the same answer for every case.
const guardDir = resolve("clients/kit/codex/guard");
const { reasons, cases } = JSON.parse(readFileSync("test/client-guard-cases.json", "utf8"));
const osascript = process.platform === "darwin" && spawnSync("osascript", ["-e", "1"]).status === 0;
// GUARD_POWERSHELL=powershell runs the Windows cases under Windows PowerShell 5.1 (the installers workflow does).
const pwsh = [process.env.GUARD_POWERSHELL, "pwsh", "powershell"].filter(Boolean).find((p) => spawnSync(p, ["-NoProfile", "-Command", "1"]).status === 0);

/** A synthetic workspace with two clients, and a kit folder for the guard's own notes. */
function setup() {
  const home = mkdtempSync(join(tmpdir(), "guard-"));
  const ws = join(home, "My AI Workspace");
  for (const f of ["Clients/Sample Client/W-2 2025.pdf", "Clients/Other Person/1099.pdf", "To sort/old.txt"]) {
    mkdirSync(join(ws, f, ".."), { recursive: true });
    writeFileSync(join(ws, f), "synthetic");
  }
  const kitDir = join(home, ".codex", "my-ai-kit");
  mkdirSync(kitDir, { recursive: true });
  writeFileSync(join(home, ".codex", "My workspace location.txt"), `${ws}\n`);
  return { home, ws, kitDir };
}

const runners = {
  mac: (mode, kitDir, event) => spawnSync("osascript", ["-l", "JavaScript", join(guardDir, "guard.js"), mode, kitDir], { input: JSON.stringify(event), encoding: "utf8" }),
  win: (mode, kitDir, event) => spawnSync(pwsh, ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(guardDir, "guard.ps1"), mode, kitDir], { input: JSON.stringify(event), encoding: "utf8" }),
};

/** Runs her message, then the step; returns the reason key the guard gave, or "allow". */
function answer(system, env, c) {
  const fill = (s) => s.replaceAll("{ws}", system === "win" ? env.ws.replaceAll("/", "\\") : env.ws);
  const session = "synthetic-session";
  const said = runners[system]("prompt", env.kitDir, { hook_event_name: "UserPromptSubmit", session_id: session, cwd: env.ws, prompt: c.prompt ?? "Hello" });
  assert.equal(said.status, 0, said.stderr);
  assert.equal(said.stdout.trim(), "", "her message is never answered or stopped");
  const tool = c.tool ?? "Bash";
  const input = c.input ?? { command: fill(c.command) };
  const cwd = c.cwd ? join(env.ws, ...c.cwd.split("/")) : env.ws;
  const out = runners[system]("pretool", env.kitDir, { hook_event_name: "PreToolUse", session_id: session, cwd, tool_name: tool, tool_input: input, tool_use_id: "t1", turn_id: "u1", transcript_path: null, permission_mode: "default", model: "m" });
  assert.equal(out.status, 0, out.stderr);
  if (!out.stdout.trim()) return "allow";
  const reply = JSON.parse(out.stdout);
  assert.equal(reply.hookSpecificOutput.hookEventName, "PreToolUse");
  assert.equal(reply.hookSpecificOutput.permissionDecision, "deny");
  const reason = reply.hookSpecificOutput.permissionDecisionReason;
  return Object.keys(reasons).find((k) => reason.includes(reasons[k])) ?? `unknown reason: ${reason}`;
}

for (const [system, can] of [["mac", osascript], ["win", Boolean(pwsh)]]) {
  test(`the ${system === "mac" ? "Mac" : "Windows"} guard gives the expected answer for every case`, { skip: !can && `${system === "mac" ? "osascript" : "PowerShell"} not available` }, () => {
    const env = setup();
    const wrong = [];
    for (const c of cases.filter((c) => c.os === system || c.os === "any")) {
      const got = answer(system, env, c);
      if (got !== c.expect) wrong.push(`${c.name}: expected ${c.expect}, got ${got}`);
    }
    assert.deepEqual(wrong, []);
    // It keeps no words of her message and no client names: only fingerprints.
    const named = readFileSync(join(env.kitDir, "named.txt"), "utf8");
    assert.doesNotMatch(named, /sample|client|other|person|1099|w-2/i);
  });
}

test("every reason is plain words and every case names a reason the guard has", () => {
  for (const c of cases) assert.ok(c.expect === "allow" || c.expect in reasons, c.name);
  for (const system of ["mac", "win"]) assert.ok(cases.some((c) => c.os === system && c.expect === "allow"), `${system} has harmless cases`);
  const js = readFileSync(join(guardDir, "guard.js"), "utf8");
  const ps = existsSync(join(guardDir, "guard.ps1")) ? readFileSync(join(guardDir, "guard.ps1"), "utf8") : "";
  for (const [key, words] of Object.entries(reasons)) {
    assert.ok(js.includes(words), `guard.js says: ${words}`);
    assert.ok(ps.includes(words), `guard.ps1 says: ${words}`);
    void key;
  }
});

// ---- the setup installs the guard, its hooks and the boundary ----
const kit = "clients/kit";
const setups = {
  mac: (home) => spawnSync("bash", [join(kit, "Setup-MyAI.sh"), "--home", home, "--no-pause", "--type", "both"], { encoding: "utf8" }),
  win: (home) => spawnSync(pwsh, ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(kit, "Setup-MyAI.ps1"), "-HomeDir", home, "-NoPause", "-WorkspaceType", "both"], { encoding: "utf8" }),
};
const kitHooks = (config) => Object.values(config.hooks).flat().flatMap((g) => g.hooks).filter((h) => String(h.statusMessage ?? "").startsWith("My AI Kit guard"));

for (const [system, can] of [["mac", osascript], ["win", Boolean(pwsh)]]) {
  const label = system === "mac" ? "Mac" : "Windows";
  const skip = !can && `${label} tools not available`;
  test(`${label} setup adds the guard, its two hooks and the boundary, keeps her own hooks, and a second run changes nothing`, { skip }, () => {
    const home = mkdtempSync(join(tmpdir(), "guard-setup-"));
    mkdirSync(join(home, ".codex"));
    const mine = { hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo mine" }] }], Stop: [{ hooks: [{ type: "command", command: "echo done" }] }] }, note: "mine" };
    writeFileSync(join(home, ".codex", "hooks.json"), JSON.stringify(mine));
    const first = setups[system](home);
    assert.equal(first.status, 0, first.stdout + first.stderr);
    const guard = join(home, ".codex", "my-ai-kit", system === "mac" ? "guard.js" : "guard.ps1");
    assert.equal(readFileSync(guard, "utf8"), readFileSync(join(guardDir, system === "mac" ? "guard.js" : "guard.ps1"), "utf8"));
    const config = JSON.parse(readFileSync(join(home, ".codex", "hooks.json"), "utf8"));
    assert.equal(config.note, "mine");
    assert.deepEqual(config.hooks.Stop, mine.hooks.Stop);
    assert.deepEqual(config.hooks.PreToolUse[0], mine.hooks.PreToolUse[0], "her own hook comes first and is unchanged");
    assert.deepEqual(config.hooks.PreToolUse[1]?.matcher, "Bash|apply_patch|mcp__.*", JSON.stringify(config.hooks).slice(0, 1500));
    assert.equal(kitHooks(config).length, 2);
    assert.ok(readdirSyncSafe(join(home, ".codex")).some((f) => f.startsWith("hooks.json.backup-")), "her hooks file is kept as a backup");
    const toml = readFileSync(join(home, ".codex", "config.toml"), "utf8");
    const ws = join(home, "My AI Workspace");
    assert.match(toml, /^default_permissions = "my-ai-kit"\n/);
    assert.ok(toml.includes(`\n"${ws.replaceAll("\\", "\\\\")}" = "write"\n`), "the boundary names this workspace");
    assert.ok(toml.includes('\n":root" = "deny"\n') && toml.includes('\n"~/.codex/auth.json" = "deny"\n'));
    const second = setups[system](home);
    assert.equal(second.status, 0, second.stderr);
    for (const f of ["hooks.json", "config.toml", join("my-ai-kit", system === "mac" ? "guard.js" : "guard.ps1")]) assert.match(second.stdout, new RegExp(`Already up to date: .*${f.replace(/[\\.]/g, "\\$&")}`), f);
  });

  test(`${label} setup leaves her hooks file and Codex settings alone when it can't change them safely`, { skip }, () => {
    const home = mkdtempSync(join(tmpdir(), "guard-setup-"));
    mkdirSync(join(home, ".codex"));
    writeFileSync(join(home, ".codex", "hooks.json"), "{ not json");
    writeFileSync(join(home, ".codex", "config.toml"), 'sandbox_mode = "workspace-write"\n');
    const run = setups[system](home);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readFileSync(join(home, ".codex", "hooks.json"), "utf8"), "{ not json");
    assert.equal(readFileSync(join(home, ".codex", "config.toml"), "utf8"), 'sandbox_mode = "workspace-write"\n');
    assert.match(run.stdout, /Left your hooks file alone .*Your guard is not on/);
    assert.match(run.stdout, /Left your Codex settings alone .*sandbox_mode.*Your boundary is not on/);
  });
}

test("the Mac hooks run the installed guard, and a changed guard stops every step", { skip: !osascript && "osascript not available" }, () => {
  const home = mkdtempSync(join(tmpdir(), "guard-run-"));
  assert.equal(setups.mac(home).status, 0);
  const config = JSON.parse(readFileSync(join(home, ".codex", "hooks.json"), "utf8"));
  const [pre, prompt] = kitHooks(config).map((h) => h.command);
  const ws = join(home, "My AI Workspace");
  // Codex runs a hook command with the login shell: $SHELL -lc "<command>".
  const hook = (command, event) => spawnSync("/bin/zsh", ["-lc", command], { cwd: ws, input: JSON.stringify({ session_id: "s", cwd: ws, ...event }), encoding: "utf8" });
  assert.equal(hook(prompt, { hook_event_name: "UserPromptSubmit", prompt: "Hello" }).stdout, "");
  assert.equal(hook(pre, { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "ls" } }).stdout, "");
  assert.match(hook(pre, { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "rm x" } }).stdout, /"permissionDecision":"deny".+would delete a file/);
  writeFileSync(join(home, ".codex", "my-ai-kit", "guard.js"), "function run() {}\n");
  assert.match(hook(pre, { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "ls" } }).stdout, /"permissionDecision":"deny".+its file was changed or is missing.+Run your setup again/);
  assert.equal(hook(prompt, { hook_event_name: "UserPromptSubmit", prompt: "Hello" }).stdout, "", "her message still goes through");
});

test("the Windows hooks run the installed guard through cmd.exe, and a changed guard stops every step", { skip: !(process.platform === "win32" && pwsh) && "Windows only" }, () => {
  const home = mkdtempSync(join(tmpdir(), "guard-run-"));
  const run = setups.win(home);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const [pre, prompt] = kitHooks(JSON.parse(readFileSync(join(home, ".codex", "hooks.json"), "utf8"))).map((h) => h.command);
  const ws = join(home, "My AI Workspace");
  // Codex runs a hook command as %COMSPEC% /C "<command>".
  const hook = (command, event) => spawnSync(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", `"${command}"`], { cwd: ws, input: JSON.stringify({ session_id: "s", cwd: ws, ...event }), encoding: "utf8", windowsVerbatimArguments: true });
  assert.equal(hook(prompt, { hook_event_name: "UserPromptSubmit", prompt: "Hello" }).stdout.trim(), "");
  assert.equal(hook(pre, { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "Get-ChildItem" } }).stdout.trim(), "");
  assert.match(hook(pre, { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "Remove-Item x" } }).stdout, /"permissionDecision":\s*"deny".+would delete a file/);
  writeFileSync(join(home, ".codex", "my-ai-kit", "guard.ps1"), "exit 0\n");
  assert.match(hook(pre, { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "Get-ChildItem" } }).stdout, /"permissionDecision":"deny".+its file was changed or is missing.+Run your setup again/);
  assert.equal(hook(prompt, { hook_event_name: "UserPromptSubmit", prompt: "Hello" }).stdout.trim(), "", "her message still goes through");
});

function readdirSyncSafe(dir) {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}
