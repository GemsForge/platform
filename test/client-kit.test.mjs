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
const kitText = () => [join(codex, "AGENTS.md"), join(kit, "README.md"), join(kit, "Setup-MyAI.ps1"), ...skills.map((s) => join(skillsDir, s, "SKILL.md"))]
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
