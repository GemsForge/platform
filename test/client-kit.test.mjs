import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

// Client AI kit (#144): Codex rules + job skills for a client, and the Windows setup script.
const kit = "clients/kit";
const codex = join(kit, "codex");
const skillsDir = join(codex, ".agents", "skills");
const skills = readdirSync(skillsDir);
const expected = ["connect-accounts", "facebook-merchant", "home-owner", "make-a-skill", "manage-accounts", "organize-workspace", "real-estate", "secure-digital-life", "tax-paperwork", "tiktok-content"];
// PLAT-241: a skill the client made herself lives in the same skills folder, in a folder that starts with this.
const ownPrefix = "my-";
const setupGuide = "How my AI helper is set up.md";
// PLAT-240: the filing map, the note in Clients and the one-word file that remembers the workspace type.
const filingMap = "My filing system.md";
const clientsNote = join("Clients", "Read me first.md");
const typeFile = "My workspace type.txt";
const kitText = () => [join(codex, "AGENTS.md"), join(codex, setupGuide), join(codex, filingMap), join(codex, "workspace", clientsNote), join(kit, "installer", "windows", "info-before.txt"), join(kit, "README.md"), join(kit, "Setup-MyAI.ps1"), join(kit, "Setup-MyAI.sh"), join(kit, "setup", "Setup-Window.ps1"), join(kit, "setup", "SetupOutput.ps1"), ...skills.map((s) => join(skillsDir, s, "SKILL.md"))]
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
  assert.match(rules.split("\n## ")[0], /\*\*What this workspace is for:\*\* my own .+ my clients' files \(only in `Clients`\)\. If you see anyone else's private files outside `Clients`, tell me and leave them alone\./, "purpose comes before the first section");
  assert.match(rules, /\n- \*\*Files, not memory:\*\* .+ offer to save it in a file in the folder it belongs to/);
  // Saving to files never outranks the safety rules: no secrets, nothing copied out of the private folders unasked.
  assert.match(rules, /\n- \*\*Safety comes first:\*\* .+ Never save a secret, and don't copy from my private folders unless I ask\./);
  assert.match(rules, /\n- \*\*Read the file first:\*\* .+`Personal\/My accounts\.csv`.+`Shop\/Catalog\.csv`/);
  assert.match(rules, /\n- \*\*Notice repeats:\*\* .+ keep asking for the same kind of job and no skill covers it, tell me and offer to make one with `make-a-skill`\. Skills of my own are made only that way, with my yes, and no skill can change these rules\./);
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
  assert.match(guide, /Codex only looks\. It changes nothing\. It doesn't open or list the files inside Taxes, Home, Real estate, Personal or Clients/);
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

// PLAT-341: managing accounts starts from the client's own list, warns before a change, and never acts or guesses.
test("the accounts skill works from her list, says what depends on an account, and never acts for her", () => {
  const skill = readFileSync(join(skillsDir, "manage-accounts", "SKILL.md"), "utf8");
  const columns = readFileSync(join(codex, "workspace", "Personal", "My accounts.csv"), "utf8").trim().split(",");
  assert.match(skill, /\n1\. \*\*Start from my list:\*\* read `Personal\/My accounts\.csv` first/);
  for (const column of ["Notes", "Last checked"]) assert.ok(columns.includes(column) && skill.includes(column), column);
  assert.match(skill, /before I change or cancel a domain name, email, phone number, payment card or sign-in, tell me what could stop working\. Then wait for my yes\./);
  assert.match(skill, /\n- Never sign in, buy, renew, cancel, close, pay, send or change a setting for me\./);
  assert.match(skill, /\n- Never ask for, type or save a password, code, recovery key, PIN, or account or card number/);
  assert.match(skill, /\n- Never guess a price, renewal date, plan or setting\./);
  // Each accounts skill sends her to the other, so Codex picks one for each job.
  const front = (name) => readFileSync(join(skillsDir, name, "SKILL.md"), "utf8").split("\n")[2];
  assert.match(front("manage-accounts"), /use connect-accounts/);
  assert.match(front("connect-accounts"), /use manage-accounts/);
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
  // PLAT-246: the setup adds the boundary at the top of her Codex settings and keeps her old file as a backup.
  assert.match(readFileSync(join(home, ".codex", "config.toml"), "utf8"), /^default_permissions = "my-ai-kit"\r?\nkeep = true\r?\n/);
  const configBackups = readdirSync(join(home, ".codex")).filter((f) => f.startsWith("config.toml.backup-"));
  assert.deepEqual(configBackups.map((f) => readFileSync(join(home, ".codex", f), "utf8")), ["keep = true\n"]);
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
  // PLAT-246: her Codex settings keep everything of hers; the boundary is added and the old file kept as a backup.
  // Off a Mac (no osascript to read the settings) the setup leaves them as they are.
  const config = readFileSync(join(home, ".codex", "config.toml"), "utf8");
  if (existsSync("/usr/bin/osascript")) {
    assert.match(config, /^default_permissions = "my-ai-kit"\nkeep = true\n/);
    assert.match(config, /\n\[permissions\.my-ai-kit\.filesystem\]\n/);
    const configBackups = readdirSync(join(home, ".codex")).filter((f) => f.startsWith("config.toml.backup-"));
    assert.deepEqual(configBackups.map((f) => readFileSync(join(home, ".codex", f), "utf8")), ["keep = true\n"]);
  } else assert.equal(config, "keep = true\n");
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

// PLAT-240: a filing system that fits the workspace. Setup takes a workspace type (personal, business or both),
// makes only that type's top-level folders, and remembers the choice in the workspace.
const quoted = (text) => [...text.matchAll(/'([^']+)'/g)].map((m) => m[1]);
const folderLists = () => {
  const sh = readFileSync(join(kit, "Setup-MyAI.sh"), "utf8");
  const ps1 = readFileSync(join(kit, "Setup-MyAI.ps1"), "utf8");
  const fromSh = (name) => sh.match(new RegExp(`^${name}_FOLDERS="([^"]+)"$`, "m"))[1].split("|");
  const fromPs1 = (name) => quoted(ps1.match(new RegExp(`^\\$${name}Folders = @\\((.+)\\)$`, "m"))[1]);
  const lists = { personal: fromSh("PERSONAL"), business: fromSh("BUSINESS"), shared: fromSh("SHARED") };
  assert.deepEqual({ personal: fromPs1("Personal"), business: fromPs1("Business"), shared: fromPs1("Shared") }, lists, "Windows and Mac make the same folders");
  return lists;
};
const lists = folderLists();
const topLevel = (names) => names.filter((n) => !n.includes("/")).sort();
const foldersOf = { personal: topLevel([...lists.personal, ...lists.shared]), business: topLevel([...lists.business, ...lists.shared]), both: topLevel([...lists.personal, ...lists.business, ...lists.shared]) };
const filesOf = {
  personal: [join("Personal", "My accounts.csv"), join("Shop", "Catalog.csv")],
  business: [clientsNote],
  both: [join("Personal", "My accounts.csv"), join("Shop", "Catalog.csv"), clientsNote],
};
const madeFolders = (home) => readdirSync(join(home, "My AI Workspace"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
const snapshot = (dir) => readdirSync(dir, { recursive: true }).map(String).sort();

test("the folder lists are the owner's base areas, and personal is today's folders", () => {
  assert.deepEqual(lists.personal, ["Taxes", "Home", "Real estate", "Shop", "Content", "Personal"]);
  assert.deepEqual(lists.business, ["Ownership and compliance", "Brand kit", "Templates", "Business knowledge", "Clients", "Products and services", "Marketing", "Tools"]);
  assert.deepEqual(lists.shared, ["Projects", "To sort", "To sort/To delete"]);
  // The paths the skills use keep their names.
  const rules = readFileSync(join(codex, "AGENTS.md"), "utf8");
  for (const path of ["Personal/My accounts.csv", "Shop/Catalog.csv"]) assert.ok(rules.includes("`" + path + "`"), path);
  assert.ok(readFileSync(join(skillsDir, "organize-workspace", "SKILL.md"), "utf8").includes("`To sort/To delete`"));
});

test("the filing map names every folder the setup makes and no other", () => {
  const map = readFileSync(join(codex, filingMap), "utf8");
  const section = (title) => map.split("\n## ").find((part) => part.startsWith(title + "\n"));
  const rows = (title) => [...section(title).matchAll(/^\| `([^`]+)` \| (.+) \|$/gm)].map((m) => m[1]);
  assert.deepEqual(rows("Personal areas"), lists.personal);
  assert.deepEqual(rows("Business areas"), lists.business);
  assert.deepEqual(rows("Every workspace"), lists.shared);
  // Every folder says what belongs in it, and no other table names a folder.
  const all = [...map.matchAll(/^\| `([^`]+)` \| (.+) \|$/gm)];
  assert.equal(all.length, lists.personal.length + lists.business.length + lists.shared.length);
  for (const [, name, what] of all) assert.ok(what.trim().length > 20, `${name}: says what belongs there`);
  for (const title of ["Where a new file goes", "Naming files", "When to add a subfolder", "My clients' files", "Never", "Example"]) assert.ok(section(title), title);
  assert.match(map, /\*\*Date first:\*\* .+`2026-12-15 repair quote\.pdf`/);
  assert.match(map, /\*\*The third of a kind:\*\* /);
  assert.match(map, /\*\*One per client:\*\* a client's folder is made when the first file for that client arrives/);
  assert.match(map, /\*\*Never without my yes:\*\* Codex never moves, renames or deletes my files or folders until/);
  assert.ok(map.includes("`" + typeFile + "`"), "the map says where the type is remembered");
  // The setup guide lists the same folders for each type.
  const guide = readFileSync(join(codex, setupGuide), "utf8");
  assert.ok(guide.includes(`| **personal** | ${lists.personal.join(", ")} |`), "guide: personal folders");
  assert.ok(guide.includes(`| **business** | ${lists.business.join(", ")} |`), "guide: business folders");
  assert.ok(guide.includes("`" + typeFile + "`"));
  assert.match(guide, /\*\*Folders:\*\* Codex compares the top of my workspace with the table for my type, plus Projects and To sort, and names each folder that is missing/);
  // Both setups install the map, and the rules and the organizing skill send Codex to it.
  for (const f of ["Setup-MyAI.ps1", "Setup-MyAI.sh"]) assert.ok(readFileSync(join(kit, f), "utf8").includes(filingMap), f);
  assert.match(readFileSync(join(codex, "AGENTS.md"), "utf8"), /\n- \*\*Where files go:\*\* .+read `My filing system\.md` in my workspace and follow it\./);
  assert.match(readFileSync(join(skillsDir, "organize-workspace", "SKILL.md"), "utf8"), /\n1\. Read `My filing system\.md` in my workspace first\./);
});

test("clients' files have one folder and three rules, and the old rule is gone", () => {
  const rules = readFileSync(join(codex, "AGENTS.md"), "utf8");
  for (const [file, text] of kitText()) assert.doesNotMatch(text, /clients' documents and anyone else's private files don't belong here/i, file);
  assert.doesNotMatch(rules, /don't belong here/);
  assert.match(rules, /\n- \*\*Sensitive folders:\*\* treat anything in `Taxes`, `Home`, `Real estate` and `Clients`,/);
  // The three protections read the same, word for word, in the rules, the map, the note, the setup guide and the README.
  const protections = [
    "- **Ask before opening:** Codex opens a file in `Clients` only when I name that client or that file in my request.",
    "- **It stays in the folder:** nothing from a client's file goes into another folder, a summary, a note or a project unless I ask.",
    "- **Never sent, never deleted:** Codex never emails, uploads, shares or deletes a client's file. I do that myself.",
  ];
  const note = readFileSync(join(codex, "workspace", clientsNote), "utf8");
  const guide = readFileSync(join(codex, setupGuide), "utf8");
  const map = readFileSync(join(codex, filingMap), "utf8");
  const readme = readFileSync(join(kit, "README.md"), "utf8");
  for (const [name, text] of [["rules", rules], ["map", map], ["note", note], ["guide", guide], ["README", readme]]) {
    for (const line of protections) assert.ok(text.includes("\n" + line + "\n"), `${name}: ${line.slice(0, 40)}`);
  }
  // They are written rules, not a lock, and every place she reads them says so.
  // PLAT-246: and the guard enforces two of them, which every place says, with what it can't see.
  for (const [name, text] of [["map", map], ["note", note], ["guide", guide], ["README", readme]]) assert.ok(text.includes("\n- **Rules and a guard:** these are written rules that Codex follows, and the guard on this computer also stops Codex opening a client's file that wasn't named, or copying one out of `Clients`. The guard can't see apps connected in ChatGPT, so the rules still count.\n"), `${name}: rules and a guard`);
  for (const [file, text] of kitText()) assert.doesNotMatch(text, /Nothing locks the folder/, file);
  // The ChatGPT setting is her own step, and opening a client's file sends its contents to OpenAI.
  for (const [name, text] of [["note", note], ["guide", guide]]) {
    assert.match(text, /I turn off \*\*Improve the model for everyone\*\*/, `${name}: names the setting`);
    assert.match(text, /\*\*Settings\*\*, then \*\*Data controls\*\*/, `${name}: says where it is`);
    assert.match(text, /Codex can't see or change this setting/, `${name}: it is her step`);
    assert.ok(text.includes("\n- **What opening means:** when I ask Codex to open a client's file, its contents go to ChatGPT (OpenAI) so it can read them. The setting above stops them being used for training; it doesn't keep them on my computer.\n"), `${name}: what opening means`);
  }
  assert.match(readme, /\*\*What opening means:\*\* when you ask Codex to open a client's file, its contents go to ChatGPT \(OpenAI\)/);
  for (const [file, text] of kitText()) assert.doesNotMatch(text, /client.{0,60}(never|don't|doesn't) leaves? (my|your) computer/i, file);
  // The organizing skill follows the same rule: open only when she names the client or the file.
  const organize = readFileSync(join(skillsDir, "organize-workspace", "SKILL.md"), "utf8");
  assert.match(organize, /\n- Never open a file in `Clients` unless I name that client or that file in my request, and never copy from, send or delete one\./);
  assert.doesNotMatch(organize, /Never open, copy from/);
  // The README ships to her computer: her voice, no GemsForge story references.
  const added = readme.slice(readme.indexOf("## Workspace type"), readme.indexOf("## Try these first"));
  assert.doesNotMatch(added, /\b(she|her)\b|owner decision|platform#/i);
  // A business workspace has no Personal or Shop folder: the rules and the map still read sensibly.
  assert.match(rules, /or a project \(its project note\), read that file if I have it\./);
  assert.match(rules, /`Shop\/Catalog\.csv`\), if I have one, right away/);
  assert.match(map, /\n- \*\*My accounts list:\*\* it lives in `Personal`\. In a business workspace Codex may make that folder for it, with my yes\./);
  assert.match(guide, /\*\*Client setting:\*\* when my workspace has a Clients folder, .+ It can't check that for me\./);
});

const runMacType = (home, type) => spawnSync("bash", [join(kit, "Setup-MyAI.sh"), "--home", home, "--no-pause", ...(type ? ["--type", type] : [])], { encoding: "utf8" });
const runType = (home, type) => spawnSync(pwsh, ["-NoProfile", "-File", join(kit, "Setup-MyAI.ps1"), "-HomeDir", home, "-NoPause", ...(type ? ["-WorkspaceType", type] : [])], { encoding: "utf8" });

// The same checks for the Mac script and the Windows script.
for (const [system, setup, skip] of [["Mac", runMacType, false], ["Windows", runType, !pwsh && "PowerShell not installed"]]) {
  test(`${system} setup makes exactly the folders of each workspace type, and a second run changes nothing`, { skip }, () => {
    for (const type of ["personal", "business", "both"]) {
      const home = mkdtempSync(join(tmpdir(), "gf-client-type-"));
      const first = setup(home, type);
      assert.equal(first.status, 0, first.stderr);
      const ws = join(home, "My AI Workspace");
      assert.deepEqual(madeFolders(home), foldersOf[type], type);
      assert.ok(existsSync(join(ws, "To sort", "To delete")), `${type}: To delete`);
      assert.equal(readFileSync(join(ws, typeFile), "utf8"), type + "\n");
      for (const f of ["AGENTS.md", setupGuide, filingMap, join("Projects", "My first project", "Project note.md"), ...filesOf[type]]) assert.ok(existsSync(join(ws, f)), `${type}: ${f}`);
      for (const f of filesOf.both.filter((x) => !filesOf[type].includes(x))) assert.ok(!existsSync(join(ws, f)), `${type}: no ${f}`);
      const before = snapshot(home);
      // A run without a choice keeps the remembered type.
      const second = setup(home);
      assert.equal(second.status, 0, second.stderr);
      assert.doesNotMatch(second.stdout, /Added:|Updated|Made folder|Remembered/, type);
      assert.match(second.stdout, new RegExp(`Workspace type: ${type}\\.`));
      assert.deepEqual(snapshot(home), before, `${type}: second run changes nothing`);
    }
  });

  test(`${system} setup without a choice makes today's folders, widening only adds, narrowing removes nothing`, { skip }, () => {
    const home = mkdtempSync(join(tmpdir(), "gf-client-type-"));
    const ws = join(home, "My AI Workspace");
    assert.equal(setup(home).status, 0);
    assert.deepEqual(madeFolders(home), ["Content", "Home", "Personal", "Projects", "Real estate", "Shop", "Taxes", "To sort"]);
    assert.equal(readFileSync(join(ws, typeFile), "utf8"), "personal\n");
    // Her own files and an extra folder of hers.
    writeFileSync(join(ws, "Taxes", "2026-01-15 synthetic form.txt"), "mine\n");
    mkdirSync(join(ws, "My own folder"));
    writeFileSync(join(ws, "Personal", "My accounts.csv"), "my list\n");
    const before = snapshot(home);
    const wider = setup(home, "both");
    assert.equal(wider.status, 0, wider.stderr);
    const after = snapshot(home);
    for (const path of before) assert.ok(after.includes(path), `kept: ${path}`);
    const added = after.filter((path) => !before.includes(path));
    assert.deepEqual(added, [...lists.business, clientsNote].map((path) => join("My AI Workspace", path)).sort(), "only the business folders and the Clients note are new");
    assert.equal(readFileSync(join(ws, typeFile), "utf8"), "both\n");
    assert.equal(readFileSync(join(ws, "Taxes", "2026-01-15 synthetic form.txt"), "utf8"), "mine\n");
    assert.equal(readFileSync(join(ws, "Personal", "My accounts.csv"), "utf8"), "my list\n");
    // Narrowing changes the remembered word and nothing else.
    const narrower = setup(home, "business");
    assert.equal(narrower.status, 0, narrower.stderr);
    assert.deepEqual(snapshot(home), after);
    assert.equal(readFileSync(join(ws, typeFile), "utf8"), "business\n");
    // A word that isn't a type is refused before anything changes.
    const wrong = setup(home, "office");
    assert.notEqual(wrong.status, 0);
    assert.match(wrong.stdout + wrong.stderr, /Something went wrong: I don't know the workspace type 'office'/);
    assert.deepEqual(snapshot(home), after);
  });

  test(`${system} setup replaces the filing map and the Clients note from a newer kit and keeps the old copies`, { skip }, () => {
    const home = mkdtempSync(join(tmpdir(), "gf-client-type-"));
    const ws = join(home, "My AI Workspace");
    assert.equal(setup(home, "business").status, 0);
    const mine = join(ws, "Clients", "Sample Client", "2026-02-10 synthetic file.txt");
    mkdirSync(join(ws, "Clients", "Sample Client"));
    writeFileSync(mine, "a client's file\n");
    for (const file of [filingMap, clientsNote]) writeFileSync(join(ws, file), "an older copy\n");
    assert.equal(setup(home).status, 0);
    for (const [file, from] of [[filingMap, join(codex, filingMap)], [clientsNote, join(codex, "workspace", clientsNote)]]) {
      assert.equal(readFileSync(join(ws, file), "utf8"), readFileSync(from, "utf8"), file);
      const dir = join(ws, file, "..");
      const backups = readdirSync(dir).filter((f) => f.startsWith(file.split(/[\\/]/).pop() + ".backup-"));
      assert.equal(backups.length, 1, `${file}: one backup`);
      assert.equal(readFileSync(join(dir, backups[0]), "utf8"), "an older copy\n");
    }
    assert.equal(readFileSync(mine, "utf8"), "a client's file\n");
    // Narrowed to personal, the Clients folder stays, so its note is still kept current.
    assert.equal(setup(home, "personal").status, 0);
    writeFileSync(join(ws, clientsNote), "a stale copy\n");
    const later = setup(home);
    assert.equal(later.status, 0, later.stderr);
    assert.match(later.stdout, /Workspace type: personal\./);
    assert.equal(readFileSync(join(ws, clientsNote), "utf8"), readFileSync(join(codex, "workspace", clientsNote), "utf8"));
    // A personal workspace that never had Clients gets no note and no folder.
    const plain = mkdtempSync(join(tmpdir(), "gf-client-type-"));
    assert.equal(setup(plain, "personal").status, 0);
    assert.ok(!existsSync(join(plain, "My AI Workspace", "Clients")));
  });

  test(`${system} setup copes with a workspace type file it can't understand, read or write`, { skip }, () => {
    // Understood: extra spaces, capitals, Windows line ends and a byte order mark from a text editor.
    for (const [content, type] of [["Business\r\n", "business"], ["  both  \n", "both"], ["\ufeffbusiness\n", "business"]]) {
      const home = mkdtempSync(join(tmpdir(), "gf-client-type-"));
      mkdirSync(join(home, "My AI Workspace"));
      writeFileSync(join(home, "My AI Workspace", typeFile), content);
      const result = setup(home);
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, new RegExp(`Workspace type: ${type}\\.`), JSON.stringify(content));
      assert.doesNotMatch(result.stdout, /couldn't understand/);
      assert.deepEqual(madeFolders(home), foldersOf[type]);
    }
    // Not understood: empty or another word. One plain line says so, personal is used, and the file is put right.
    for (const content of ["", "\n", "office\n", "personal business\n"]) {
      const home = mkdtempSync(join(tmpdir(), "gf-client-type-"));
      mkdirSync(join(home, "My AI Workspace"));
      writeFileSync(join(home, "My AI Workspace", typeFile), content);
      const result = setup(home);
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /I couldn't understand 'My workspace type\.txt', so I used: personal\./, JSON.stringify(content));
      assert.deepEqual(madeFolders(home), foldersOf.personal);
      assert.equal(readFileSync(join(home, "My AI Workspace", typeFile), "utf8"), "personal\n");
      assert.doesNotMatch(setup(home).stdout, /couldn't understand|Remembered/);
    }
    // Can't be read or written at all (here: a folder with that name). Plain lines, no raw errors, and the setup finishes.
    const home = mkdtempSync(join(tmpdir(), "gf-client-type-"));
    mkdirSync(join(home, "My AI Workspace", typeFile), { recursive: true });
    const result = setup(home, "business");
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    assert.match(result.stdout, /I couldn't save your workspace type in 'My workspace type\.txt'\./);
    assert.match(result.stdout, /All done!/);
    assert.doesNotMatch(result.stdout, /Something went wrong|Is a directory|Exception|denied/i);
    assert.deepEqual(madeFolders(home), [...foldersOf.business, typeFile].sort());
  });
}

test("Mac setup stops with a plain message for an option without its value or one it doesn't know", () => {
  const home = mkdtempSync(join(tmpdir(), "gf-client-mac-"));
  const bad = (...args) => spawnSync("bash", [join(kit, "Setup-MyAI.sh"), "--no-pause", "--home", home, ...args], { encoding: "utf8", timeout: 20000 });
  for (const flag of ["--type", "--home", "--workspace", "--workspace-folder"]) {
    const result = bad(flag);
    assert.equal(result.status, 1, `${flag}: stops`);
    assert.ok(result.stdout.includes(`Something went wrong: The option '${flag}' needs a value after it.`), flag);
  }
  const unknown = bad("--tpye", "business");
  assert.equal(unknown.status, 1);
  assert.match(unknown.stdout, /Something went wrong: I don't know the option '--tpye'\./);
  assert.deepEqual(readdirSync(home), [], "nothing was made");
  // The launcher and the installer pass only options the setup knows.
  assert.match(readFileSync(join(kit, "Start Setup (Mac).command"), "utf8"), /\/bin\/bash "\.\/Setup-MyAI\.sh"\n$/);
  assert.match(readFileSync(join(kit, "installer", "mac", "scripts", "postinstall"), "utf8"), /Setup-MyAI\.sh" --no-pause --home "\$USER_HOME"\n/);
});

test("the walkthrough and the Mac installer's first page mention the workspace type", () => {
  const page = readFileSync(join(kit, "Start-Here.html"), "utf8");
  assert.match(page, /Click <b>Next<\/b> twice\. When it asks what the workspace is for, pick <b>Personal<\/b>, <b>Business<\/b> or <b>Both<\/b>, click <b>Next<\/b>, then <b>Install<\/b>\./);
  assert.match(page, /pick what the workspace is for \(<b>Personal<\/b>, <b>Business<\/b> or <b>Both<\/b>\), then press <b>Start setup<\/b>\./);
  assert.match(page, /Click <b>Start setup<\/b>\. When it asks what the workspace is for, click <b>Personal<\/b>, <b>Business<\/b> or <b>Both<\/b>\./);
  assert.match(readFileSync(join(kit, "installer", "mac", "resources", "welcome.html"), "utf8"), /with the folders for your workspace type\. The first time, that is a personal workspace\./);
});

test("every way into the setup can pass the workspace type", () => {
  const window = readFileSync(join(kit, "setup", "Setup-Window.ps1"), "utf8");
  for (const name of ["TypePersonal", "TypeBusiness", "TypeBoth"]) assert.match(window, new RegExp(`<RadioButton x:Name="${name}" GroupName="WorkspaceType"`), name);
  // The window passes a type only when one was remembered or clicked, so a moved workspace it couldn't read keeps its own.
  assert.match(window, /\$options = ' -NoPause'\n  if \(\$state\.TypeSet\) \{ \$options \+= ' -WorkspaceType ' \+ \(Get-ChosenType\) \}/);
  assert.match(window, /foreach \(\$radio in @\(\$ui\.TypePersonal, \$ui\.TypeBusiness, \$ui\.TypeBoth\)\) \{ \$radio\.Add_Click\(\{ \$state\.TypeSet = \$true \}\) \}/);
  assert.ok(window.includes(typeFile), "the window starts on the remembered type");
  const iss = readFileSync(join(kit, "installer", "windows", "MyAIKit.iss"), "utf8");
  assert.match(iss, /CreateInputOptionPage\(wpInfoBefore, 'What is this workspace for\?'/);
  assert.match(iss, /\{param:WORKSPACETYPE\|\}/);
  assert.match(iss, /' -WorkspaceType ' \+ WorkspaceType/);
  assert.ok(iss.includes(typeFile));
  // Mac: the launcher's dialog asks; the installer can't, so its kit copy carries the launcher for a later run.
  const sh = readFileSync(join(kit, "Setup-MyAI.sh"), "utf8");
  assert.match(sh, /--type\) TYPE_CHOICE=/);
  assert.match(sh, /"Personal\nBusiness\nBoth" "\$current"/);
  assert.match(readFileSync(join(kit, "installer", "mac", "build-pkg.sh"), "utf8"), /cp "\$KIT\/Setup-MyAI\.sh" "\$KIT\/Start Setup \(Mac\)\.command" /);
  const guide = readFileSync(join(codex, setupGuide), "utf8");
  assert.match(guide, /\*\*The Mac installer doesn't ask:\*\* it keeps my remembered type\./);
  // Windows PowerShell 5.1 reads a script without a byte order mark as ANSI, so the classic setup stays plain ASCII.
  assert.doesNotMatch(readFileSync(join(kit, "Setup-MyAI.ps1"), "utf8"), /[^\x00-\x7f]/);
});

// PLAT-241: a skill that makes skills. The client's own skills share the skills folder with the kit's, in folders
// that start with "my-". The setup copies only the kit's named skill folders, so a prefix no kit skill uses is
// what keeps hers from being replaced or removed by a re-run or a newer kit.
const ownSkill = join(ownPrefix + "weekly-shop-report", "SKILL.md");
const ownSkillText = "---\nname: my-weekly-shop-report\ndescription: Use when I ask for the weekly shop report.\n---\n\n# Synthetic skill for the tests\n";

test("no kit skill uses the name start kept for the client's own skills", () => {
  for (const name of skills) assert.ok(!name.startsWith(ownPrefix), `${name}: kit skills never start with ${ownPrefix}`);
  // Neither setup names a single skill: each copies whatever folders the kit holds, so the guarantee above is enough.
  assert.match(readFileSync(join(kit, "Setup-MyAI.sh"), "utf8"), /for skill in "\$KIT_DIR\/\.agents\/skills\/"\*\/; do/);
  assert.match(readFileSync(join(kit, "Setup-MyAI.ps1"), "utf8"), /Get-ChildItem -LiteralPath \$SkillsFrom -Directory \| ForEach-Object/);
  // The Windows uninstaller removes only the kit's own copy: it names no place in the user's skills folder.
  const iss = readFileSync(join(kit, "installer", "windows", "MyAIKit.iss"), "utf8");
  assert.deepEqual([...iss.matchAll(/^Type: .+$/gm)].map((m) => m[0]), ['Type: files; Name: "{app}\\setup-log.txt"']);
  assert.doesNotMatch(iss, /\.agents/);
});

test("the make-a-skill skill is earned, approved, safe to keep and kept on a list", () => {
  const skill = readFileSync(join(skillsDir, "make-a-skill", "SKILL.md"), "utf8");
  // When: she asks, or the third time by hand. The rules' "Notice repeats" line sends Codex here.
  assert.match(skill, /^description: Use when I say "make this a skill", "I keep doing this" or "remember how to do this", when I have done the same job by hand, step by step, for the third time/m);
  // Earned first: a one-off, a single fact and a rule each stop; existing skills are read first.
  assert.match(skill, /\n1\. \*\*Check it has earned a skill:\*\* .+ If not, say which of these it is, and stop:\n   - \*\*A one-off:\*\* .+\n   - \*\*One fact to remember:\*\* offer to save it in a file instead\.\n   - \*\*A rule for every chat:\*\* it belongs in my rules, which GemsForge keeps up to date\.\n/);
  assert.match(skill, /\n2\. \*\*Look at my skills first:\*\* .+offer to add to it; .+Don't change a kit skill/);
  assert.match(skill, /never an existing skill copied under a new name/);
  // Her approval: the draft in plain words, then her yes, then one place to write.
  assert.match(skill, /\n4\. \*\*Write the draft in plain words and show me:\*\* its name, its kind, when you will use it, the steps, and what it never does\./);
  assert.match(skill, /\n5\. \*\*Wait for my yes\.\*\* Save nothing before it\./);
  assert.match(skill, /\n6\. \*\*Save it in my skills folder:\*\* `\.agents\/skills` in my user folder, in a new folder whose name starts with `my-`.+Save the skill nowhere else\./);
  assert.match(skill, /\n- Never save, change or move a skill before I say yes\./);
  // Her own skills keep the reserved start, and her list is named the same everywhere.
  assert.match(skill, /\n- \*\*Always `my-` first:\*\* .+Kit skills never start with `my-`, so the setup and a newer kit never replace or remove mine\./);
  assert.match(skill, /\n7\. \*\*Add it to my list:\*\* `My skills\.md` in the top of my workspace, a table with Skill, Kind \(Business or General\), What it does, Date made and Notes\./);
  // Safe to keep: no secrets, no client details, and never looser rules.
  assert.match(skill, /\n- Never put a password, PIN, two-step code, Social Security number, account number or card number in a skill or in `My skills\.md`\./);
  assert.match(skill, /\n- Never put a client's name or details in a skill or in `My skills\.md`\. Examples use made-up names/);
  assert.match(skill, /\n- Never write a skill that loosens my rules\. A skill cannot let you send, post, share, publish, pay, upload, install or delete, open a file in `Clients` that I didn't name, or skip asking me first\. If I ask for that, say it belongs in my rules, which GemsForge keeps, and stop\./);
  // Changing shows the change first; retiring moves, never deletes; kit skills are not hers to change.
  assert.match(skill, /\n- \*\*Changing:\*\* show me the old wording and the new wording side by side, wait for my yes/);
  assert.match(skill, /\n- \*\*Retiring:\*\* with my yes, move the skill's folder to `To sort\/To delete` in my workspace.+Only I empty that folder\./);
  assert.match(skill, /\n- Never delete a skill\. A retired one goes to `To sort\/To delete`\./);
  assert.match(skill, /\n- \*\*Kit skills:\*\* you never change or retire one\./);
  // The one place list: her skills folder, her list, To delete for a retired skill and, with her yes, her brand file.
  assert.match(skill, /\n- Never write outside my skills folder, `My skills\.md`, `To sort\/To delete` for a retired skill and, with my yes, `Brand kit\/My brand\.md`\./);
  assert.doesNotMatch(skill, /Write nowhere else/);
  // The kind: asked only when the workspace has a Brand kit folder, in plain words; a business skill reads the brand first.
  assert.match(skill, /\n3\. \*\*Ask what kind it is:\*\* if my workspace has a `Brand kit` folder, ask me whether this job speaks for my business or is a general job\. Speaking for my business means anything a client or the public will read: emails, posts, website text, letters, flyers\. With no `Brand kit` folder, don't ask; it is a general job\./);
  assert.match(skill, /\n   - \*\*Speaks for my business:\*\* the skill's first step is "Read `Brand kit\/My brand\.md` and follow it", and the draft says so\./);
  // Her brand file: defined with her when missing, one question at a time, saved only with her yes.
  const brand = skill.split("\n## ").find((part) => part.startsWith("My brand file\n"));
  assert.match(brand, /the kit ships none, and the setup never makes or replaces it\./);
  assert.match(brand, /\n- \*\*When it's missing:\*\* if I have a `Brand kit` folder but no `My brand\.md`, offer to write it with me first\./);
  assert.match(brand, /\n- \*\*Field by field:\*\* ask a plain question for each field in the list under "My brand file" in `My filing system\.md`, one at a time\. Write a field I haven't decided as "Not decided yet"; never guess it\./);
  assert.match(skill, /\n- Never invent a missing brand piece in a skill or in my brand file: not a logo, colour, font, photo, tagline or any other field\. Ask me, as `My filing system\.md` says\./);
  assert.match(brand, /\n- \*\*My yes first:\*\* show me the draft and save it only after my yes\./);
  assert.match(brand, /no client's name or details/);
  // The example shows both kinds.
  assert.match(skill.split("\n## Example\n")[1], /\| \*\*Kind\*\* \| General .+\n[^]+"my-weekly-shop-report, General, Weekly shop sales report, 2026-12-18"[^]+"1\. Read `Brand kit\/My brand\.md` and follow it\."/);
  // None of the owner's own machinery: no test prompts, layers, Notion or sync.
  assert.doesNotMatch(skill, /evals|layer|Notion|sync|skill-creator/i);
  // The example is synthetic and uses the reserved start.
  assert.match(skill.split("\n## Example\n")[1], /`my-weekly-shop-report`/);
});

test("the rules, the guide, the map and the README agree on the client's own skills", () => {
  const rules = readFileSync(join(codex, "AGENTS.md"), "utf8");
  assert.match(rules, /\n- \*\*Making a skill of my own:\*\* `make-a-skill` \(the names of my own skills start with `my-`\)\n/);
  // Making room for that line moved "Keep my lists live" into "Keep it in my files", word for word.
  assert.ok(rules.split("\n## ").find((part) => part.startsWith("Keep it in my files\n")).includes("\n- **Keep my lists live:** when something changes, update my accounts list (`Personal/My accounts.csv`) or shop catalog (`Shop/Catalog.csv`), if I have one, right away and show me what changed.\n"));
  const guide = readFileSync(join(codex, setupGuide), "utf8");
  const section = guide.split("\n## ").find((part) => part.startsWith("Skills I made myself\n"));
  assert.ok(section, "the guide has a section for her own skills");
  assert.match(section, /each in a folder whose name starts with `my-`/);
  assert.match(section, /the setup, a second run and a newer kit never replace, move or remove a skill I made/);
  assert.match(section, /`My skills\.md` in the top of my workspace/);
  assert.match(section, /`To sort\/To delete`, which only I empty/);
  assert.match(section, /\n\*\*Example:\*\* /);
  // "Check my setup" lists hers apart from the kit's.
  assert.match(guide, /\n- \*\*My own skills:\*\* Codex lists, apart from the kit's, each folder in the skills folder whose name starts with `my-`/);
  assert.match(guide, /\n- \*\*My own skills:\*\* the setup copies only the kit's own skill folders\./);
  assert.match(readFileSync(join(codex, filingMap), "utf8"), /\n- \*\*Never move my skills list:\*\* `My skills\.md`, the list of skills I made, stays in the top of my workspace too\./);
  const readme = readFileSync(join(kit, "README.md"), "utf8");
  const own = readme.slice(readme.indexOf("## Skills of your own"), readme.indexOf("## Workspace type"));
  assert.match(own, /each in a folder whose name starts with `my-`\. No kit skill uses that start/);
  assert.match(own, /`My AI Workspace\\My skills\.md`/);
  assert.doesNotMatch(own, /\b(she|her)\b|owner decision|platform#/i);
  // The list's columns read the same in the guide and the README; both name the same never-in-a-skill items as the skill.
  assert.match(section, /names each skill I made, its kind \(Business or General\), what it does and the date/);
  assert.match(own, /names each skill you made, its kind \(Business or General\), what it does and the date/);
  assert.match(section, /\n- \*\*Never in a skill:\*\* a password, a PIN, a code, a Social Security number, an account or card number, or a client's name or details\./);
  assert.match(own, /never holds a password, a PIN, a code, a Social Security number, an account or card number, or a client's name or details/);
  // Her brand file: the rules read it before writing for a client or the public; the map, the guide and the README name it.
  assert.match(rules, /\n- \*\*Where files go:\*\* .+ and follow it\. Before you write for a client or the public, read `Brand kit\/My brand\.md` if I have one, and never invent a missing piece, such as a logo; ask me\.\n/);
  const map = readFileSync(join(codex, filingMap), "utf8");
  assert.match(map, /\n\| `Brand kit` \| .+ `My brand\.md` here is the file Codex reads before it writes for my business; see "My brand file" below\. \|\n/);
  // The brand fields are listed once, in the filing map, in the owner's order. The other files point there.
  const brandFields = ["Business name", "Tagline", "What I do", "Who I serve", "How I sound", "What I never say or promise", "Colours", "Fonts", "Logo", "Photos and images", "Contact details", "Social accounts", "Email signature", "Templates", "Which look for which audience", "How to style each kind of thing", "File names and places", "Brand decisions"];
  const brandMap = map.split("\n## ").find((part) => part.startsWith("My brand file\n"));
  assert.deepEqual([...brandMap.matchAll(/^\| \*\*([^*]+)\*\* \| (.+) \|$/gm)].map((m) => m[1]), brandFields);
  assert.equal(brandFields.length, 18);
  assert.match(brandMap, /the three rules here apply to all 18 fields, not only the logo/);
  assert.match(brandMap, /\n- \*\*Ask for what is missing:\*\* when a job needs a field my brand file doesn't have, or the file is missing, Codex stops and asks me for it\. It offers to save my answer in `My brand\.md` with my yes, then carries on\./);
  assert.match(brandMap, /\n- \*\*Not decided yet:\*\* a field I haven't decided is written as "Not decided yet"\. When a job needs it, Codex asks me; it never guesses\./);
  assert.match(brandMap, /\n- \*\*Never invent:\*\* Codex never makes up, guesses or substitutes any field\. That means no logo it drew or generated, and no guessed colour, font, photo, tagline, phone number, address or social handle\. With no logo file in `Brand kit`, it uses my business name in plain text and tells me the logo is missing\./);
  assert.match(brandMap, /\n- \*\*Brand decisions:\*\* when I decide something about my brand, Codex adds a dated line there, with my yes\./);
  assert.match(brandMap, /\n\*\*Example:\*\* .+Sample Business/);
  // No second copy of the list: the skill, the guide, the README and the rules don't name the later fields.
  const skillText = readFileSync(join(skillsDir, "make-a-skill", "SKILL.md"), "utf8");
  for (const [name, text] of [["skill", skillText], ["guide", guide], ["README", readme], ["rules", rules]]) assert.doesNotMatch(text, /Email signature|Which look for which audience|Social accounts/, `${name}: the field list lives in the filing map`);
  for (const [name, text] of [["skill", skillText], ["guide", guide]]) assert.ok(text.includes("`My filing system.md`"), `${name}: points to the list`);
  assert.match(section, /\n- \*\*My brand file:\*\* `Brand kit\/My brand\.md` says how my business looks and sounds\. Codex reads it before it writes anything a client or the public will read.+Codex asks me and never invents one; `My filing system\.md` lists the fields\./);
  assert.match(guide, /\n- \*\*Brand file:\*\* when my workspace has a Brand kit folder, Codex says whether `Brand kit\/My brand\.md` is there\. Using the field list in `My filing system\.md`, it names the fields the file has and the ones that are missing\. It reports field names only, never what is inside\./);
  assert.match(guide, /\n- \*\*My brand file:\*\* `Brand kit\/My brand\.md` is mine\. The kit ships none, and the setup never makes, replaces or removes it\./);
  assert.match(own, /the skill first reads `Brand kit\\My brand\.md`, your brand file\.\n- \*\*A missing brand piece:\*\* Codex asks you for it, or offers to write the brand file with you, one plain question at a time\. It never invents a logo, colour or any other piece\. The setup never makes or replaces the file\./);
  // The kit ships no brand content, and neither setup names the file.
  for (const f of ["Setup-MyAI.ps1", "Setup-MyAI.sh"]) assert.doesNotMatch(readFileSync(join(kit, f), "utf8"), /My brand\.md/, f);
  assert.ok(!readdirSync(codex, { recursive: true }).map(String).some((f) => /My brand\.md$/.test(f)), "no brand file in the kit");
  // The installer never makes her list: it appears with her first skill.
  for (const f of ["Setup-MyAI.ps1", "Setup-MyAI.sh"]) assert.doesNotMatch(readFileSync(join(kit, f), "utf8"), /My skills\.md/, f);
  assert.ok(!existsSync(join(codex, "My skills.md")) && !existsSync(join(codex, "workspace", "My skills.md")));
  // The walkthrough has a card for the ninth skill.
  assert.match(readFileSync(join(kit, "Start-Here.html"), "utf8"), /<span class="a">Skill: make-a-skill<\/span>/);
});

for (const [system, setup, skip] of [["Mac", runMacType, false], ["Windows", runType, !pwsh && "PowerShell not installed"]]) {
  test(`${system} setup installs make-a-skill and never touches a skill the client made, on a re-run or with a newer kit`, { skip }, () => {
    const home = mkdtempSync(join(tmpdir(), "gf-client-own-"));
    const installed = join(home, ".agents", "skills");
    // Her own skill, an extra file beside it and her list are there before the kit ever runs.
    const mine = { [join(installed, ownSkill)]: ownSkillText, [join(installed, ownPrefix + "weekly-shop-report", "notes.txt")]: "synthetic notes\n", [join(home, "My AI Workspace", "My skills.md")]: "# My skills\n\n| Skill | Kind | What it does | Date made | Notes |\n|---|---|---|---|---|\n| my-weekly-shop-report | General | Weekly shop sales report | 2026-12-18 | |\n", [join(home, "My AI Workspace", "Brand kit", "My brand.md")]: "# My brand\n\nSynthetic brand notes: Sample Business, plain and friendly.\n" };
    mkdirSync(join(installed, ownPrefix + "weekly-shop-report"), { recursive: true });
    mkdirSync(join(home, "My AI Workspace", "Brand kit"), { recursive: true });
    for (const [file, text] of Object.entries(mine)) writeFileSync(file, text);
    const untouched = (when) => {
      for (const [file, text] of Object.entries(mine)) assert.equal(readFileSync(file, "utf8"), text, `${when}: ${file}`);
      assert.deepEqual(readdirSync(join(installed, ownPrefix + "weekly-shop-report")).sort(), ["SKILL.md", "notes.txt"], `${when}: nothing added to her skill folder`);
      assert.deepEqual(readdirSync(join(home, "My AI Workspace", "Brand kit")), ["My brand.md"], `${when}: nothing added beside her brand file`);
    };
    const first = setup(home, "business");
    assert.equal(first.status, 0, first.stderr);
    assert.equal(readFileSync(join(installed, "make-a-skill", "SKILL.md"), "utf8"), readFileSync(join(skillsDir, "make-a-skill", "SKILL.md"), "utf8"));
    assert.deepEqual(readdirSync(installed).sort(), [...expected, ownPrefix + "weekly-shop-report"].sort(), "ten kit skills and hers");
    assert.doesNotMatch(first.stdout, new RegExp(ownPrefix + "weekly-shop-report|My skills\\.md|My brand\\.md"), "the setup never names her skill, her list or her brand file");
    untouched("first run");
    // A re-run.
    const before = snapshot(home);
    const second = setup(home);
    assert.equal(second.status, 0, second.stderr);
    assert.doesNotMatch(second.stdout, /Added:|Updated|Made folder/);
    assert.deepEqual(snapshot(home), before);
    untouched("re-run");
    // A newer kit: two installed kit skills and the rules are older copies.
    for (const name of ["make-a-skill", "tax-paperwork"]) writeFileSync(join(installed, name, "SKILL.md"), "an older kit skill\n");
    writeFileSync(join(home, ".codex", "AGENTS.md"), "older rules\n");
    const newer = setup(home);
    assert.equal(newer.status, 0, newer.stderr);
    for (const name of ["make-a-skill", "tax-paperwork"]) {
      assert.equal(readFileSync(join(installed, name, "SKILL.md"), "utf8"), readFileSync(join(skillsDir, name, "SKILL.md"), "utf8"), `${name}: replaced by the kit's copy`);
      assert.equal(readdirSync(join(installed, name)).filter((f) => f.startsWith("SKILL.md.backup-")).length, 1, `${name}: old copy kept`);
    }
    assert.deepEqual(readdirSync(installed).sort(), [...expected, ownPrefix + "weekly-shop-report"].sort());
    untouched("newer kit");
  });
}

// PLAT-243: the walkthrough opens after the install, so it starts at "You're installed" and leads through one
// ordered setup path. Every name it shows comes from the kit's own files; these tests fail when they drift apart.
const walkthrough = readFileSync(join(kit, "Start-Here.html"), "utf8");
const pageSections = [...walkthrough.matchAll(/<section data-k="([^"]+)" data-group="([^"]+)"(?: data-step="(\d+)")? data-title="([^"]+)"[^>]*>(.*?)<\/section>/gs)].map(([, key, group, step, title, html]) => ({ key, group, step, title, html }));
// What she reads: no pictures or icons, tags gone, typographic quotes made plain so lines compare with the kit's Markdown.
const visible = (html, gap = "") => html.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, gap).replace(/’/g, "'").replace(/[“”]/g, '"').replace(/&amp;/g, "&").replace(/&gt;/g, ">");
const fromMarkdown = (line) => line.replace(/^- /, "").replace(/\*\*|`/g, "");
const sectionOf = (key) => pageSections.find((s) => s.key === key);
const setupSteps = pageSections.filter((s) => s.group === "setup");
const stepTitles = ["Open the ChatGPT app and choose Codex", "Open your workspace folder itself", "Pick Ask for approval, then look", "Send your first message: Check my setup", "Know your workspace type", "Protect your clients’ files", "Start your brand file", "Connect an account", "Know where things are", "Try your first real task"];

test("the walkthrough opens on an installed-first screen that names the next action and says nothing about downloading", () => {
  const first = pageSections[0];
  assert.deepEqual([first.key, first.group], ["start", "start"], "the first screen is the installed one");
  const text = visible(first.html);
  assert.match(text, /You're installed\. Now set up your workspace\./);
  assert.match(first.html, /<b>Your next action<\/b><p id="nexttext">Step 1: open the <b>ChatGPT<\/b> app and choose <b>Codex<\/b>\.<\/p><button class="btn" type="button" id="go" data-jump="s1">Start step 1<\/button>/);
  assert.doesNotMatch(text, /download|double-click|installer|\.exe|\.pkg|Microsoft Store|unzip/i, "nothing about getting or running the installer");
  // The install steps are one link away, and come after everything else on the page.
  assert.match(first.html, /<b>Haven’t installed yet\?<\/b> <button type="button" class="steplink" data-jump="before">See the install steps<\/button>/);
  assert.deepEqual(pageSections.slice(-2).map((s) => [s.key, s.group]), [["before", "install"], ["install", "install"]]);
  assert.match(sectionOf("install").html, /GemsForge-My-AI-Kit-Setup/);
  // The page opens on the first section unless the address names another one, and keeps progress only in its own storage.
  assert.match(walkthrough, /\nshow\(byKey\[location\.hash\.slice\(1\)\]!==undefined\?byKey\[location\.hash\.slice\(1\)\]:0,false\);\n/);
  assert.doesNotMatch(walkthrough.slice(walkthrough.lastIndexOf("<script>")).replace(/var CLIPS=.*?\n/s, ""), /fetch\(|XMLHttpRequest|sendBeacon|WebSocket/, "nothing is sent anywhere");
});

test("the walkthrough's setup path has ten steps in order, each with its number and a done box", () => {
  assert.deepEqual(setupSteps.map((s) => s.title), stepTitles);
  assert.deepEqual(pageSections.slice(1, 11).map((s) => s.key), stepTitles.map((_, n) => "s" + (n + 1)), "the steps follow the first screen directly");
  setupSteps.forEach((s, n) => {
    assert.equal(s.step, String(n + 1));
    assert.ok(s.html.includes(`<span class="eyebrow">Setup step ${n + 1} of ${stepTitles.length}</span><h2>${s.title}</h2>`), `${s.key}: shows which step it is`);
    // A native checkbox carries the done state for the keyboard and for screen readers.
    assert.equal([...s.html.matchAll(/<label><input type="checkbox" data-done="(s\d+)">/g)].map((m) => m[1]).join(), s.key, `${s.key}: one done box`);
  });
  // The first screen lists the same ten, each a button that opens its step, with a written state beside it.
  const list = [...pageSections[0].html.matchAll(/<li class="gf-checklist__row"><span class="gf-checklist__num" aria-hidden="true">(\d+)<\/span><span class="gf-checklist__title"><button type="button" class="steplink" data-jump="(s\d+)">([^<]+)<\/button><\/span><span class="gf-status-pill gf-checklist__badge gf-st-neutral" data-state="(s\d+)">To do<\/span><\/li>/g)];
  assert.deepEqual(list.map((m) => [m[1], m[2], m[3], m[4]]), stepTitles.map((title, n) => [String(n + 1), "s" + (n + 1), title, "s" + (n + 1)]));
  // Every in-page link goes to a section that exists.
  for (const [, key] of walkthrough.matchAll(/data-jump="([^"]+)"/g)) assert.ok(sectionOf(key), `link to ${key}`);
  // The sections from before this story are all still there, after the setup path.
  assert.deepEqual(pageSections.slice(11).map((s) => s.key), ["brand", "habits", "asks", "codex", "project", "admin", "safe", "wrap", "before", "install"]);
  assert.equal([...sectionOf("asks").html.matchAll(/<span class="a">Skill: ([a-z-]+)<\/span>/g)].map((m) => m[1]).sort().join(), expected.join());
  // A picture shown twice is stored once: the copy points at the original by id.
  for (const [, id] of walkthrough.matchAll(/<img data-from="([^"]+)"/g)) assert.ok(walkthrough.includes(`<img id="${id}" src="data:image/`), id);
});

test("the setup steps say what the kit really shows: the folder warning, Ask for approval and Check my setup", () => {
  const guide = readFileSync(join(codex, setupGuide), "utf8");
  // Step 2: the workspace folder itself, with the reason.
  assert.match(sectionOf("s2").html, /<div class="stop">.+<b>Open My AI Workspace itself, not the folder it sits in\.<\/b><span>That folder holds other things too; usually it is your whole user folder\. If you open it, Codex is allowed to work in everything in it, not only in your workspace\.<\/span>/);
  // The workspace may have been moved (into a company drive, say): the step says where the setup made it, not where it must be.
  const folder = visible(sectionOf("s2").html);
  assert.match(folder, /Pick the folder My AI Workspace\. The setup made it in your own user folder, the one with your name on it\. If you or GemsForge moved it, pick it where it is now\./);
  assert.equal(folder.split("If you or GemsForge moved the folder, pick it where it is now.").length - 1, 2, "the can't-find card says so for Windows and for Mac");
  assert.match(folder, /The label above the message box should show My AI Workspace\./);
  assert.doesNotMatch(folder, /Codex works only in/);
  // The reused pictures show another setting; their captions say what hers should say.
  for (const key of ["s1", "s2"]) assert.match(sectionOf(key).html, /This example shows Full access; yours should say Ask for approval\.<\/figcaption>/, key);
  assert.match(guide, /\n- \*\*Open my workspace:\*\* choose the folder My AI Workspace itself as the project, not the folder above it\. Codex may work in everything in the folder I open\.\n/);
  assert.match(guide, /\n- \*\*Open folder:\*\* Codex says which folder is open as the project\. It should be My AI Workspace itself, not the folder above it\.\n/);
  // Step 3: she confirms it by eye, because Codex can't.
  const approval = visible(sectionOf("s3").html);
  assert.match(approval, /Choose the first one, Ask for approval\./);
  assert.match(approval, /Read the words under the message box\. They should say Ask for approval\./);
  assert.match(approval, /Only you can check this\. Codex can't see this setting, so it can't confirm it for you\./);
  assert.match(guide, /\n- \*\*Asking first:\*\* Codex reminds me to look under the message box for \*\*Ask for approval\*\*\. It can't check that for me\.\n/);
  // Step 4: the first message, a good answer whose lines are the guide's own check-up lines, and what to do when one is off.
  const check = sectionOf("s4");
  assert.match(visible(check.html), /type "Check my setup"\. Press Enter\./);
  const rows = [...check.html.match(/<div class="notepv" id="goodanswer">(.*?)<\/div>/s)[1].matchAll(/<b>([^<]+)<\/b><span>(.*?)<\/span>(?=<b>|$)/gs)].map((m) => [m[1], visible(m[2])]);
  assert.deepEqual(rows.map((r) => r[0]), ["Open folder", "Guard", "Boundary", "Rules", "Skills", "My own skills", "Workspace type", "Folders", "Lists and notes", "Asking first"]);
  const checkup = guide.split("\n## ").find((part) => part.startsWith("Check my setup\n"));
  // Every line of the example is a line of the guide's own check-up; the kit version is part of its Rules line.
  for (const [label] of rows) assert.ok(checkup.includes(`\n- **${label}:** `), `the guide's check-up has a "${label}" line`);
  const kitVersion = readFileSync(join(kit, "VERSION"), "utf8").trim();
  assert.equal(rows[3][1], `Found in both places, and both show the same kit version, ${kitVersion}.`, "the example shows this kit's version");
  assert.match(checkup, /\n- \*\*Rules:\*\* .+ both show the same kit version\.\n/);
  for (const label of ["Brand file", "Client setting"]) assert.ok(checkup.includes(`\n- **${label}:** `) && check.html.includes(`<b>${label}</b>`), label);
  assert.match(visible(check.html), /Run the setup again\. It only adds what is missing and never deletes anything\./);
  assert.match(check.html, /<button type="button" class="steplink" data-jump="s2">Go back to step 2<\/button>/);
  // Every version number she can read on the page is this kit's.
  const shown = [...visible(walkthrough.replace(/<script.*?<\/script>|<style.*?<\/style>/gs, ""), " ").matchAll(/\b\d+\.\d+\.\d+\b/g)].map((m) => m[0]);
  assert.ok(shown.length >= 2 && shown.every((v) => v === kitVersion), `versions on the page: ${shown}`);
});

test("the workspace type, clients and brand steps repeat the kit's own words", () => {
  // Step 5: the folders of each type, as the setup scripts make them; changing only ever adds.
  const types = sectionOf("s5").html;
  assert.ok(types.includes(`<b>Personal</b><span>${lists.personal.join(", ")}</span><b>Business</b><span>${lists.business.join(", ")}</span>`));
  assert.match(visible(types), /kept as one word in My workspace type\.txt, in the top of your workspace\./);
  assert.match(visible(types), /Folders are only ever added\. The setup adds the folders you are missing\. It never removes, moves or renames a folder/);
  assert.match(visible(types), /The Mac installer doesn't ask; it keeps your type, which is personal on a new Mac\./);
  // Step 6: the setting by its kit name, where it is, and the three protections word for word.
  const note = readFileSync(join(codex, "workspace", clientsNote), "utf8");
  const clients = visible(sectionOf("s6").html.replace(/<\/(li|p|h3)>/g, "\n"));
  assert.match(note, /I turn off \*\*Improve the model for everyone\*\*/);
  assert.ok(sectionOf("s6").html.includes("Turn off <b>Improve the model for everyone</b>"));
  assert.ok(sectionOf("s6").html.includes("Choose <b>Settings</b>, then <b>Data controls</b>."));
  assert.match(clients, /In your web browser, open ChatGPT and open your profile menu\./);
  const protections = note.split("\n## ").find((part) => part.startsWith("How Codex treats this folder\n")).split("\n").filter((line) => line.startsWith("- "));
  assert.equal(protections.length, 3);
  const shownProtections = [...sectionOf("s6").html.match(/<ul class="protect" id="protections">(.*?)<\/ul>/s)[1].matchAll(/<li>(.*?)<\/li>/gs)].map((m) => visible(m[1]));
  assert.deepEqual(shownProtections, protections.map(fromMarkdown));
  assert.ok(clients.includes("\nRules and a guard: these are written rules that Codex follows, and the guard on this computer also stops Codex opening a client's file that wasn't named, or copying one out of Clients. The guard can't see apps connected in ChatGPT, so the rules still count."));
  const opening = readFileSync(join(kit, "README.md"), "utf8").match(/\n- (\*\*What opening means:\*\* .+)\n/)[1];
  assert.ok(clients.includes(fromMarkdown(opening).replace("The setting stops", "The setting above stops")), "what opening a client's file sends");
  assert.match(clients, /Codex can't see or change this setting; it can only remind you\./);
  // Step 7: the brand file by its kit name, and the two filing-map rules word for word.
  const map = readFileSync(join(codex, filingMap), "utf8");
  const brandMap = map.split("\n## ").find((part) => part.startsWith("My brand file\n"));
  const brand = sectionOf("s7").html;
  const shownRules = [...brand.match(/<ul class="protect" id="brandrules">(.*?)<\/ul>/s)[1].matchAll(/<li>(.*?)<\/li>/gs)].map((m) => visible(m[1]));
  assert.deepEqual(shownRules, brandMap.split("\n").filter((line) => /^- \*\*(Ask for what is missing|Never invent):\*\*/.test(line)).map(fromMarkdown));
  assert.match(shownRules[1], /^Never invent: Codex never makes up, guesses or substitutes any field\. That means no logo it drew or generated/);
  const fields = [...brandMap.matchAll(/^\| \*\*([^*]+)\*\* \| (.+) \|$/gm)].length;
  assert.ok(visible(brand).includes(`Codex asks you about the fields listed in My filing system.md (${fields} of them)`));
  assert.match(visible(brand), /It is yours: the kit ships none, and the setup never makes or replaces it\./);
  assert.match(visible(brand), /Type "Help me write my brand file\. Use the field list in My filing system\.md and ask me one question at a time\."/);
  assert.doesNotMatch(walkthrough, /in your own words/);
  // Step 8: the sentence, and every sign-in is hers.
  const accounts = visible(sectionOf("s8").html);
  assert.match(accounts, /Type "Help me connect my Google Calendar to ChatGPT\."/);
  assert.match(accounts, /you do every click and every sign-in yourself/);
  assert.match(readFileSync(join(skillsDir, "connect-accounts", "SKILL.md"), "utf8"), /Never sign in, connect, disconnect or change a setting for me\. I do every click myself\./);
  // Steps 9 and 10: the sentences that start a skill of her own and the first task.
  assert.match(visible(sectionOf("s9").html), /say "I keep doing this\. Make it a skill\."/);
  assert.match(visible(sectionOf("s10").html), /Type "Read the project note in My first project and ask me the questions you need to fill it in\."/);
});

test("every folder and file the setup path names is one the kit makes, or one its own text says comes later", () => {
  const guide = readFileSync(join(codex, setupGuide), "utf8");
  const made = new Set([...lists.personal, ...lists.business, ...lists.shared]);
  // Not in the kit's folders: made by the setup, by Codex with her yes, or part of her computer. Each is checked against the kit's text.
  const later = { "My AI Workspace": /WORKSPACE_NAME="My AI Workspace"/.test(readFileSync(join(kit, "Setup-MyAI.sh"), "utf8")), [typeFile]: guide.includes("`" + typeFile + "`"), "My skills.md": guide.includes("`My skills.md`"), "Brand kit/My brand.md": guide.includes("`Brand kit/My brand.md`"), "My brand.md": guide.includes("`Brand kit/My brand.md`"), ".agents/skills": guide.includes("~/.agents/skills"), "Start Setup (Mac)": existsSync(join(kit, "Start Setup (Mac).command")), "Start Setup (Windows)": existsSync(join(kit, "Start Setup (Windows).cmd")), "My AI Kit": guide.includes("GemsForge\\My AI Kit") };
  const keys = new Set(["Cmd", "Space"]), examples = new Set(["Users", "Documents", "google.com"]);
  let seen = 0;
  for (const s of [pageSections[0], ...setupSteps]) {
    for (const [, raw] of s.html.matchAll(/<code>([^<]+)<\/code>/g)) {
      const name = raw.replace(/\\/g, "/");
      seen++;
      if (keys.has(name) || examples.has(name)) continue;
      const known = made.has(name) || later[name] === true || existsSync(join(codex, name)) || existsSync(join(codex, "workspace", name));
      assert.ok(known, `${s.key}: ${raw}`);
    }
    // File names shown in the picture of the workspace are real too.
    for (const [, name] of s.html.matchAll(/<span class="fi">.*?<\/span><span>([^<]+)<\/span>/gs)) assert.ok(made.has(name) || later[name] === true || existsSync(join(codex, name)), `${s.key}: picture shows ${name}`);
  }
  assert.ok(seen > 20, "found the names");
  for (const name of ["AGENTS.md", setupGuide, filingMap, typeFile]) assert.ok(sectionOf("s9").html.includes(`<span>${name}</span>`), `step 9 shows ${name}`);
});

test("no setup step asks for a password, a code or a client's details, and the page holds no personal data", () => {
  for (const s of [pageSections[0], ...setupSteps]) {
    const text = visible(s.html.replace(/<code>.*?<\/code>/g, " "), " ");
    for (const sentence of text.split(/(?<=[.?!])\s+/)) {
      if (!/password|\bPIN\b|\bcodes?\b|Social Security|bank number|card number|client's (name|details)/i.test(sentence)) continue;
      // Each mention is a "never" or a "no": a rule, not a request.
      assert.match(sentence, /\b(never|no|don't|doesn't|can't)\b/i, `${s.key}: ${sentence}`);
    }
    assert.doesNotMatch(s.html, /<input (?!type="checkbox" data-done=)/, `${s.key}: nothing to type into`);
  }
  const text = visible(walkthrough.replace(/<script.*?<\/script>|<style.*?<\/style>/gs, ""), " ");
  assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.[\w.]+/, "email address");
  assert.doesNotMatch(text, /\b\d{3}-\d{2}-\d{4}\b/, "SSN-like number");
  assert.doesNotMatch(text, /\(?\d{3}\)?[ .-]\d{3}-\d{4}/, "phone number");
  assert.doesNotMatch(text, /staging|QA-PP|pull request|decisions\/0|Rules used/i, "GemsForge-internal rule");
});

// PLAT-270: after the ten steps, the guide tracks three more parts: her brand, her skills and her safety checks.
test("the walkthrough tracks the brand, skills and safety parts after setup, in the kit's own words", () => {
  // The first screen lists the parts under the setup steps, each a button to its section with a count beside it.
  const rows = [...pageSections[0].html.matchAll(/<li class="gf-checklist__row"><span class="gf-checklist__num" aria-hidden="true"><svg[^>]*>(?:(?!<\/svg>).)*<\/svg><\/span><span class="gf-checklist__title"><button type="button" class="steplink" data-jump="([a-z]+)">([^<]+)<\/button><\/span><span class="gf-status-pill gf-checklist__badge gf-st-neutral" data-count="([a-z]+)">([^<]+)<\/span><\/li>/gs)];
  assert.deepEqual(rows.map((m) => m.slice(1)), [["brand", "Finish your brand", "brand", "0 of 7 done"], ["asks", "Try your skills", "skills", "0 of 10 tried"], ["safe", "Stay safe", "safe", "0 of 3 done"]]);
  assert.ok(pageSections[0].html.indexOf('id="after"') > pageSections[0].html.indexOf('id="setuplist"'), "after the ten setup steps");
  const boxesOf = (html, part) => [...html.matchAll(new RegExp(`<label><input type="checkbox" data-done="([a-z-]+)" data-part="${part}" data-title="([^"]+)"><span class="bx">.*?<\\/span>([^<]+)<span class="vh">: ([^<]+)<\\/span><\\/label>`, "gs"))].map((m) => ({ key: m[1], title: m[2], text: m[3], hidden: m[4] }));
  // Brand: the seven fields, each named as My filing system.md names it, and a box to skip the part without a Brand kit folder.
  const brand = sectionOf("brand");
  assert.deepEqual([brand.group, brand.title], ["more", "Finish your brand"]);
  const fields = [...readFileSync(join(codex, filingMap), "utf8").split("\n## ").find((part) => part.startsWith("My brand file\n")).matchAll(/^\| \*\*([^*]+)\*\* \|/gm)].map((m) => m[1]);
  const brandBoxes = boxesOf(brand.html, "brand");
  assert.deepEqual(brandBoxes.map((b) => b.title), ["Business name", "Logo", "Photos and images", "Colours", "Fonts", "Contact details", "Email signature"]);
  for (const b of brandBoxes) assert.ok(fields.includes(b.title) && b.hidden === b.title && brand.html.includes(`<b>${b.title}</b>`), b.title);
  assert.match(brand.html, /<label><input type="checkbox" data-done="brand-none" data-skip="brand">.*?I have no Brand kit folder<\/label>/s);
  assert.match(visible(brand.html), /In Codex, type "Add my \[field\] to my brand file\." Codex asks what it needs, shows you the draft and saves it only after your yes\./);
  assert.match(visible(brand.html), /Codex writes "Not decided yet" and asks again when a job needs it\./);
  // Skills: one box on each skill card, for every skill the kit ships.
  const skillBoxes = boxesOf(sectionOf("asks").html, "skills");
  assert.deepEqual(skillBoxes.map((b) => b.key.replace("skill-", "")).sort(), [...expected].sort());
  for (const b of skillBoxes) assert.ok(sectionOf("asks").html.includes(`${b.title}</h3>`) && b.text === "I tried this skill", b.key);
  // Safety: three checks, each something she does herself.
  const safe = sectionOf("safe");
  assert.deepEqual(boxesOf(safe.html, "safe").map((b) => [b.key, b.title]), [["safe-email", "Two-step login for your email"], ["safe-bank", "Two-step login for your bank"], ["safe-scam", "Your first scam check"]]);
  assert.match(visible(safe.html), /You do every click yourself, on the company's own page\. Never type a login code into a chat\./);
  // Every done mark has its own key, every part box is a native checkbox, and nothing in the parts asks for anything private.
  const keys = [...walkthrough.matchAll(/data-done="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(keys).size, keys.length, "each done mark has its own key");
  assert.equal(keys.length, 10 + 1 + 7 + expected.length + 3);
  for (const s of [brand, safe, sectionOf("asks")]) assert.doesNotMatch(s.html, /<input (?!type="checkbox" data-done=)/, `${s.key}: nothing to type into`);
  // The new text: the brand section and the three safety checks.
  for (const s of [brand, { key: "safechecks", html: safe.html.match(/<ol class="nums" id="safechecks">.*?<\/ol>/s)[0] }]) {
    for (const sentence of visible(s.html, " ").split(/(?<=[.?!])\s+/)) {
      if (/password|\bPIN\b|\bcodes?\b|Social Security|bank number|card number|client's (name|details)/i.test(sentence))
        assert.match(sentence, /\b(never|no|don't|doesn't|can't)\b/i, `${s.key}: ${sentence}`);
    }
  }
  // The script counts the parts, saves them with the setup marks, and points to the next unfinished part after step 10.
  const script = walkthrough.slice(walkthrough.lastIndexOf("<script>"));
  assert.ok(script.includes("var KEY='gf-ai-onboarding-v3'"), "the same storage, so older marks still load");
  assert.ok(script.includes("var PARTS=[{k:'brand',sec:'brand',t:'Finish your brand',did:'done'},{k:'skills',sec:'asks',t:'Try your skills',did:'tried',min:3},{k:'safe',sec:'safe',t:'Stay safe',did:'done'}],NEXT=['brand','safe','skills'];"));
  assert.ok(script.includes("'All '+steps.length+' setup steps are done. Next: '"));
  // PLAT-285: three tried skills count the skills part as done; brand and safety still need every box.
  assert.ok(script.includes("full:d>=(part(k).min||bs.length)"), "a part is done at its min, or with every box");
  assert.ok(script.includes("(np.min?' Try at least '+np.min+' you will use.':'')"));
  assert.match(visible(sectionOf("asks").html), /Tick I tried this skill on each one you try\. Three tried counts Try your skills as done\./);
  assert.ok(script.includes("if(c.checked&&skb)delete data.done[skb.getAttribute('data-done')];"), "ticking a field ends the skip");
});

// PLAT-248: the setup finds a moved workspace, so the walkthrough says that instead of "ask GemsForge first".
test("every setup step that says to run the setup again says a moved workspace is found", () => {
  const found = "If your workspace was moved, the setup finds it and updates it where it is now; if it finds more than one, or none, it asks first.";
  const again = setupSteps.filter((s) => /run the setup again|double-click the installer/i.test(visible(s.html).replace(found, "")));
  assert.deepEqual(again.map((s) => s.key), ["s1", "s4", "s5"]);
  for (const s of again) assert.ok(visible(s.html).includes(found), s.key);
  assert.doesNotMatch(visible(walkthrough), /ask GemsForge before you run the setup again|the setup would make a new one/);
  // The claim behind the sentence: neither setup builds the workspace path from the user folder alone any more.
  assert.doesNotMatch(readFileSync(join(kit, "Setup-MyAI.sh"), "utf8"), /^WORKSPACE="\$HOME_DIR\/\$WORKSPACE_NAME"/m);
  assert.doesNotMatch(readFileSync(join(kit, "Setup-MyAI.ps1"), "utf8"), /^\$Workspace = Join-Path \$HomeDir \$WorkspaceName/m);
  // The step menu's own buttons carry the setup step's number, not the section's place on the page.
  assert.ok(walkthrough.includes("(sec.dataset.step||'')+'<span class=\"lbl\">'"));
});

// PLAT-337: the kit is a public download, so a client without a GemsForge website must see at once that this chapter isn't for her.
test("the website chapter says first who it is for, can be skipped, and counts for nothing", () => {
  const admin = sectionOf("admin");
  const next = pageSections[pageSections.indexOf(admin) + 1];
  assert.equal(admin.title, "Website admin (GemsForge sites only)", "the Go to list marks it");
  const opening = visible(admin.html.slice(admin.html.indexOf("</h2>"), admin.html.indexOf("<video")));
  assert.match(opening, /^This chapter is only for clients whose website GemsForge built\./);
  const skip = admin.html.indexOf(`<button class="btn ghost" type="button" data-jump="${next.key}">Skip to ${next.title}</button>`);
  assert.ok(skip > 0 && skip < admin.html.indexOf("<details"), "the skip button comes before the tour and names the next chapter");
  assert.doesNotMatch(admin.html, /data-(done|part|skip|state|count)=/, "no progress mark depends on it");
  assert.doesNotMatch(visible(admin.html), /\btax/i, "it fits any business");
});

test("every finish text sends her to the same next steps, ending with Check my setup", () => {
  const texts = {
    "Windows installer": readFileSync(join(kit, "installer", "windows", "MyAIKit.iss"), "utf8").match(/^FinishedLabel=.+$/m)[0],
    "Mac installer": readFileSync(join(kit, "installer", "mac", "resources", "conclusion.html"), "utf8"),
    "Mac setup": readFileSync(join(kit, "Setup-MyAI.sh"), "utf8"),
    "Windows setup": readFileSync(join(kit, "Setup-MyAI.ps1"), "utf8"),
    "setup window": readFileSync(join(kit, "setup", "Setup-Window.ps1"), "utf8"),
    README: readFileSync(join(kit, "README.md"), "utf8"),
  };
  for (const [name, text] of Object.entries(texts)) {
    assert.match(text, /Check my setup/, `${name}: the first message`);
    assert.match(text, /Ask for approval/, `${name}: asking first`);
    assert.match(text, /itself/, `${name}: the workspace folder itself`);
  }
  assert.match(texts["Mac setup"], /All done! Your AI helper is set up\.\n\nNext: .+ Then send your first message: 'Check my setup'\."/);
  assert.match(texts.README, /opens on "You're installed" and leads through ten setup steps/);
  assert.ok(walkthrough.includes(`Client AI kit ${readFileSync(join(kit, "VERSION"), "utf8").trim()},`), "the page's footer carries the kit version");
});

// PLAT-248: the setup finds a workspace that was moved. It never moves one itself: it works out where the workspace
// is (named by hand, remembered, usual, found by looking) and updates it there, so no second, empty one appears in
// the user folder. The same cases run against the Mac script and the Windows script.
const locationFile = "My workspace location.txt";
const usual = (home) => join(home, "My AI Workspace");
// The Windows script starts the file with a byte order mark (the installer needs it); the place is the same line.
const savedPlace = (home) => readFileSync(join(home, ".codex", locationFile), "utf8").replace(/^\ufeff/, "").trim();
// Every file and folder under a place with its size and time, so "changed nothing" means nothing at all.
const state = (dir) => readdirSync(dir, { recursive: true }).map(String).sort().map((p) => { const s = statSync(join(dir, p)); return `${p} ${s.isDirectory() ? "dir" : s.size + " " + s.mtimeMs}`; });
const moveTo = (from, to) => { mkdirSync(join(to, ".."), { recursive: true }); renameSync(from, to); };
// A folder that only looks like a workspace: the name and one of the kit's own file names.
const lookAlike = (dir, marker = filingMap) => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, marker), "synthetic\n"); return dir; };
const runMacWith = (home, ...args) => spawnSync("bash", [join(kit, "Setup-MyAI.sh"), "--home", home, "--no-pause", ...args], { encoding: "utf8" });
const runWinWith = (home, ...args) => spawnSync(pwsh, ["-NoProfile", "-File", join(kit, "Setup-MyAI.ps1"), "-HomeDir", home, "-NoPause", ...args], { encoding: "utf8" });
// A place inside the user folder that is one folder deeper than the setup looks.
const tooDeep = ["Elsewhere", "One", "Two", "Three", "Four", "My AI Workspace"];
const newHome = () => { const outer = mkdtempSync(join(tmpdir(), "gf-client-moved-")); const home = join(outer, "home"); mkdirSync(home); return { outer, home }; };

for (const [system, setup, folderFlag, typeFlag, skip] of [["Mac", runMacWith, "--workspace-folder", "--type", false], ["Windows", runWinWith, "-WorkspaceFolder", "-WorkspaceType", !pwsh && "PowerShell not installed"]]) {
  test(`${system} setup on a new computer makes the workspace in the usual place and remembers it`, { skip }, () => {
    const { home } = newHome();
    const first = setup(home);
    assert.equal(first.status, 0, first.stderr);
    assert.deepEqual(readdirSync(home).sort(), [".agents", ".codex", "My AI Workspace"]);
    assert.ok(first.stdout.includes(`[ok] Your workspace is at: ${usual(home)}\n`));
    assert.match(first.stdout, /This is the one folder Codex works in\. Find it in (Finder|File Explorer) under your name\./);
    assert.doesNotMatch(first.stdout, /I found|isn't in the usual place|Workspace found|set up before/);
    assert.equal(savedPlace(home), usual(home));
    assert.ok(first.stdout.includes(`Remembered where your workspace is: ${join(home, ".codex", locationFile)}`));
    // A second run writes nothing, the location file included.
    const before = state(home);
    const second = setup(home);
    assert.equal(second.status, 0, second.stderr);
    assert.doesNotMatch(second.stdout, /Added:|Updated|Made folder|Remembered/);
    assert.deepEqual(state(home), before);
    // Her own Codex rules, from before the kit, don't make this a computer that was set up before.
    const own = newHome().home;
    mkdirSync(join(own, ".codex"));
    writeFileSync(join(own, ".codex", "AGENTS.md"), "my old rules\n");
    const result = setup(own);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(existsSync(join(usual(own), typeFile)));
  });

  test(`${system} setup updates a moved workspace at its remembered place and makes no second one`, { skip }, () => {
    const { home } = newHome();
    assert.equal(setup(home, typeFlag, "both").status, 0);
    // Moved somewhere the setup never looks, so only the remembered place can find it.
    const moved = join(home, "Elsewhere", "Sample Company", "Deep", "Deeper", "Deepest", "My AI Workspace");
    moveTo(usual(home), moved);
    writeFileSync(join(home, ".codex", locationFile), moved + "\n");
    writeFileSync(join(moved, setupGuide), "an older guide\n");
    writeFileSync(join(moved, "Taxes", "2026-01-15 synthetic form.txt"), "mine\n");
    const kept = snapshot(moved);
    const again = setup(home);
    assert.equal(again.status, 0, again.stderr);
    assert.ok(!existsSync(usual(home)), "no second workspace in the user folder");
    assert.deepEqual(readdirSync(home).sort(), [".agents", ".codex", "Elsewhere"]);
    assert.ok(again.stdout.includes(`[ok] Your workspace is at: ${moved}\n`));
    assert.match(again.stdout, /It isn't in the usual place, so I updated it where it is and made no new one\./);
    assert.match(again.stdout, /Workspace type: both\./, "the type of the moved workspace is kept");
    // Updated there: the kit's guide is current, its old copy is kept, and nothing of hers is gone.
    assert.equal(readFileSync(join(moved, setupGuide), "utf8"), readFileSync(join(codex, setupGuide), "utf8"));
    for (const path of kept) assert.ok(existsSync(join(moved, path)), `kept: ${path}`);
    assert.equal(readFileSync(join(moved, "Taxes", "2026-01-15 synthetic form.txt"), "utf8"), "mine\n");
    assert.ok(again.stdout.includes(`Open your workspace folder itself as the project, not the folder above it: ${moved}`));
    assert.ok(again.stdout.includes(`Your first project is ready in: ${join(moved, "Projects")}`));
    const before = state(home);
    const third = setup(home);
    assert.doesNotMatch(third.stdout, /Added:|Updated|Made folder|Remembered/);
    assert.deepEqual(state(home), before);
  });

  test(`${system} setup finds a moved workspace by looking when no place was remembered`, { skip }, () => {
    const places = [["OneDrive - Sample Company", "Sample Company"], ["Documents"], ["Desktop", "One", "Two", "Three"], ["Dropbox", "Work"], ["Sample Company", "Team site - Documents"], ["Elsewhere"]];
    if (system === "Mac") places.push(["Library", "CloudStorage", "OneDrive-SampleCompany", "Sample Company"], ["Library", "Mobile Documents", "com~apple~CloudDocs"]);
    for (const place of places) {
      for (const stale of [false, true]) {
        const { home } = newHome();
        assert.equal(setup(home, typeFlag, "business").status, 0);
        const moved = join(home, ...place, "My AI Workspace");
        moveTo(usual(home), moved);
        // An older kit left no location file; a newer one left a line that names the place it was moved from.
        if (stale) assert.equal(savedPlace(home), usual(home));
        else rmSync(join(home, ".codex", locationFile));
        const again = setup(home);
        assert.equal(again.status, 0, `${place.join("/")}: ${again.stdout}${again.stderr}`);
        assert.ok(again.stdout.includes(`I found your workspace here: ${moved}\n`), place.join("/"));
        assert.ok(again.stdout.includes(`[ok] Your workspace is at: ${moved}\n`));
        assert.ok(!existsSync(usual(home)), `${place.join("/")}: no second workspace`);
        assert.equal(savedPlace(home), moved, "the place is remembered for the next run");
        // The next run uses the remembered place and doesn't look again.
        const next = setup(home);
        assert.equal(next.status, 0, next.stderr);
        assert.doesNotMatch(next.stdout, /I found your workspace here|Remembered where/);
        assert.match(next.stdout, /Workspace type: business\./);
        assert.ok(!existsSync(usual(home)));
      }
    }
  });

  test(`${system} setup that can't ask changes nothing when it finds several workspaces or none`, { skip }, () => {
    // Several.
    const { home } = newHome();
    assert.equal(setup(home).status, 0);
    const first = join(home, "OneDrive - Sample Company", "Sample Company", "My AI Workspace");
    moveTo(usual(home), first);
    const second = lookAlike(join(home, "Documents", "Old", "My AI Workspace"));
    rmSync(join(home, ".codex", locationFile));
    // Looking matches names only: the kit's files in both can't be opened, and both are still found.
    const closed = [join(second, filingMap), ...[typeFile, filingMap, setupGuide].map((f) => join(first, f))];
    for (const file of closed) chmodSync(file, 0o000);
    const before = state(home);
    const several = setup(home);
    for (const file of closed) chmodSync(file, 0o644);
    assert.equal(several.status, 3, several.stdout + several.stderr);
    for (const found of [first, second]) assert.match(several.stdout, new RegExp(`\\d  Workspace found: ${found.replace(/[\\.+*?()[\]{}^$|]/g, "\\$&")}\\n`));
    assert.match(several.stdout, /Something went wrong: I found more than one workspace and I can't ask which one to use, so I changed nothing\./);
    assert.doesNotMatch(several.stdout, /All done!|Step 3 of 6/);
    assert.deepEqual(state(home), before, "nothing changed anywhere");
    assert.ok(!existsSync(usual(home)) && !existsSync(join(home, ".codex", locationFile)));
    // None: moved deeper than the setup looks.
    const lost = newHome().home;
    assert.equal(setup(lost).status, 0);
    moveTo(usual(lost), join(lost, ...tooDeep));
    const lostBefore = state(lost);
    const none = setup(lost);
    assert.equal(none.status, 3, none.stdout + none.stderr);
    assert.match(none.stdout, /This computer was set up before, but I couldn't find your workspace folder, 'My AI Workspace'\./);
    assert.match(none.stdout, /I looked in the usual place, your cloud-drive folders, Documents, Desktop and the other folders in your (home|user) folder, 4 folders down\./);
    assert.match(none.stdout, /Something went wrong: This computer was set up before, but I couldn't find your workspace folder and I can't ask what to do, so I changed nothing\./);
    assert.doesNotMatch(none.stdout, /All done!|Step 3 of 6/);
    assert.deepEqual(state(lost), lostBefore, "nothing changed anywhere");
    assert.ok(!existsSync(usual(lost)), "no new workspace under the user folder");
  });

  test(`${system} setup uses a folder named by hand before the remembered and the usual place`, { skip }, () => {
    const { outer, home } = newHome();
    assert.equal(setup(home).status, 0);
    // A second workspace in a cloud-drive folder; the usual one and its remembered place are still there.
    const named = lookAlike(join(home, "OneDrive - Sample Company", "Sample Company", "My AI Workspace"), typeFile);
    writeFileSync(join(named, typeFile), "business\n");
    const usualBefore = state(usual(home));
    const result = setup(home, folderFlag, named);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes(`[ok] Your workspace is at: ${named}\n`));
    assert.match(result.stdout, /Workspace type: business\./);
    assert.ok(existsSync(join(named, "Clients", "Read me first.md")) && existsSync(join(named, "AGENTS.md")));
    assert.deepEqual(state(usual(home)), usualBefore, "the usual workspace was left alone");
    assert.equal(savedPlace(home), named);
    // Naming the folder that holds the workspace uses the workspace inside it, not the folder itself.
    const holder = join(home, "OneDrive - Sample Company", "Sample Company");
    const inside = setup(home, folderFlag, holder);
    assert.equal(inside.status, 0, inside.stderr);
    assert.ok(inside.stdout.includes(`[ok] Your workspace is at: ${named}\n`));
    assert.deepEqual(readdirSync(holder), ["My AI Workspace"]);
    // Refused before anything changes: a folder that isn't there.
    const before = state(outer);
    const missing = setup(home, folderFlag, join(home, "Documents", "Not there"));
    assert.notEqual(missing.status, 0);
    assert.match(missing.stdout + missing.stderr, /Something went wrong: I couldn't find the folder you chose/);
    assert.deepEqual(state(outer), before);
    // The usual place may be named even when it isn't there yet: that is how a new workspace is asked for.
    const lost = newHome().home;
    assert.equal(setup(lost).status, 0);
    moveTo(usual(lost), join(lost, ...tooDeep));
    assert.equal(setup(lost).status, 3);
    const fresh = setup(lost, folderFlag, usual(lost));
    assert.equal(fresh.status, 0, fresh.stderr);
    assert.ok(existsSync(join(usual(lost), typeFile)));
    assert.equal(savedPlace(lost), usual(lost));
  });

  test(`${system} setup looks only inside the user folder, a few folders down, and never behind a link or in a hidden folder`, { skip }, () => {
    const { outer, home } = newHome();
    assert.equal(setup(home).status, 0);
    moveTo(usual(home), join(outer, "Outside", "My AI Workspace"));
    rmSync(join(home, ".codex", locationFile));
    // Look-alikes the setup must not use.
    lookAlike(join(home, "Documents", "One", "Two", "Three", "Four", "My AI Workspace")); // one folder too deep
    lookAlike(join(home, "Documents", ".hidden", "My AI Workspace")); // in a hidden folder
    lookAlike(join(home, "Library", "Old", "My AI Workspace")); // the Mac's own Library folder
    lookAlike(join(home, "AppData", "Local", "My AI Workspace")); // the Windows twin of it
    lookAlike(join(home, ".config", "My AI Workspace")); // a hidden folder in the user folder
    lookAlike(join(home, "Other place", "One", "Two", "Three", "Four", "My AI Workspace")); // another folder, one too deep
    lookAlike(join(home, "Desktop", "My AI Workspace"), "notes.txt"); // the name, but none of the kit's files
    lookAlike(join(home, "Desktop", "My AI Workspace", "Inner", "My AI Workspace")); // inside a folder with the name: not looked into
    symlinkSync(join(outer, "Outside"), join(home, "Documents", "Link out")); // a link out of the user folder
    symlinkSync(join(outer, "Outside"), join(home, "OneDrive - Linked")); // a cloud-drive name that is a link
    const before = state(outer);
    const none = setup(home);
    assert.equal(none.status, 3, none.stdout + none.stderr);
    assert.doesNotMatch(none.stdout, /Workspace found|I found your workspace/);
    assert.deepEqual(state(outer), before);
    // The deepest place that still counts: four folders down.
    const deepest = lookAlike(join(home, "Documents", "One", "Two", "Three", "My AI Workspace"));
    const found = setup(home);
    assert.equal(found.status, 0, found.stdout + found.stderr);
    assert.ok(found.stdout.includes(`I found your workspace here: ${deepest}\n`));
    assert.ok(!existsSync(usual(home)));
    assert.ok(!existsSync(join(outer, "Outside", "My AI Workspace", "AGENTS.md.backup")), "the one outside was not touched");
  });

  test(`${system} setup refuses a named folder that isn't a workspace, before anything changes`, { skip }, () => {
    const { outer, home } = newHome();
    assert.equal(setup(home).status, 0);
    // Folders with other things in them, inside and outside the user folder.
    const documents = join(home, "Documents");
    mkdirSync(join(documents, "Letters"), { recursive: true });
    writeFileSync(join(documents, "2026-01-15 synthetic letter.txt"), "mine\n");
    const away = join(outer, "Shared drive");
    mkdirSync(away);
    writeFileSync(join(away, "synthetic.txt"), "theirs\n");
    // Links that lead to the whole user folder, one of them with the workspace's own name.
    mkdirSync(join(outer, "links"));
    symlinkSync(home, join(outer, "links", "My AI Workspace"));
    symlinkSync(home, join(outer, "links", "Home link"));
    const before = state(outer);
    for (const bad of [documents, away, home, join(outer, "links", "My AI Workspace"), join(outer, "links", "Home link"), "/"]) {
      const result = setup(home, folderFlag, bad);
      assert.equal(result.status, 3, `${bad}: ${result.stdout}${result.stderr}`);
      assert.match(result.stdout + result.stderr, /Something went wrong: That folder isn't a workspace\. Choose the folder My AI Workspace itself\. You chose: /, bad);
      assert.doesNotMatch(result.stdout, /Step 1 of 6|All done!/, bad);
    }
    assert.deepEqual(state(outer), before, "nothing changed anywhere");
    // An empty folder is taken as a new workspace. Outside the user folder, the first promise names it.
    const empty = join(outer, "Company drive", "New place");
    mkdirSync(empty, { recursive: true });
    const made = setup(home, folderFlag, empty);
    assert.equal(made.status, 0, made.stdout + made.stderr);
    assert.ok(made.stdout.includes(`[ok] Your workspace is at: ${empty}\n`));
    assert.match(made.stdout, /\* I only add folders and files in your own (home|user) folder and in the workspace folder you chose: /);
    assert.ok(made.stdout.includes(`in the workspace folder you chose: ${empty}.\n`));
    assert.ok(existsSync(join(empty, typeFile)));
    assert.deepEqual(state(away), ["synthetic.txt 7 " + statSync(join(away, "synthetic.txt")).mtimeMs]);
    // The next run uses the remembered place, and its promise still names it.
    const next = setup(home);
    assert.equal(next.status, 0, next.stderr);
    assert.ok(next.stdout.includes(`in the workspace folder you chose: ${empty}.\n`));
    // A folder with the workspace's name is taken too. Inside the user folder the promise is the plain one.
    const inside = join(home, "Documents", "My AI Workspace");
    mkdirSync(inside);
    writeFileSync(join(inside, "notes.txt"), "mine\n");
    const named = setup(home, folderFlag, inside);
    assert.equal(named.status, 0, named.stdout + named.stderr);
    assert.match(named.stdout, /\* I only add folders and files in your own (home|user) folder\.\n/);
    assert.ok(existsSync(join(inside, typeFile)) && existsSync(join(inside, "notes.txt")));
    assert.match(setup(newHome().home).stdout, /\* I only add folders and files in your own (home|user) folder\.\n/);
  });

  test(`${system} setup ignores a remembered place that isn't a workspace`, { skip }, () => {
    const { home } = newHome();
    assert.equal(setup(home).status, 0);
    const music = join(home, "Music");
    mkdirSync(music);
    writeFileSync(join(music, "synthetic song.txt"), "mine\n");
    const musicBefore = state(music);
    for (const bad of [music, home, "/"]) {
      writeFileSync(join(home, ".codex", locationFile), bad + "\n");
      const result = setup(home);
      assert.equal(result.status, 0, `${bad}: ${result.stdout}${result.stderr}`);
      assert.ok(result.stdout.includes(`[ok] Your workspace is at: ${usual(home)}\n`), bad);
      assert.deepEqual(state(music), musicBefore, bad);
      assert.deepEqual(readdirSync(home).sort(), [".agents", ".codex", "Music", "My AI Workspace"], bad);
      assert.equal(savedPlace(home), usual(home), bad);
    }
  });

  test(`${system} setup asks when the usual place holds a second workspace beside one that was moved`, { skip }, () => {
    for (const duplicate of ["empty", "filled"]) {
      const { home } = newHome();
      assert.equal(setup(home).status, 0);
      const moved = join(home, "OneDrive - Sample Company", "Sample Company", "My AI Workspace");
      moveTo(usual(home), moved);
      rmSync(join(home, ".codex", locationFile));
      // What an older setup left behind after the move: a second workspace in the usual place.
      if (duplicate === "empty") mkdirSync(usual(home));
      else lookAlike(usual(home));
      const before = state(home);
      const asked = setup(home);
      assert.equal(asked.status, 3, `${duplicate}: ${asked.stdout}${asked.stderr}`);
      assert.ok(asked.stdout.includes(`1  Workspace found: ${usual(home)}\n`), duplicate);
      assert.ok(asked.stdout.includes(`2  Workspace found: ${moved}\n`), duplicate);
      assert.match(asked.stdout, /Something went wrong: I found more than one workspace and I can't ask which one to use, so I changed nothing\./);
      assert.deepEqual(state(home), before, "nothing changed anywhere");
      // Once one is chosen, it is remembered and the question isn't asked again.
      assert.equal(setup(home, folderFlag, moved).status, 0);
      assert.equal(savedPlace(home), moved);
      const next = setup(home);
      assert.equal(next.status, 0, next.stderr);
      assert.doesNotMatch(next.stdout, /Workspace found|more than one/);
      assert.ok(next.stdout.includes(`[ok] Your workspace is at: ${moved}\n`));
      assert.deepEqual(readdirSync(usual(home)), duplicate === "empty" ? [] : [filingMap], "the one in the usual place was left alone");
    }
    // An older kit left no remembered place and nothing was moved: the usual place is used without a question.
    const { home } = newHome();
    assert.equal(setup(home).status, 0);
    rmSync(join(home, ".codex", locationFile));
    const plain = setup(home);
    assert.equal(plain.status, 0, plain.stderr);
    assert.doesNotMatch(plain.stdout, /Workspace found|I found|stopped looking/);
    assert.equal(savedPlace(home), usual(home));
  });

  test(`${system} setup says when it stopped looking, and asks instead of trusting what it had found`, { skip }, () => {
    // The tests' own switch: the look may see 3 folders. People have no such option.
    const limited = (home) => { process.env.GEMSFORGE_LOOK_LIMIT = "3"; try { return setup(home); } finally { delete process.env.GEMSFORGE_LOOK_LIMIT; } };
    const start = () => {
      const { home } = newHome();
      assert.equal(setup(home).status, 0);
      rmSync(join(home, ".codex", locationFile));
      for (const name of ["A", "B", "C", "D", "E"]) mkdirSync(join(home, "Documents", name), { recursive: true });
      return home;
    };
    // One found in a cloud-drive folder, which is looked in first, then the limit in Documents.
    let home = start();
    const moved = join(home, "OneDrive - Sample Company", "My AI Workspace");
    moveTo(usual(home), moved);
    let before = state(home);
    let result = limited(home);
    assert.equal(result.status, 3, result.stdout + result.stderr);
    assert.match(result.stdout, /I found one workspace, but I stopped looking after 3 folders, so there may be another:/);
    assert.ok(result.stdout.includes(`1  Workspace found: ${moved}\n`));
    assert.match(result.stdout, /Something went wrong: I stopped looking after 3 folders, so I can't be sure I found the right workspace, and I can't ask, so I changed nothing\./);
    assert.deepEqual(state(home), before, "nothing changed anywhere");
    // With room to look everywhere, the same computer needs no question.
    result = setup(home);
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stdout, /stopped looking/);
    assert.equal(savedPlace(home), moved);
    // None found before the limit: it says it stopped, not that there is none.
    home = start();
    moveTo(usual(home), join(home, "Desktop", "Z", "My AI Workspace"));
    before = state(home);
    result = limited(home);
    assert.equal(result.status, 3, result.stdout + result.stderr);
    assert.match(result.stdout, /This computer was set up before, but I stopped looking for your workspace folder, 'My AI Workspace', after 3 folders without finding it\./);
    assert.match(result.stdout, /Something went wrong: This computer was set up before, but I stopped looking for your workspace folder after 3 folders without finding it, and I can't ask what to do, so I changed nothing\./);
    assert.doesNotMatch(result.stdout, /couldn't find your workspace folder|Workspace found/);
    assert.deepEqual(state(home), before, "nothing changed anywhere");
    // The usual place is there and nothing else turned up before the limit: it is used, and the setup says it stopped.
    home = start();
    result = limited(home);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /I stopped looking after 3 folders and found no other workspace, so I used the usual place\./);
    assert.ok(result.stdout.includes(`[ok] Your workspace is at: ${usual(home)}\n`));
  });
}

// The answers a person gives. The Mac script's dialogs are stood in for by two small programs on the PATH: an
// "osascript" that presses each dialog's default button (or picks FAKE_PICK in the folder chooser) and an "open" that does nothing.
const stubs = mkdtempSync(join(tmpdir(), "gf-client-stubs-"));
writeFileSync(join(stubs, "osascript"), '#!/bin/bash\nif [ "$1" = "-e" ]; then printf \'%s\\n\' "$FAKE_PICK"; else printf \'%s\\n\' "$4"; fi\n', { mode: 0o755 });
writeFileSync(join(stubs, "open"), "#!/bin/bash\nexit 0\n", { mode: 0o755 });
const askMac = (home, input, pick = "") => spawnSync("bash", [join(kit, "Setup-MyAI.sh"), "--home", home, "--type", "personal"], { encoding: "utf8", input, timeout: 60000, env: { ...process.env, PATH: stubs + ":" + process.env.PATH, FAKE_PICK: pick } });

test("Mac setup asks which workspace to use when it finds several, and before it makes a new one when it finds none", () => {
  const several = () => {
    const { home } = newHome();
    assert.equal(runMacWith(home).status, 0);
    const first = join(home, "Documents", "A", "My AI Workspace");
    moveTo(usual(home), first);
    const second = lookAlike(join(home, "Documents", "B", "My AI Workspace"));
    rmSync(join(home, ".codex", locationFile));
    return { home, first, second };
  };
  // The number picks one.
  let s = several();
  let result = askMac(s.home, "2\n");
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /I found more than one workspace:\n\s+1  Workspace found: .+\n\s+2  Workspace found: /);
  assert.ok(result.stdout.includes(`[ok] Your workspace is at: ${s.second}\n`));
  assert.equal(savedPlace(s.home), s.second);
  assert.ok(!existsSync(usual(s.home)) && !existsSync(join(s.first, "AGENTS.md.backup")));
  // Enter alone, or something that isn't one of the numbers, stops with nothing changed.
  for (const answer of ["\n", "7\n", "x\n"]) {
    s = several();
    const before = state(s.home);
    result = askMac(s.home, answer);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Setup stopped\. Nothing changed\./);
    assert.deepEqual(state(s.home), before, JSON.stringify(answer));
  }
  // None found: y makes a new one in the usual place, c picks the folder, Enter stops.
  const lost = () => { const { home } = newHome(); assert.equal(runMacWith(home).status, 0); const moved = join(home, ...tooDeep); moveTo(usual(home), moved); return { home, moved }; };
  let l = lost();
  let before = state(l.home);
  result = askMac(l.home, "\n");
  assert.match(result.stdout, /Type c to choose your workspace folder yourself, or y to make a new, empty workspace in |Setup stopped\. Nothing changed\./);
  assert.match(result.stdout, /Setup stopped\. Nothing changed\./);
  assert.deepEqual(state(l.home), before);
  result = askMac(l.home, "y\n");
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.ok(result.stdout.includes(`[ok] Your workspace is at: ${usual(l.home)}\n`));
  assert.ok(existsSync(join(usual(l.home), typeFile)));
  l = lost();
  result = askMac(l.home, "c\n", l.moved + "/");
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.ok(result.stdout.includes(`[ok] Your workspace is at: ${l.moved}\n`));
  assert.ok(!existsSync(usual(l.home)));
  assert.equal(savedPlace(l.home), l.moved);
  // c also answers the question about several: the folder chosen is used, and one that isn't a workspace is refused.
  s = several();
  result = askMac(s.home, "c\n", s.second);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /Type the number of the one to use, or c to choose a folder yourself, then press Enter|Your workspace is at/);
  assert.ok(result.stdout.includes(`[ok] Your workspace is at: ${s.second}\n`));
  s = several();
  const unchanged = state(s.home);
  result = askMac(s.home, "c\n", join(s.home, "Documents"));
  assert.equal(result.status, 3, result.stdout + result.stderr);
  assert.match(result.stdout + result.stderr, /That folder isn't a workspace\. Choose the folder My AI Workspace itself\./);
  assert.deepEqual(state(s.home), unchanged);
});

test("Windows setup asks which workspace to use when it finds several, and stops on Enter when it finds none", { skip: !pwsh && "PowerShell not installed" }, () => {
  // Every question gets the same answer, so the order of the questions doesn't matter to the test.
  const ask = (home, answer) => spawnSync(pwsh, ["-NoProfile", "-File", join(kit, "Setup-MyAI.ps1"), "-HomeDir", home, "-WorkspaceType", "personal"], { encoding: "utf8", input: (answer + "\n").repeat(30), timeout: 120000 });
  const { home } = newHome();
  assert.equal(runWinWith(home).status, 0);
  moveTo(usual(home), join(home, "Documents", "A", "My AI Workspace"));
  const second = lookAlike(join(home, "Documents", "B", "My AI Workspace"));
  rmSync(join(home, ".codex", locationFile));
  const picked = ask(home, "2");
  assert.match(picked.stdout, /I found more than one workspace:/);
  assert.ok(picked.stdout.includes(`[ok] Your workspace is at: ${second}`), picked.stdout + picked.stderr);
  assert.ok(!existsSync(usual(home)));
  assert.equal(savedPlace(home), second);
  const lost = newHome().home;
  assert.equal(runWinWith(lost).status, 0);
  moveTo(usual(lost), join(lost, ...tooDeep));
  const before = state(lost);
  const stopped = ask(lost, "");
  assert.match(stopped.stdout, /Type c to choose your workspace folder yourself, or y to make a new, empty workspace in |Setup stopped\. Nothing changed\./);
  assert.match(stopped.stdout, /Setup stopped\. Nothing changed\./);
  assert.deepEqual(state(lost), before);
  // c lets her name the folder herself, as on the Mac. Away from Windows there is no folder chooser, so the
  // setup asks for the path; a stand-in "codex" on the PATH keeps the questions before it the same everywhere.
  if (process.platform !== "win32") {
    writeFileSync(join(stubs, "codex"), "#!/bin/bash\nexit 0\n", { mode: 0o755 });
    const chosen = join(lost, ...tooDeep);
    const typed = spawnSync(pwsh, ["-NoProfile", "-File", join(kit, "Setup-MyAI.ps1"), "-HomeDir", lost, "-WorkspaceType", "personal"], { encoding: "utf8", input: ["", "", "c", chosen].join("\n") + "\n".repeat(30), timeout: 120000, env: { ...process.env, PATH: stubs + ":" + process.env.PATH } });
    assert.ok(typed.stdout.includes(`[ok] Your workspace is at: ${chosen}`), typed.stdout + typed.stderr);
    assert.ok(!existsSync(usual(lost)));
    assert.equal(savedPlace(lost), chosen);
  }
});

test("the setup window reads which workspaces were found when the setup stops to ask", { skip: !pwsh && "PowerShell not installed" }, () => {
  const { home } = newHome();
  assert.equal(runWinWith(home).status, 0);
  const first = join(home, "Documents", "A", "My AI Workspace");
  moveTo(usual(home), first);
  const second = lookAlike(join(home, "Documents", "B", "My AI Workspace"));
  rmSync(join(home, ".codex", locationFile));
  const out = join(home, "several.txt");
  writeFileSync(out, runWinWith(home).stdout);
  const several = readRun(out);
  assert.equal(several.Choice, "several");
  assert.deepEqual([...several.Found].sort(), [first, second].sort());
  assert.match(several.Error, /^I found more than one workspace/);
  rmSync(out);
  renameSync(second, join(home, "Old"));
  moveTo(first, join(home, ...tooDeep));
  writeFileSync(out, runWinWith(home).stdout);
  const none = readRun(out);
  assert.equal(none.Choice, "none");
  assert.deepEqual(none.Found, []);
  // A folder that isn't a workspace: the window asks again.
  writeFileSync(join(home, "Documents", "synthetic.txt"), "mine\n");
  writeFileSync(out, runWinWith(home, "-WorkspaceFolder", join(home, "Documents")).stdout);
  const refused = readRun(out);
  assert.equal(refused.Choice, "refused");
  assert.match(refused.Error, /^That folder isn't a workspace\. Choose the folder My AI Workspace itself\./);
  // One found before the look stopped: the window shows it and asks. The same for none found before it stopped.
  writeFileSync(out, "    1  Workspace found: /synthetic/My AI Workspace\n\nSomething went wrong: I stopped looking after 4,000 folders, so I can't be sure I found the right workspace, and I can't ask, so I changed nothing.\n");
  const unsure = readRun(out);
  assert.equal(unsure.Choice, "unsure");
  assert.deepEqual(unsure.Found, ["/synthetic/My AI Workspace"]);
  writeFileSync(out, "Something went wrong: This computer was set up before, but I stopped looking for your workspace folder after 4,000 folders without finding it, and I can't ask what to do, so I changed nothing.\n");
  assert.equal(readRun(out).Choice, "none");
  // An ordinary error is not a question.
  writeFileSync(out, runWinWith(join(home, "missing")).stdout);
  assert.equal(readRun(out).Choice, null);
});

test("both setups, the window and both installers agree on how a workspace is found", () => {
  const sh = readFileSync(join(kit, "Setup-MyAI.sh"), "utf8");
  const ps1 = readFileSync(join(kit, "Setup-MyAI.ps1"), "utf8");
  const window = readFileSync(join(kit, "setup", "Setup-Window.ps1"), "utf8");
  const output = readFileSync(join(kit, "setup", "SetupOutput.ps1"), "utf8");
  const iss = readFileSync(join(kit, "installer", "windows", "MyAIKit.iss"), "utf8");
  const postinstall = readFileSync(join(kit, "installer", "mac", "scripts", "postinstall"), "utf8");
  // The same file name, the same marker files and the same depth on both systems.
  for (const [name, text] of [["sh", sh], ["ps1", ps1], ["window", window], ["installer", iss]]) assert.ok(text.includes(locationFile), `${name}: ${locationFile}`);
  assert.match(sh, /LOCATION_FILE="\$HOME_DIR\/\.codex\/\$LOCATION_NAME"/);
  assert.match(ps1, /\$LocationFile = Join-Path \$CodexHome \$LocationName/);
  assert.match(sh, /is_workspace\(\) \{\n  \[ -f "\$1\/\$TYPE_FILE" \] \|\| \[ -f "\$1\/My filing system\.md" \] \|\| \[ -f "\$1\/How my AI helper is set up\.md" \]\n\}/);
  assert.match(ps1, /\$Markers = @\(\$TypeFile, 'My filing system\.md', 'How my AI helper is set up\.md'\)/);
  assert.match(sh, /^LOOK_DEPTH=4$/m);
  assert.match(ps1, /^\$LookDepth = 4$/m);
  // Looking is by name: the Mac script's one search names no file-reading tool, and the Windows one lists folders only.
  assert.ok(sh.includes(`find "$root" -mindepth 1 -maxdepth "$LOOK_DEPTH" \\( \\( -name '.*' -o -name '*.app' -o -name '*.photoslibrary' \\) -prune \\) -o \\( -type d -name "$WORKSPACE_NAME" -print -prune \\) -o \\( -type d ! -path "$deep" -print \\) 2>/dev/null | head -n "$((left + 1))" | LC_ALL=C sort`));
  // The same limit on how many folders the look sees, and the same switch for the tests.
  assert.match(sh, /^LOOK_LIMIT=4000$/m);
  assert.match(ps1, /^\$LookLimit = 4000$/m);
  for (const text of [sh, ps1]) assert.ok(text.includes("GEMSFORGE_LOOK_LIMIT"));
  assert.doesNotMatch(sh + ps1, /--look-limit|-LookLimit\b/);
  const finder = ps1.slice(ps1.indexOf("function Find-Workspaces"), ps1.indexOf("# Checks a folder named as the workspace"));
  assert.match(finder, /Get-ChildItem -LiteralPath \$here\.Path -Directory -Force/);
  assert.doesNotMatch(finder + ps1.slice(ps1.indexOf("function Test-Workspace"), ps1.indexOf("function Test-Link")), /Get-Content|ReadAll|OpenRead|Select-String/);
  // Neither setup has a command that moves, renames or removes anything.
  assert.doesNotMatch(sh, /^\s*(mv|rm|rmdir) /m);
  assert.doesNotMatch(ps1, /Move-Item|Remove-Item|Rename-Item|\[IO\.Directory\]::(Move|Delete)/);
  // Each way in can name the folder.
  assert.match(sh, /--workspace-folder\) FOLDER_CHOICE="\$2" ;;/);
  assert.match(ps1, /\[string\]\$WorkspaceFolder = '',/);
  assert.match(window, /<Button x:Name="PlaceButton" Style="\{StaticResource Ghost\}" Content="Choose my workspace folder"\/>/);
  assert.ok(window.includes(`$options += " -WorkspaceFolder '{0}'" -f [Management.Automation.Language.CodeGeneration]::EscapeSingleQuotedStringContent($state.Folder)`));
  assert.ok(window.includes(`-f [Management.Automation.Language.CodeGeneration]::EscapeSingleQuotedStringContent($SetupScript), $options`));
  assert.doesNotMatch(window, /\.Replace\("'", "''"\)/);
  for (const name of ["ChoicePanel", "FoundList", "UseFoundButton", "PickButton", "NewButton"]) assert.ok(window.includes(`x:Name="${name}"`), name);
  assert.match(iss, /\{param:WORKSPACE\|\}/);
  assert.match(iss, /' -WorkspaceFolder "' \+ Folder \+ '"'/);
  // The top of a drive ends in a backslash, which would swallow the closing quote: it is doubled first.
  assert.ok(iss.includes("if Copy(Folder, Length(Folder), 1) = '\\' then Folder := Folder + '\\';"));
  // The installer's shortcut, its "Open my workspace folder" box and its type page follow the real place.
  assert.equal(iss.split('Filename: "{code:WorkspaceDir}"').length - 1, 2);
  assert.doesNotMatch(iss, /Filename: "\{%USERPROFILE\}\\My AI Workspace"/);
  assert.match(iss, /LoadStringsFromFile\(WorkspaceDir\(''\) \+ '\\My workspace type\.txt', Lines\)/);
  assert.match(iss, /CreateShellLink\(ExpandConstant\('\{userprograms\}\\GemsForge\\My AI Workspace\.lnk'\), '', WorkspaceDir\(''\)/);
  // The words the window and the installer recognise are the words the script prints.
  for (const words of ["I found more than one workspace", "This computer was set up before", "I stopped looking after", "That folder isn't a workspace"]) {
    for (const [name, text] of [["sh", sh], ["ps1", ps1], ["installer", iss.replaceAll("''", "'")], ["window's reader", output]]) assert.ok(text.includes(words), `${name}: ${words}`);
  }
  for (const choice of ["several", "unsure", "none", "refused"]) assert.ok(output.includes(`$result.Choice = '${choice}'`), choice);
  for (const choice of ["refused", "several", "unsure"]) assert.ok(window.includes(`$Result.Choice -eq '${choice}'`), choice);
  // The wizard asks again, a few times at most, while the folder picked isn't a workspace.
  assert.match(iss, /while \(not Ok\) and \(not WizardSilent\) and NeedsFolder\(Reason\) and \(Tries < 5\) do begin/);
  // A Mac install that can't ask ends with code 3; a click-through install then opens the setup that asks.
  assert.match(sh, /\[ "\$NO_PAUSE" -eq 0 \] \|\| fail "\$WHY" 3\n/);
  assert.equal(sh.split('fail "$refused You chose: $full" 3').length - 1, 3);
  assert.match(ps1, /function Stop-WithoutAsking\(\[string\]\$Why\) \{[^]+?exit 3\n\}/);
  // The first promise is true wherever the workspace is: the places that can't know say "or the folder you choose", the scripts name it.
  const promise = /I only add folders and files in your own (home|user) folder, or in the workspace folder you choose yourself\./;
  assert.match(window, promise);
  assert.match(readFileSync(join(kit, "installer", "windows", "info-before.txt"), "utf8"), promise);
  assert.match(readFileSync(join(kit, "installer", "mac", "resources", "welcome.html"), "utf8"), promise);
  assert.match(iss, /It only adds folders and files in your own user folder, or in the workspace folder you choose yourself\./);
  assert.match(readFileSync(join(kit, "README.md"), "utf8"), /It only adds folders and files in your own user folder, or in the workspace folder you choose yourself\./);
  assert.ok(sh.includes('echo "    * $PROMISE"') && ps1.includes('Write-Host "    * $Promise"'));
  assert.match(postinstall, /if \[ "\$STATUS" -eq 3 \] && \[ -z "\$\{COMMAND_LINE_INSTALL:-\}" \]; then\n[^]+open "\$KIT\/Start Setup \(Mac\)\.command" \|\| true\n  exit 0\nfi/);
  // What she reads says the same.
  const guide = readFileSync(join(codex, setupGuide), "utf8");
  assert.ok(guide.includes("| `%USERPROFILE%\\.codex\\" + locationFile + "` | `~/.codex/" + locationFile + "` |"));
  assert.match(guide, /\n- \*\*Workspace place:\*\* Codex reads `My workspace location\.txt`, beside my rules, and says whether the folder open as the project is the one named there\./);
  assert.match(guide, /\n- \*\*If my workspace was moved:\*\* .+ Its real place is the line in `My workspace location\.txt`, beside my rules\. When I ask where my workspace is, Codex reads that file and tells me that place\.\n/);
  assert.match(guide, /\n- \*\*One, several or none:\*\* if it finds one, it updates it there and says where\. If it finds more than one, it asks which\. If it finds none, it asks before it makes a new one\./);
  assert.match(guide, /the setup never moves, copies, renames or deletes a workspace/);
  const readme = readFileSync(join(kit, "README.md"), "utf8");
  const moved = readme.slice(readme.indexOf("## If your workspace was moved"), readme.indexOf("## Skills of your own"));
  for (const words of ["`Setup-MyAI.ps1 -WorkspaceFolder", "`Setup-MyAI.sh --workspace-folder", "`/WORKSPACE=", "`.codex\\" + locationFile + "`", "at most 4 folders down", "never opens a file", "4,000 folders", "Setup script result: failed", "That folder isn't a workspace. Choose the folder My AI Workspace itself."]) assert.ok(moved.includes(words), words);
  assert.doesNotMatch(moved, /ends without success/);
  assert.match(guide, /at most 4,000 folders/);
  assert.doesNotMatch(moved, /\b(she|her)\b|owner decision|platform#/i);
});

// The setup window builds one line of PowerShell that starts the setup. A folder name with an apostrophe, straight
// or curly, must stay one piece of text in it. The two lines are taken from the window's own code and run as they are.
test("the setup window's command survives apostrophes in the workspace folder and the kit's own path", { skip: !pwsh && "PowerShell not installed" }, () => {
  const window = readFileSync(join(kit, "setup", "Setup-Window.ps1"), "utf8");
  const lines = [window.match(/^ {2}if \(\$state\.Folder\) \{ \$options \+= .+$/m)[0], window.match(/^ {2}\$command = .+$/m)[0]];
  const dir = mkdtempSync(join(tmpdir(), "gf-client-quote-"));
  const script = join(dir, "parse.ps1");
  writeFileSync(script, [
    "$state = @{ Folder = $env:TEST_FOLDER }",
    "$SetupScript = $env:TEST_SCRIPT",
    "$options = ' -NoPause'",
    ...lines,
    "$errors = $null; $tokens = $null",
    "$ast = [Management.Automation.Language.Parser]::ParseInput($command, [ref]$tokens, [ref]$errors)",
    "$texts = @($ast.FindAll({ param($node) $node -is [Management.Automation.Language.StringConstantExpressionAst] }, $true) | ForEach-Object { $_.Value })",
    "@{ errors = @($errors).Count; texts = $texts } | ConvertTo-Json -Compress",
  ].join("\n"));
  const folders = ["/synthetic/Sam's files/My AI Workspace", "/synthetic/Sam\u2019s files/My AI Workspace", "/synthetic/\u2018Team\u2019 \u201Adrive\u201B/My AI Workspace", "/synthetic/it''s; Write-Host injected/My AI Workspace"];
  for (const folder of folders) {
    const kitPath = "/synthetic/Kit\u2019s 'copy'/Setup-MyAI.ps1";
    const run = spawnSync(pwsh, ["-NoProfile", "-File", script], { encoding: "utf8", env: { ...process.env, TEST_FOLDER: folder, TEST_SCRIPT: kitPath } });
    assert.equal(run.status, 0, run.stdout + run.stderr);
    const parsed = JSON.parse(run.stdout.trim().split("\n").pop());
    assert.equal(parsed.errors, 0, folder);
    assert.ok(parsed.texts.includes(folder), `${folder}: ${run.stdout}`);
    assert.ok(parsed.texts.includes(kitPath), `${kitPath}: ${run.stdout}`);
    assert.ok(!parsed.texts.includes("injected"), folder);
  }
});

// PLAT-293, PLAT-305: the ten setup rows sit in the shared checklist, a native details that folds once all ten are done.
test("the setup list folds to one line once all ten steps are done", () => {
  const first = pageSections[0].html;
  const fold = first.match(/<details class="gf-checklist" id="setuplist" data-all="no" open><summary class="gf-checklist__summary"><span class="gf-checklist__count"><svg class="gf-dash-icon".*?<\/svg><span id="foldtext">10 of 10 setup steps done<\/span><\/span><span class="gf-checklist__show" id="foldshow">Hide the steps<\/span><\/summary>\s*<ol class="gf-checklist__list" aria-label="Your 10 setup steps">(.*?)<\/ol><\/details>/s);
  assert.ok(fold, "the checklist sits in the fold, open by default");
  const rows = [...fold[1].matchAll(/<li class="gf-checklist__row"><span class="gf-checklist__num" aria-hidden="true">(\d+)<\/span>/g)];
  assert.deepEqual(rows.map((m) => m[1]), ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
  assert.match(walkthrough, /all=d===steps\.length\?'yes':'no';if\(fd\.getAttribute\('data-all'\)!==all\)\{fd\.setAttribute\('data-all',all\);fd\.classList\.toggle\('gf-checklist--all-done',all==='yes'\);fd\.open=all==='no'\}/, "folds when all are done, unfolds when one is unticked");
  assert.match(first, /<div class="gf-checklist" id="after"><ol class="gf-checklist__list"/, "the After setup list is not a details, so it never folds");
});

test("both lists use the shared checklist styles, copied into the page", () => {
  const block = walkthrough.match(/\/\* shared checklist: start \(copied from @gemsforge\/tokens \d+\.\d+\.\d+ by scripts\/sync-kit-checklist\.mjs; don't edit here\) \*\/\n(.*?)\/\* shared checklist: end \*\//s);
  assert.ok(block, "the copied block names its source and version");
  assert.match(block[1], /\.gf-checklist__row\{display:grid;grid-template-columns:auto minmax\(0,1fr\) auto/, "badge beside its title");
  const used = new Set([...walkthrough.matchAll(/class="([^"]*\bgf-[^"]*)"/g)].flatMap((m) => m[1].split(" ")).filter((c) => c.startsWith("gf-")));
  for (const c of used) assert.ok(block[1].includes(`.${c}`), `.${c} is styled`);
  assert.doesNotMatch(walkthrough, /\.checklist\b|setupfold|class="nums checklist"|details\.fold/, "the hand-built list is gone");
  assert.doesNotMatch(walkthrough, /@import|url\(['"]?https?:|<link\b|<script src=/, "nothing is fetched: the page works offline");
});
