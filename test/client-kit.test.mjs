import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

// Client AI kit (#144): Codex rules + job skills for a client, and the Windows setup script.
const kit = "clients/kit";
const codex = join(kit, "codex");
const skillsDir = join(codex, ".agents", "skills");
const skills = readdirSync(skillsDir);
const expected = ["facebook-merchant", "home-owner", "organize-workspace", "real-estate", "secure-digital-life", "tax-paperwork", "tiktok-content"];
const kitText = () => [join(codex, "AGENTS.md"), join(kit, "README.md"), join(kit, "Setup-MyAI.ps1"), join(kit, "setup", "Setup-Window.ps1"), join(kit, "setup", "SetupOutput.ps1"), ...skills.map((s) => join(skillsDir, s, "SKILL.md"))]
  .map((f) => [f, readFileSync(f, "utf8")]);

test("the kit has the rules file and one skill per job", () => {
  assert.ok(existsSync(join(codex, "AGENTS.md")));
  assert.deepEqual([...skills].sort(), expected);
});

test("every skill has Codex frontmatter, a Never list and an example", () => {
  for (const name of skills) {
    const md = readFileSync(join(skillsDir, name, "SKILL.md"), "utf8");
    const front = md.match(/^---\nname: (.+)\ndescription: (.+)\n---\n/);
    assert.ok(front, `${name}: frontmatter`);
    assert.equal(front[1], name);
    assert.ok(front[2].length <= 300, `${name}: description is short`);
    assert.match(md, /\n## Never\n- Never /, `${name}: Never list`);
    assert.match(md, /\n## Example\n/, `${name}: example`);
  }
});

test("the rules name every skill", () => {
  const rules = readFileSync(join(codex, "AGENTS.md"), "utf8");
  for (const name of expected) assert.ok(rules.includes("`" + name + "`"), name);
});

test("the kit holds no personal data or GemsForge-internal rules", () => {
  for (const [file, text] of kitText()) {
    assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.[\w.]+/, `${file}: email address`);
    assert.doesNotMatch(text, /\b\d{3}-\d{2}-\d{4}\b/, `${file}: SSN-like number`);
    assert.doesNotMatch(text, /\(?\d{3}\)?[ .-]\d{3}-\d{4}/, `${file}: phone number`);
    // Client names are kept out by review, not listed here: this repository is public.
    assert.doesNotMatch(text, /staging|QA-PP|pull request|decisions\/0|Rules used/i, `${file}: GemsForge-internal rule`);
  }
});

const pwsh = ["pwsh", "/opt/pwsh/pwsh"].find((p) => spawnSync(p, ["-v"]).status === 0);
const run = (home) => spawnSync(pwsh, ["-NoProfile", "-File", join(kit, "Setup-MyAI.ps1"), "-HomeDir", home, "-NoPause"], { encoding: "utf8" });

test("setup creates the workspace, rules and skills, and a second run changes nothing", { skip: !pwsh && "PowerShell not installed" }, () => {
  const home = mkdtempSync(join(tmpdir(), "gf-client-"));
  const first = run(home);
  assert.equal(first.status, 0, first.stderr);
  for (const f of ["Taxes", "Home", "Real estate", "Shop", "Content", "Personal", join("To sort", "To delete"), "AGENTS.md"]) {
    assert.ok(existsSync(join(home, "My AI Workspace", f)), f);
  }
  assert.equal(readFileSync(join(home, ".codex", "AGENTS.md"), "utf8"), readFileSync(join(codex, "AGENTS.md"), "utf8"));
  for (const name of expected) assert.ok(existsSync(join(home, ".agents", "skills", name, "SKILL.md")), name);
  const second = run(home);
  assert.equal(second.status, 0, second.stderr);
  assert.doesNotMatch(second.stdout, /Added:|Updated|Made folder/);
});

test("setup keeps a backup of a rules file it replaces and leaves other files alone", { skip: !pwsh && "PowerShell not installed" }, () => {
  const home = mkdtempSync(join(tmpdir(), "gf-client-"));
  mkdirSync(join(home, ".codex"));
  writeFileSync(join(home, ".codex", "AGENTS.md"), "my old rules\n");
  writeFileSync(join(home, ".codex", "config.toml"), "keep = true\n");
  const result = run(home);
  assert.equal(result.status, 0, result.stderr);
  const backups = readdirSync(join(home, ".codex")).filter((f) => f.startsWith("AGENTS.md.backup-"));
  assert.equal(backups.length, 1);
  assert.equal(readFileSync(join(home, ".codex", backups[0]), "utf8"), "my old rules\n");
  assert.equal(readFileSync(join(home, ".codex", "config.toml"), "utf8"), "keep = true\n");
});

test("setup stops with a plain message and no changes when the user folder is missing", { skip: !pwsh && "PowerShell not installed" }, () => {
  const home = join(mkdtempSync(join(tmpdir(), "gf-client-")), "missing");
  const result = run(home);
  assert.notEqual(result.status, 0);
  assert.match(result.stdout + result.stderr, /Something went wrong: Couldn't find your user folder/);
  assert.ok(!existsSync(home));
});

// Setup window (#146): "Start Setup" opens a GemsForge window that runs Setup-MyAI.ps1 and reads what it prints.
test("Start Setup opens the setup window, which ships with the logo", () => {
  const cmd = readFileSync(join(kit, "Start Setup.cmd"), "utf8");
  assert.match(cmd, /\r\n/, "Windows line endings");
  assert.match(cmd, /-Sta -WindowStyle Hidden -File "%~dp0setup\\Setup-Window\.ps1"/);
  const logo = readFileSync(join(kit, "setup", "gemsforge-logo.png"));
  assert.equal(logo.subarray(1, 4).toString(), "PNG");
  const window = readFileSync(join(kit, "setup", "Setup-Window.ps1"));
  // Windows PowerShell 5.1 reads a file without a byte order mark as ANSI, which garbles the window's text.
  assert.deepEqual([...window.subarray(0, 3)], [0xef, 0xbb, 0xbf], "UTF-8 byte order mark");
  const text = window.toString("utf8");
  assert.match(text, /Refined for real life\./);
  assert.match(text, /gemsforge\.com/);
  assert.match(text, /Start-ClassicSetup/, "falls back to the classic setup");
});

const pwshJson = (script) => {
  const r = spawnSync(pwsh, ["-NoProfile", "-Command", script], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
};
const readRun = (outFile) => pwshJson(`. ./${kit}/setup/SetupOutput.ps1; Read-SetupOutput (Get-Content -LiteralPath '${outFile}') | ConvertTo-Json -Depth 5`);

test("the setup window scripts parse in PowerShell", { skip: !pwsh && "PowerShell not installed" }, () => {
  for (const f of ["Setup-Window.ps1", "SetupOutput.ps1"]) {
    const errors = pwshJson(`$e = $null; [void][System.Management.Automation.Language.Parser]::ParseFile((Resolve-Path '${join(kit, "setup", f)}'), [ref]$null, [ref]$e); ConvertTo-Json @($e | ForEach-Object { $_.Message })`);
    assert.deepEqual(errors, [], f);
  }
});

test("the window reads the steps, workspace and changes from a real setup run", { skip: !pwsh && "PowerShell not installed" }, () => {
  const home = mkdtempSync(join(tmpdir(), "gf-client-"));
  const out = join(home, "first.txt");
  writeFileSync(out, run(home).stdout);
  const first = readRun(out);
  assert.equal(first.Steps.length, 6);
  assert.deepEqual(first.Steps.slice(1).map((s) => s.Done), [true, true, true, true, true]);
  assert.equal(first.Workspace, join(home, "My AI Workspace"));
  assert.equal(first.Finished, true);
  assert.equal(first.Error, null);
  assert.ok(first.Changes.some((c) => c.startsWith("Made folder:")));
  // The test machine has no ChatGPT app, so step 1 asks for attention.
  assert.equal(first.AppMissing, true);
  assert.equal(first.Steps[0].Done, false);
  writeFileSync(out, run(home).stdout);
  const second = readRun(out);
  assert.ok(second.Changes.every((c) => !/^(Added|Updated|Made folder)/.test(c)), "second run changes nothing");
});

test("the window shows the plain error message when the setup stops", { skip: !pwsh && "PowerShell not installed" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "gf-client-"));
  const out = join(dir, "error.txt");
  const r = run(join(dir, "missing"));
  writeFileSync(out, r.stdout + r.stderr);
  const result = readRun(out);
  assert.match(result.Error, /^Couldn't find your user folder/);
  assert.equal(result.Finished, false);
});
