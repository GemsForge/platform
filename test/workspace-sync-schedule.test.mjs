import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, realpathSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { BRANCH, LABEL, LAUNCHD_LOG, PLIST, RUN_LOG, plistText, runCommand, schedule, scheduledRun, summarize, unschedule } from "../scripts/workspace-sync-schedule.mjs";
import { MACHINE_FILE } from "../scripts/workspace-sync.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const script = join(root, "scripts/workspace-sync.mjs");
const NODE = "/opt/homebrew/bin/node";
const clock = () => new Date("2026-12-21T09:00:00.000Z");

/** A home folder with a saved profile and a platform clone path (synthetic). */
function home({ platform = root, machine } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "gf-schedule-home-"));
  mkdirSync(join(dir, ".gemsforge"), { recursive: true });
  writeFileSync(join(dir, MACHINE_FILE), JSON.stringify(machine ?? { profile: "personal", platform }));
  return dir;
}

/** A fake `run`: answers by command name ("git status", "launchctl bootstrap", "node"…) and records every call. */
function fake(answers = {}) {
  const calls = [];
  const run = (cmd, args) => {
    const key = cmd === "git" ? `git ${args[2]}` : cmd === "launchctl" ? `launchctl ${args[0]}` : "node";
    calls.push({ cmd, args, key });
    const answer = answers[key];
    const out = typeof answer === "function" ? answer(args, calls) : answer;
    return { status: 0, stdout: "", stderr: "", ...out };
  };
  return { run, calls, keys: () => calls.map((c) => c.key) };
}

/** git answers for a clean clone on staging at `head`. */
const cleanClone = (head = "abc1234", after = head) => ({
  "git rev-parse": (_, calls) => ({ stdout: `${calls.some((c) => c.key === "git pull") ? after : head}\n` }),
  "git symbolic-ref": { stdout: `${BRANCH}\n` },
  "git status": { stdout: "" },
  "git pull": { stdout: "Already up to date.\n" },
});

const readLog = (dir) => readFileSync(join(dir, RUN_LOG), "utf8");

test("the plist runs the saved clone's script every hour and at load, in the house style", () => {
  const dir = "/Users/example";
  const text = plistText({ home: dir, node: NODE, platform: "/Users/example/.gemsforge/platform", interval: 3600 });
  assert.match(text, new RegExp(`<key>Label</key><string>${LABEL}</string>`));
  assert.match(text, /<array>\n {4}<string>\/opt\/homebrew\/bin\/node<\/string>\n {4}<string>\/Users\/example\/\.gemsforge\/platform\/scripts\/workspace-sync\.mjs<\/string>\n {4}<string>--scheduled-run<\/string>\n/);
  assert.match(text, /<key>StartInterval<\/key><integer>3600<\/integer>/);
  assert.match(text, /<key>RunAtLoad<\/key><true\/>/);
  assert.match(text, /<key>WorkingDirectory<\/key><string>\/Users\/example\/\.gemsforge\/platform<\/string>/);
  assert.match(text, /<key>PATH<\/key><string>\/opt\/homebrew\/bin:\/usr\/local\/bin:\/usr\/bin:\/bin:\/usr\/sbin:\/sbin<\/string>/);
  assert.match(text, /<key>StandardOutPath<\/key><string>\/Users\/example\/Library\/Logs\/gemsforge-workspace-sync\.log<\/string>/);
  assert.match(text, /<key>StandardErrorPath<\/key><string>\/Users\/example\/Library\/Logs\/gemsforge-workspace-sync\.log<\/string>/);
  assert.match(text, /<string>--home<\/string>\n {4}<string>\/Users\/example<\/string>/, "another home is passed on");
  assert.doesNotMatch(plistText({ home: homedir(), node: NODE, platform: "/p", interval: 3600 }), /--home/, "the real home needs no --home");
  assert.match(plistText({ home: "/h", node: NODE, platform: "/a & <b>", interval: 3600 }), /<string>\/a &amp; &lt;b&gt;<\/string>/);
});

test("the plist is valid for launchd", { skip: process.platform !== "darwin" && "plutil is macOS only" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "gf-plist-"));
  const path = join(dir, "job.plist");
  writeFileSync(path, plistText({ home: dir, node: NODE, platform: root, interval: 3600 }));
  const lint = spawnSync("plutil", ["-lint", path], { encoding: "utf8" });
  assert.equal(lint.status, 0, lint.stdout + lint.stderr);
});

