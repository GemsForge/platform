import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

// Client AI kit (#144): Codex rules + job skills for a client, and the Windows setup script.
const kit = "clients/kit";
const codex = join(kit, "codex");
const skillsDir = join(codex, ".agents", "skills");
const skills = readdirSync(skillsDir);
const expected = ["connect-accounts", "facebook-merchant", "home-owner", "organize-workspace", "real-estate", "secure-digital-life", "tax-paperwork", "tiktok-content"];
const setupGuide = "How my AI helper is set up.md";
const kitText = () => [join(codex, "AGENTS.md"), join(codex, setupGuide), join(kit, "README.md"), join(kit, "Setup-MyAI.ps1"), join(kit, "Setup-MyAI.sh"), join(kit, "setup", "Setup-Window.ps1"), join(kit, "setup", "SetupOutput.ps1"), ...skills.map((s) => join(skillsDir, s, "SKILL.md"))]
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

// PLAT-236: the kit follows Earned structure. One version number, a stated purpose, and files over chat memory.
test("the kit has one version, and the rules and both installer builds carry it", () => {
  const version = readFileSync(join(kit, "VERSION"), "utf8");
  assert.match(version, /^\d+\.\d+\.\d+\n$/, "VERSION is one x.y.z line");
  const rules = readFileSync(join(codex, "AGENTS.md"), "utf8");
  const stated = [...rules.matchAll(/\bversion (\d+\.\d+\.\d+)/g)].map((m) => m[1]);
  assert.deepEqual(stated, [version.trim()], "the rules name the kit version once, and it matches VERSION");
  const workflow = readFileSync(".github/workflows/client-kit-installers.yml", "utf8");
  assert.match(workflow, /\$version = \(Get-Content -LiteralPath clients\\kit\\VERSION -Raw\)\.Trim\(\)\n.+\n\s+& \$env:ISCC "\/DAppVersion=\$version"/, "the Windows build reads VERSION");
  assert.match(workflow, /build-pkg\.sh "\$\(tr -d '\[:space:\]' < clients\/kit\/VERSION\)"/, "the Mac build reads VERSION");
  // A build by hand takes the same number: the Mac script reads VERSION, and the Windows script refuses to guess.
  assert.match(readFileSync(join(kit, "installer", "mac", "build-pkg.sh"), "utf8"), /VERSION="\$\{1:-\$\(tr -d '\[:space:\]' < "\$KIT\/VERSION"\)\}"/);
  assert.match(readFileSync(join(kit, "installer", "windows", "MyAIKit.iss"), "utf8"), /#ifndef AppVersion\r?\n\s+#error /);
  const readme = [...readFileSync(join(kit, "README.md"), "utf8").matchAll(/\bversion (\d+\.\d+\.\d+)/g)].map((m) => m[1]);
  assert.ok(readme.length > 0 && readme.every((v) => v === version.trim()), "the guide's example shows the same version");
  assert.doesNotMatch(workflow, /GITHUB_RUN_NUMBER/, "no second version source");
});

test("the rules state the purpose, keep things in files and fit on one screen", () => {
  const rules = readFileSync(join(codex, "AGENTS.md"), "utf8");
  assert.match(rules.split("\n## ")[0], /\*\*What this workspace is for:\*\* .+ don't belong here\./, "purpose comes before the first section");
  assert.match(rules, /\n- \*\*Files, not memory:\*\* .+ offer to save it in a file in the folder it belongs to/);
  // Saving to files never outranks the safety rules: no secrets, nothing copied out of the private folders unasked.
  assert.match(rules, /\n- \*\*Safety comes first:\*\* .+ Never save a secret, and don't copy from my private folders unless I ask\./);
  assert.match(rules, /\n- \*\*Read the file first:\*\* .+`Personal\/My accounts\.csv`.+`Shop\/Catalog\.csv`/);
  assert.match(rules, /\n- \*\*Notice repeats:\*\* .+ keep asking for the same kind of job and no skill covers it, tell me/);
  assert.match(rules, /\n- \*\*Kit version:\*\* /);
  const lines = rules.trimEnd().split("\n");
  assert.ok(lines.length <= 50, `rules are ${lines.length} lines; keep them to one screen (50)`);
  // A rule longer than three lines of about 100 characters belongs in a skill.
  for (const line of lines) assert.ok(line.length <= 320, `too long for a rule: ${line.slice(0, 60)}…`);
});

// PLAT-238: the workspace holds the setup facts, and Codex answers setup questions from that file.
test("the setup guide names the places the setup scripts and installers really use", () => {
  const guide = readFileSync(join(codex, setupGuide), "utf8");
  const rules = readFileSync(join(codex, "AGENTS.md"), "utf8");
  assert.ok(rules.includes("read `" + setupGuide + "` in my workspace"), "the rules point to the guide");
  const ps1 = readFileSync(join(kit, "Setup-MyAI.ps1"), "utf8");
  const sh = readFileSync(join(kit, "Setup-MyAI.sh"), "utf8");
  for (const script of [ps1, sh]) assert.ok(script.includes(setupGuide), "both setups install the guide");
  // Windows column: the folders Setup-MyAI.ps1 builds under the user folder, and the installer's own folder and log.
  for (const place of ["%USERPROFILE%\\My AI Workspace", "%USERPROFILE%\\.codex\\AGENTS.md", "%USERPROFILE%\\.agents\\skills", "%LOCALAPPDATA%\\GemsForge\\My AI Kit", "setup-log.txt", "GemsForge-My-AI-Kit-Setup.exe"]) assert.ok(guide.includes(place), place);
  assert.match(ps1, /\$WorkspaceName = 'My AI Workspace'/);
  assert.match(ps1, /Join-Path \$HomeDir '\.codex'/);
  assert.match(ps1, /Join-Path \(Join-Path \$HomeDir '\.agents'\) 'skills'/);
  const iss = readFileSync(join(kit, "installer", "windows", "MyAIKit.iss"), "utf8");
  assert.match(iss, /DefaultDirName=\{localappdata\}\\GemsForge\\My AI Kit/);
  assert.match(iss, /\{app\}\\setup-log\.txt/);
  assert.match(iss, /OutputBaseFilename=GemsForge-My-AI-Kit-Setup/);
  // Mac column.
  for (const place of ["~/My AI Workspace", "~/.codex/AGENTS.md", "~/.agents/skills", "~/Library/Application Support/GemsForge/My AI Kit", "~/Library/Logs/GemsForge-My-AI-Kit.log", "GemsForge-My-AI-Kit.pkg"]) assert.ok(guide.includes(place), place);
  assert.match(sh, /WORKSPACE_NAME="My AI Workspace"/);
  assert.match(sh, /\$HOME_DIR\/\.codex\/AGENTS\.md/);
  assert.match(sh, /\$HOME_DIR\/\.agents\/skills\//);
  const postinstall = readFileSync(join(kit, "installer", "mac", "scripts", "postinstall"), "utf8");
  assert.match(postinstall, /Library\/Application Support\/GemsForge\/My AI Kit/);
  assert.match(postinstall, /Library\/Logs\/GemsForge-My-AI-Kit\.log/);
  // Every skill and workspace folder the check-up lists is one the kit really makes.
  for (const name of expected) assert.ok(guide.includes("`" + name + "`"), name);
  for (const folder of ["Taxes", "Home", "Real estate", "Shop", "Content", "Personal", "Projects", "To sort"]) assert.ok(guide.includes(folder), folder);
  assert.match(guide, /Codex only looks\. It changes nothing\. It doesn't open or list the files inside Taxes, Home, Real estate or Personal/);
  // Claims about the installers: the backup name, the Mac's home-only install, the app's name in Windows Settings.
  assert.ok(guide.includes("`.backup-`"));
  for (const script of [ps1, sh]) assert.match(script, /\.backup-/);
  assert.match(readFileSync(join(kit, "installer", "mac", "Distribution.xml"), "utf8"), /enable_currentUserHome="true"/);
  assert.match(guide, /keep \*\*Install for me only\*\*/);
  assert.match(iss, /UninstallDisplayName=GemsForge My AI Kit/);
  assert.match(guide, /\*\*GemsForge My AI Kit\*\*, then \*\*Uninstall\*\*/);
  // A Mac password goes in the Mac's own box, never in Codex.
  assert.match(guide, /my Mac password in its own box; I type it there, never in Codex/);
  assert.match(guide, /Codex never runs the installer or changes a setting for me/);
});

// #163: every "N job skills" / "N skills" count in the kit's own text matches the real number of skill folders.
test("every skill count in the kit text matches the skills folder", () => {
  const files = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(md|ps1|sh|cmd|command|html|iss|txt)$|postinstall$/.test(e.name)) files.push(p);
    }
  };
  walk(kit);
  let seen = 0;
  for (const f of files) {
    // Plain text ("8 job skills") and stat tiles ("<b>8</b><span>job skills").
    const text = readFileSync(f, "utf8").replace(/<\/b><span>/g, " ");
    for (const m of text.matchAll(/\b(\d+) (?:job )?skills\b/g)) {
      seen++;
      assert.equal(Number(m[1]), expected.length, `${f}: says ${m[0]}`);
    }
  }
  assert.ok(seen > 0, "found at least one count");
});

// #163: the accounts list and shop catalog start empty with fixed columns, and hold no secrets.
test("the starter accounts list and shop catalog have their columns and no rows", () => {
  const lists = {
    [join(codex, "workspace", "Personal", "My accounts.csv")]: "Account,What I use it for,Sign in with,Two-step login,Connected to ChatGPT,Permission setting,Date connected,Last checked,Notes",
    [join(codex, "workspace", "Shop", "Catalog.csv")]: "Item ID,Item,Category,Condition,Cost,Price,Status,Listed on,Date listed,Date sold,Sold for,Fees,Profit,Photos,Notes",
  };
  for (const [file, header] of Object.entries(lists)) assert.equal(readFileSync(file, "utf8"), header + "\n", file);
  const accounts = readFileSync(join(skillsDir, "connect-accounts", "SKILL.md"), "utf8");
  assert.ok(accounts.includes(lists[join(codex, "workspace", "Personal", "My accounts.csv")].split(",").join(", ")), "skill names the accounts columns");
  assert.match(accounts, /Never sign in, connect, disconnect or change a setting for me/);
  assert.doesNotMatch(lists[join(codex, "workspace", "Personal", "My accounts.csv")], /password|code|PIN|number/i);
  const shop = readFileSync(join(skillsDir, "facebook-merchant", "SKILL.md"), "utf8");
  assert.ok(shop.includes(lists[join(codex, "workspace", "Shop", "Catalog.csv")].split(",").join(", ")), "skill names the catalog columns");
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
  for (const f of ["Taxes", "Home", "Real estate", "Shop", "Content", "Personal", join("To sort", "To delete"), "AGENTS.md", setupGuide]) {
    assert.ok(existsSync(join(home, "My AI Workspace", f)), f);
  }
  assert.equal(readFileSync(join(home, ".codex", "AGENTS.md"), "utf8"), readFileSync(join(codex, "AGENTS.md"), "utf8"));
  for (const name of expected) assert.ok(existsSync(join(home, ".agents", "skills", name, "SKILL.md")), name);
  for (const f of [join("Personal", "My accounts.csv"), join("Shop", "Catalog.csv")]) assert.ok(existsSync(join(home, "My AI Workspace", f)), f);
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
  // PLAT-238: the setup guide is the kit's own file, so a newer kit replaces it and keeps the old copy.
  const guide = join(home, "My AI Workspace", setupGuide);
  writeFileSync(guide, "an older guide\n");
  assert.equal(run(home).status, 0);
  assert.equal(readFileSync(guide, "utf8"), readFileSync(join(codex, setupGuide), "utf8"));
  const guideBackups = readdirSync(join(home, "My AI Workspace")).filter((f) => f.startsWith(setupGuide + ".backup-"));
  assert.equal(guideBackups.length, 1);
  assert.equal(readFileSync(join(home, "My AI Workspace", guideBackups[0]), "utf8"), "an older guide\n");
});

test("setup stops with a plain message and no changes when the user folder is missing", { skip: !pwsh && "PowerShell not installed" }, () => {
  const home = join(mkdtempSync(join(tmpdir(), "gf-client-")), "missing");
  const result = run(home);
  assert.notEqual(result.status, 0);
  assert.match(result.stdout + result.stderr, /Something went wrong: Couldn't find your user folder/);
  assert.ok(!existsSync(home));
});

// Setup window (#146): "Start Setup" opens a GemsForge window that runs Setup-MyAI.ps1 and reads what it prints.
test("Start Setup (Windows) opens the setup window, which ships with the logo", () => {
  const cmd = readFileSync(join(kit, "Start Setup (Windows).cmd"), "utf8");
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

// Mac setup (#147): Setup-MyAI.sh is the Mac twin of Setup-MyAI.ps1, started by "Start Setup (Mac).command".
const runMac = (home) => spawnSync("bash", [join(kit, "Setup-MyAI.sh"), "--home", home, "--no-pause"], { encoding: "utf8" });

test("the Mac launcher and setup can be double-clicked and use only what a Mac has", () => {
  for (const f of ["Setup-MyAI.sh", "Start Setup (Mac).command"]) {
    assert.ok(statSync(join(kit, f)).mode & 0o100, `${f}: executable`);
    const text = readFileSync(join(kit, f), "utf8");
    assert.match(text, /^#!\/bin\/bash\n/, `${f}: runs with the Mac's own bash`);
    assert.doesNotMatch(text, /\r/, `${f}: no Windows line endings`);
  }
  const sh = readFileSync(join(kit, "Setup-MyAI.sh"), "utf8");
  // bash 3.2 (the one macOS ships) has none of these.
  assert.doesNotMatch(sh, /declare -A|mapfile|readarray|\$\{[A-Za-z_]+(,,|\^\^)\}/);
  assert.match(readFileSync(join(kit, "Start Setup (Mac).command"), "utf8"), /Setup-MyAI\.sh/);
});

test("Mac setup creates the same workspace, rules and skills as Windows, and a second run changes nothing", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-client-mac-"));
  const first = runMac(home);
  assert.equal(first.status, 0, first.stderr);
  for (const f of ["Taxes", "Home", "Real estate", "Shop", "Content", "Personal", join("To sort", "To delete"), "AGENTS.md", setupGuide, join("Projects", "My first project", "Project note.md")]) {
    assert.ok(existsSync(join(home, "My AI Workspace", f)), f);
  }
  assert.equal(readFileSync(join(home, ".codex", "AGENTS.md"), "utf8"), readFileSync(join(codex, "AGENTS.md"), "utf8"));
  for (const name of expected) assert.ok(existsSync(join(home, ".agents", "skills", name, "SKILL.md")), name);
  assert.match(first.stdout, /Step 6 of 6/);
  assert.match(first.stdout, /All done!/);
  const second = runMac(home);
  assert.equal(second.status, 0, second.stderr);
  assert.doesNotMatch(second.stdout, /Added:|Updated|Made folder/);
});

test("Mac setup keeps a backup of a rules file it replaces, and never replaces a project note", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-client-mac-"));
  mkdirSync(join(home, ".codex"));
  writeFileSync(join(home, ".codex", "AGENTS.md"), "my old rules\n");
  writeFileSync(join(home, ".codex", "config.toml"), "keep = true\n");
  const note = join(home, "My AI Workspace", "Projects", "My first project", "Project note.md");
  mkdirSync(join(home, "My AI Workspace", "Projects", "My first project"), { recursive: true });
  writeFileSync(note, "my own note\n");
  const result = runMac(home);
  assert.equal(result.status, 0, result.stderr);
  const backups = readdirSync(join(home, ".codex")).filter((f) => f.startsWith("AGENTS.md.backup-"));
  assert.equal(backups.length, 1);
  assert.equal(readFileSync(join(home, ".codex", backups[0]), "utf8"), "my old rules\n");
  assert.equal(readFileSync(join(home, ".codex", "config.toml"), "utf8"), "keep = true\n");
  assert.equal(readFileSync(note, "utf8"), "my own note\n");
  // PLAT-238: the setup guide is the kit's own file, so a newer kit replaces it and keeps the old copy.
  const guide = join(home, "My AI Workspace", setupGuide);
  writeFileSync(guide, "an older guide\n");
  assert.equal(runMac(home).status, 0);
  assert.equal(readFileSync(guide, "utf8"), readFileSync(join(codex, setupGuide), "utf8"));
  const guideBackups = readdirSync(join(home, "My AI Workspace")).filter((f) => f.startsWith(setupGuide + ".backup-"));
  assert.equal(guideBackups.length, 1);
  assert.equal(readFileSync(join(home, "My AI Workspace", guideBackups[0]), "utf8"), "an older guide\n");
});

test("Mac setup stops with a plain message and no changes when the home folder is missing", () => {
  const home = join(mkdtempSync(join(tmpdir(), "gf-client-mac-")), "missing");
  const result = runMac(home);
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /Something went wrong: Couldn't find your home folder/);
  assert.ok(!existsSync(home));
});

test("the walkthrough offers Windows or Mac and names both launchers", () => {
  const page = readFileSync(join(kit, "Start-Here.html"), "utf8");
  assert.match(page, /<input type="radio" name="os" value="win">/);
  assert.match(page, /<input type="radio" name="os" value="mac">/);
  assert.match(page, /Start Setup \(Windows\)/);
  assert.match(page, /Start Setup \(Mac\)/);
  assert.match(page, /'Computer: '/, "the notes say which computer");
  for (const f of ["Start Setup (Windows).cmd", "Start Setup (Mac).command"]) assert.ok(existsSync(join(kit, f)), f);
});