test("--schedule hourly writes the plist and bootstraps it in the user's gui domain", () => {
  const platform = mkdtempSync(join(tmpdir(), "gf-clone-"));
  mkdirSync(join(platform, "scripts"));
  writeFileSync(join(platform, "scripts/workspace-sync.mjs"), "");
  const dir = home({ platform });
  const { run, calls, keys } = fake({ "launchctl bootout": { status: 3, stderr: "Boot-out failed: 3: No such process" } });
  const done = schedule({ every: "hourly", home: dir, root, uid: 501, os: "darwin", run, node: NODE });
  const path = join(dir, PLIST);
  assert.equal(done.path, path);
  assert.equal(done.platform, platform, "the clone saved in machine.json, not the folder sync ran from");
  assert.deepEqual(keys(), ["launchctl bootout", "launchctl bootstrap"]);
  assert.deepEqual(calls[0].args, ["bootout", `gui/501/${LABEL}`]);
  assert.deepEqual(calls[1].args, ["bootstrap", "gui/501", path]);
  const text = readFileSync(path, "utf8");
  assert.equal(text, plistText({ home: dir, node: NODE, platform, interval: 3600 }));
  assert.ok(existsSync(join(dir, ".gemsforge/logs")) && existsSync(join(dir, "Library/Logs")), "log folders exist");
  assert.equal(done.replaced, false);
});

test("--schedule replaces a loaded job, retrying bootstrap while launchd lets go of it", () => {
  const dir = home();
  let tries = 0;
  const { run, keys } = fake({ "launchctl bootstrap": () => (++tries < 3 ? { status: 5, stderr: "Bootstrap failed: 5: Input/output error" } : {}) });
  const done = schedule({ every: "hourly", home: dir, root, uid: 501, os: "darwin", run, node: NODE, wait: () => {} });
  assert.equal(done.replaced, true);
  assert.deepEqual(keys(), ["launchctl bootout", "launchctl bootstrap", "launchctl bootstrap", "launchctl bootstrap"]);
  const stuck = fake({ "launchctl bootstrap": { status: 5, stderr: "Bootstrap failed: 5: Input/output error" } });
  assert.throws(() => schedule({ every: "hourly", home: dir, root, uid: 501, os: "darwin", run: stuck.run, node: NODE, wait: () => {} }), /bootstrap gui\/501 failed: Bootstrap failed: 5.*plist was removed/);
  assert.ok(!existsSync(join(dir, PLIST)), "a plist that didn't load isn't left to load at the next login");
});

test("--schedule changes nothing off macOS, for another interval, or before a profile is saved", () => {
  const cases = [
    [{ os: "linux" }, home(), /macOS only/],
    [{ every: "daily" }, home(), /takes hourly, not "daily"/],
    [{}, home({ machine: {} }), /No saved profile/],
    [{}, home({ platform: join(tmpdir(), "gf-no-such-clone") }), /No scripts\/workspace-sync\.mjs in/],
  ];
  for (const [opts, dir, message] of cases) {
    const { run, calls } = fake();
    assert.throws(() => schedule({ every: "hourly", home: dir, root, uid: 501, os: "darwin", run, node: NODE, ...opts }), message);
    assert.equal(calls.length, 0, String(message));
    assert.ok(!existsSync(join(dir, PLIST)), String(message));
  }
});

test("--unschedule boots the job out and removes the plist", () => {
  const dir = home();
  schedule({ every: "hourly", home: dir, root, uid: 501, os: "darwin", run: fake().run, node: NODE });
  const { run, calls } = fake();
  const done = unschedule({ home: dir, uid: 501, os: "darwin", run });
  assert.deepEqual(calls.map((c) => c.args), [["bootout", `gui/501/${LABEL}`]]);
  assert.deepEqual(done, { path: join(dir, PLIST), wasLoaded: true, removed: true });
  assert.ok(!existsSync(join(dir, PLIST)));
  const again = unschedule({ home: dir, uid: 501, os: "darwin", run: fake({ "launchctl bootout": { status: 3 } }).run });
  assert.deepEqual(again, { path: join(dir, PLIST), wasLoaded: false, removed: false });
  assert.throws(() => unschedule({ home: dir, uid: 501, os: "linux", run }), /macOS only/);
});

test("a scheduled run pulls staging, runs the pulled sync with --write, and logs what changed", () => {
  const dir = home({ platform: "/clone" });
  const synced = { rows: [{ name: "keychain-tokens", copies: { ".claude/skills": "outdated", ".agents/skills": "outdated" } }, { name: "refine-story", copies: { ".claude/skills": "current" } }], settings: [{ item: "guard script", status: "outdated" }, { item: "guard hook", status: "current" }] };
  const { run, calls, keys } = fake({ ...cleanClone("5912b45", "b421bd3"), node: { stdout: JSON.stringify(synced) } });
  const { ok, line } = scheduledRun({ home: dir, root: "/clone", run, now: clock, node: NODE });
  assert.ok(ok);
  assert.deepEqual(keys(), ["git rev-parse", "git symbolic-ref", "git status", "git pull", "git rev-parse", "node"]);
  assert.deepEqual(calls.find((c) => c.key === "git pull").args, ["-C", "/clone", "pull", "--quiet", "--ff-only", "--no-rebase", "origin", "staging"]);
  const node = calls.find((c) => c.key === "node");
  assert.equal(node.cmd, NODE);
  assert.deepEqual(node.args, ["/clone/scripts/workspace-sync.mjs", "--write", "--json", "--home", dir]);
  assert.equal(line, "2026-12-21T09:00:00.000Z 5912b45..b421bd3 updated keychain-tokens, guard script (Codex asks once to approve the changed guard hook)");
  assert.equal(readLog(dir), `${line}\n`);
});

test("a scheduled run with nothing new logs current", () => {
  const dir = home({ platform: "/clone" });
  const { run } = fake({ ...cleanClone("b421bd3"), node: { stdout: JSON.stringify({ rows: [], settings: [{ item: "guard hook", status: "current" }] }) } });
  scheduledRun({ home: dir, root: "/clone", run, now: clock, node: NODE });
  scheduledRun({ home: dir, root: "/clone", run, now: clock, node: NODE });
  assert.equal(readLog(dir), "2026-12-21T09:00:00.000Z b421bd3 current\n".repeat(2), "one line per run, appended");
});

test("a scheduled run changes nothing when the clone has local changes, is on another branch, or can't fast-forward", () => {
  const cases = [
    [{ "git status": { stdout: " M skills/new-skill/SKILL.md\n?? notes.md\n" } }, "skipped: /clone has 2 local changes; nothing changed", ["git pull", "node"]],
    [{ "git symbolic-ref": { stdout: "feat/PLAT-1-x\n" } }, "skipped: /clone is on feat/PLAT-1-x, not staging; nothing changed", ["git status", "git pull", "node"]],
    [{ "git symbolic-ref": { status: 1 } }, "skipped: /clone is on a detached HEAD, not staging; nothing changed", ["git pull", "node"]],
    [{ "git pull": { status: 128, stderr: "hint: Diverging branches can't be fast-forwarded\nfatal: Not possible to fast-forward, aborting.\n" } }, "skipped: pull can't fast-forward /clone (fatal: Not possible to fast-forward, aborting.); nothing changed", ["node"]],
    [{ "git rev-parse": { status: 128, stderr: "fatal: not a git repository" } }, "skipped: /clone isn't a git clone; nothing changed", ["git pull", "node"]],
  ];
  for (const [answers, reason, never] of cases) {
    const dir = home({ platform: "/clone" });
    const { run, keys } = fake({ ...cleanClone(), ...answers });
    const { ok, line } = scheduledRun({ home: dir, root: "/clone", run, now: clock, node: NODE });
    assert.ok(ok, reason);
    assert.ok(line.endsWith(reason), `${line}\n  wanted: ${reason}`);
    assert.equal(readLog(dir), `${line}\n`);
    for (const key of never) assert.ok(!keys().includes(key), `${reason}: ran ${key}`);
    assert.ok(!keys().some((k) => /reset|stash|checkout|clean/.test(k)), reason);
  }
});

test("a scheduled run pulls the job's own clone, not one a hand-run sync saved later", () => {
  const dir = home({ platform: "/Users/example/worktrees/feature" });
  const { run, calls } = fake({ ...cleanClone("abc1234"), node: { stdout: "{}" } });
  scheduledRun({ home: dir, root: "/clone", run, now: clock, node: NODE });
  assert.ok(calls.filter((c) => c.cmd === "git").every((c) => c.args[1] === "/clone"));
  assert.equal(calls.find((c) => c.key === "node").args[0], "/clone/scripts/workspace-sync.mjs");
});

test("a pull that fails for another reason says so, not that it can't fast-forward", () => {
  const dir = home({ platform: "/clone" });
  const { run } = fake({ ...cleanClone(), "git pull": { status: 128, stderr: "fatal: unable to access 'https://github.com/GemsForge/platform/': Could not resolve host: github.com\n" } });
  const { line } = scheduledRun({ home: dir, root: "/clone", run, now: clock, node: NODE });
  assert.match(line, /skipped: pull failed in \/clone \(fatal: unable to access .*Could not resolve host: github\.com\); nothing changed$/);
});

test("a scheduled run logs a failed sync and reports it", () => {
  const dir = home({ platform: "/clone" });
  const { run } = fake({ ...cleanClone("abc1234"), node: { status: 2, stderr: "No profile \"x\". Profiles: personal, work.\n" } });
  const { ok, line } = scheduledRun({ home: dir, root: "/clone", run, now: clock, node: NODE });
  assert.equal(ok, false);
  assert.equal(line, '2026-12-21T09:00:00.000Z abc1234 sync failed: No profile "x". Profiles: personal, work.');
});

test("a scheduled run with no saved profile changes nothing", () => {
  const dir = home({ machine: { platform: "/clone" } });
  const { run, calls } = fake();
  const { line } = scheduledRun({ home: dir, root: "/clone", run, now: clock, node: NODE });
  assert.equal(calls.length, 0);
  assert.match(line, /skipped: no saved profile in ~\/\.gemsforge\/machine\.json; nothing changed$/);
});

test("a real pull that can't fast-forward leaves the clone exactly as it was", () => {
  const work = mkdtempSync(join(tmpdir(), "gf-ff-"));
  const git = (cwd, ...args) => {
    const r = spawnSync("git", ["-c", "user.name=Example", "-c", "user.email=dev@example.com", "-c", "init.defaultBranch=staging", ...args], { cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null" } });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  const origin = join(work, "origin.git");
  git(work, "init", "-q", "--bare", origin);
  const upstream = join(work, "upstream");
  git(work, "clone", "-q", origin, upstream);
  writeFileSync(join(upstream, "a.txt"), "one\n");
  git(upstream, "add", ".");
  git(upstream, "commit", "-qm", "one");
  git(upstream, "push", "-q", "origin", "HEAD:staging");
  const clone = join(work, "clone");
  git(work, "clone", "-q", "-b", "staging", origin, clone);
  writeFileSync(join(upstream, "a.txt"), "two\n");
  git(upstream, "commit", "-qam", "two");
  git(upstream, "push", "-q", "origin", "HEAD:staging");
  writeFileSync(join(clone, "b.txt"), "local\n");
  git(clone, "add", ".");
  git(clone, "commit", "-qm", "local commit");
  const before = git(clone, "rev-parse", "HEAD");
  const dir = home({ platform: clone });
  const nodeCalls = [];
  const run = (cmd, args, options) => (cmd === "git" ? runCommand(cmd, args, options) : (nodeCalls.push(args), { status: 0, stdout: "{}", stderr: "" }));
  const { line } = scheduledRun({ home: dir, root: clone, run, now: clock, node: NODE });
  assert.match(line, /skipped: pull can't fast-forward .*; nothing changed$/);
  assert.equal(git(clone, "rev-parse", "HEAD"), before);
  assert.equal(readFileSync(join(clone, "a.txt"), "utf8"), "one\n");
  assert.equal(git(clone, "status", "--porcelain"), "");
  assert.deepEqual(nodeCalls, [], "sync never ran");
});

test("a real fast-forward pull with pull.rebase=true set moves the clone and runs sync", () => {
  const work = mkdtempSync(join(tmpdir(), "gf-ff-ok-"));
  const git = (cwd, ...args) => {
    const r = spawnSync("git", ["-c", "user.name=Example", "-c", "user.email=dev@example.com", "-c", "init.defaultBranch=staging", ...args], { cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null" } });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  const origin = join(work, "origin.git");
  git(work, "init", "-q", "--bare", origin);
  const upstream = join(work, "upstream");
  git(work, "clone", "-q", origin, upstream);
  writeFileSync(join(upstream, "a.txt"), "one\n");
  git(upstream, "add", ".");
  git(upstream, "commit", "-qm", "one");
  git(upstream, "push", "-q", "origin", "HEAD:staging");
  const clone = join(work, "clone");
  git(work, "clone", "-q", "-b", "staging", origin, clone);
  git(clone, "config", "pull.rebase", "true");
  git(clone, "config", "merge.ff", "false");
  writeFileSync(join(upstream, "a.txt"), "two\n");
  git(upstream, "commit", "-qam", "two");
  git(upstream, "push", "-q", "origin", "HEAD:staging");
  const remote = git(upstream, "rev-parse", "--short", "HEAD");
  const dir = home({ platform: clone });
  const nodeCalls = [];
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null" };
  const run = (cmd, args, options) => (cmd === "git" ? runCommand(cmd, args, { ...options, env: { ...options.env, ...env } }) : (nodeCalls.push(args), { status: 0, stdout: "{}", stderr: "" }));
  const { line } = scheduledRun({ home: dir, root: clone, run, now: clock, node: NODE });
  assert.match(line, new RegExp(`\\.\\.${remote} current$`));
  assert.equal(git(clone, "rev-parse", "--short", "HEAD"), remote, "a fast-forward, not a merge or rebase commit");
  assert.equal(readFileSync(join(clone, "a.txt"), "utf8"), "two\n");
  assert.equal(nodeCalls.length, 1);
});

test("summarize names changed skills and settings, notes an unreadable file, else says current", () => {
  assert.equal(summarize({ rows: [{ name: "a", copies: { x: "missing" } }, { name: "b", copies: { x: "yours" } }], settings: [] }), "updated a");
  assert.equal(summarize({ rows: [], settings: [{ item: "guard hook", status: "unreadable" }] }), "current (a settings file isn't valid JSON, so it was left alone)");
  assert.equal(summarize({}), "current");
});

test("the CLI's --scheduled-run logs one line and prints it", () => {
  // A copy of the scripts outside any git clone: the run uses its own folder, so it must never pull this checkout.
  const copy = realpathSync(mkdtempSync(join(tmpdir(), "gf-not-a-clone-")));
  cpSync(join(root, "scripts"), join(copy, "scripts"), { recursive: true });
  cpSync(join(root, "skills/workspace-doctor/scripts"), join(copy, "skills/workspace-doctor/scripts"), { recursive: true });
  const dir = home({ platform: copy });
  const out = spawnSync(process.execPath, [join(copy, "scripts/workspace-sync.mjs"), "--scheduled-run", "--home", dir], { encoding: "utf8", env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() } });
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /^\S+Z - skipped: .* isn't a git clone; nothing changed\n$/);
  assert.equal(readLog(dir), out.stdout);
  assert.ok(!existsSync(join(dir, LAUNCHD_LOG)), "launchd's own log is launchd's to write");
});

test("the CLI's --schedule and --unschedule drive launchctl", { skip: process.platform !== "darwin" && "launchd is macOS only" }, () => {
  const dir = home();
  const bin = mkdtempSync(join(tmpdir(), "gf-fake-bin-"));
  const record = join(bin, "calls.txt");
  writeFileSync(join(bin, "launchctl"), `#!/bin/sh\necho "$@" >> "${record}"\n[ "$1" = bootout ] && exit 3\nexit 0\n`, { mode: 0o755 });
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}` };
  const set = spawnSync(process.execPath, [script, "--schedule", "hourly", "--home", dir], { encoding: "utf8", env });
  assert.equal(set.status, 0, set.stderr);
  assert.match(set.stdout, /\*\*Scheduled:\*\* com\.gemsforge\.workspace-sync runs every 60 minutes/);
  assert.ok(existsSync(join(dir, PLIST)));
  const uid = process.getuid();
  assert.equal(readFileSync(record, "utf8"), `bootout gui/${uid}/${LABEL}\nbootstrap gui/${uid} ${join(dir, PLIST)}\n`);
  const bad = spawnSync(process.execPath, [script, "--schedule", "weekly", "--home", dir], { encoding: "utf8", env });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /takes hourly, not "weekly"/);
  const off = spawnSync(process.execPath, [script, "--unschedule", "--home", dir], { encoding: "utf8", env });
  assert.equal(off.status, 0, off.stderr);
  assert.ok(!existsSync(join(dir, PLIST)));
  assert.match(off.stdout, /wasn't loaded; removed/);
});
