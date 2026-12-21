/**
 * Runs workspace-sync by itself every hour on macOS (#298), so a merged skill or guard hook change reaches this computer
 * without anyone running sync by hand.
 *
 * - `workspace-sync --schedule hourly` writes ~/Library/LaunchAgents/com.gemsforge.workspace-sync.plist (StartInterval
 *   3600, RunAtLoad) and loads it with `launchctl bootstrap gui/<uid>`. `--unschedule` boots it out and removes the plist.
 * - launchd then runs `workspace-sync --scheduled-run` from the platform clone saved in ~/.gemsforge/machine.json. Each run
 *   pulls `staging` into that clone (fast-forward only) and runs the pulled `workspace-sync --write` with the saved profile.
 *   A clone with local changes, on another branch, or whose pull can't fast-forward is left as it is: nothing changes.
 *   It never resets, stashes or forces.
 * - Each run adds one line to ~/.gemsforge/logs/workspace-sync.log: time, commit, and what changed, `current`, or why
 *   nothing changed. launchd's own output (crashes) goes to ~/Library/Logs/gemsforge-workspace-sync.log.
 *
 * Every command goes through `run(cmd, args, options)`, so tests fake `launchctl`, `git` and `node`.
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, isAbsolute, join } from "node:path";
import { MACHINE_FILE, readMachine } from "./workspace-sync.mjs";

/** The launchd job's label, and where its files live, relative to the home folder. */
export const LABEL = "com.gemsforge.workspace-sync";
export const PLIST = `Library/LaunchAgents/${LABEL}.plist`;
export const RUN_LOG = ".gemsforge/logs/workspace-sync.log";
export const LAUNCHD_LOG = "Library/Logs/gemsforge-workspace-sync.log";
/** How often each schedule runs, in seconds. */
export const INTERVALS = { hourly: 3600 };
/** The branch a scheduled run pulls: merged story PRs land here. */
export const BRANCH = "staging";
const SCRIPT = "scripts/workspace-sync.mjs";

/** Runs a command and returns { status, stdout, stderr }; a command that can't start has status -1. */
export function runCommand(cmd, args, options = {}) {
  const r = spawnSync(cmd, args, { encoding: "utf8", ...options });
  if (r.error) return { status: -1, stdout: "", stderr: r.error.message };
  return { status: r.status ?? -1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

const firstLine = (text) => String(text ?? "").trim().split("\n").find(Boolean)?.trim() ?? "no output";
const tilde = (path, home) => (path === home || path.startsWith(`${home}/`) ? `~${path.slice(home.length)}` : path);
const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Stable places Homebrew links node and git into; they stay put across upgrades, unlike nvm or a tool's bundled node. */
export const STABLE_BINS = ["/opt/homebrew/bin", "/usr/local/bin"];

/** Homebrew's node link when there is one, else the first `node` on PATH, else this node. */
export function findNode(env = process.env, stable = STABLE_BINS) {
  for (const dir of [...stable, ...String(env.PATH ?? "").split(delimiter)]) {
    const path = dir && join(dir, "node");
    if (path && isAbsolute(path) && existsSync(path) && statSync(path).isFile()) return path;
  }
  return process.execPath;
}

/** The platform clone a scheduled run uses: the absolute `platform` saved in machine.json, else `fallback`. */
export function platformOf(machine, fallback) {
  return typeof machine?.platform === "string" && isAbsolute(machine.platform) ? machine.platform : fallback;
}

/** The launchd plist, in the house style of com.gemsforge.apps-script-drift.plist. `--home` only for another home. */
export function plistText({ home, node, platform, interval }) {
  const path = [...new Set([dirname(node), ...STABLE_BINS, "/usr/bin", "/bin", "/usr/sbin", "/sbin"])].join(":");
  const args = [node, join(platform, SCRIPT), "--scheduled-run", ...(home === homedir() ? [] : ["--home", home])];
  const log = join(home, LAUNCHD_LOG);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    "<dict>",
    `  <key>Label</key><string>${LABEL}</string>`,
    "  <key>ProgramArguments</key>",
    "  <array>",
    ...args.map((a) => `    <string>${xml(a)}</string>`),
    "  </array>",
    `  <key>WorkingDirectory</key><string>${xml(platform)}</string>`,
    `  <key>EnvironmentVariables</key><dict><key>PATH</key><string>${xml(path)}</string></dict>`,
    `  <key>StartInterval</key><integer>${interval}</integer>`,
    "  <key>RunAtLoad</key><true/>",
    `  <key>StandardOutPath</key><string>${xml(log)}</string>`,
    `  <key>StandardErrorPath</key><string>${xml(log)}</string>`,
    "</dict>",
    "</plist>",
    "",
  ].join("\n");
}

const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/**
 * Writes the plist and loads it in the user's launchd domain, replacing an earlier copy. Throws, changing nothing, off
 * macOS, for an unknown schedule, or before a profile is saved. Returns { path, domain, interval, platform, node, log }.
 */
export function schedule({ every, home = homedir(), root, uid = process.getuid?.(), os = process.platform, run = runCommand, node = findNode(), wait = pause } = {}) {
  if (os !== "darwin") throw new Error("--schedule uses launchd, so it runs on macOS only; nothing was changed.");
  const interval = INTERVALS[every];
  if (!interval) throw new Error(`--schedule takes ${Object.keys(INTERVALS).join(" or ")}${every && !String(every).startsWith("-") ? `, not "${every}"` : ""}; nothing was changed.`);
  const machine = readMachine(home);
  if (!machine?.profile) throw new Error(`No saved profile in ~/${MACHINE_FILE} yet. Run --profile personal --write (or work) first; nothing was changed.`);
  const platform = platformOf(machine, root);
  if (!existsSync(join(platform, SCRIPT))) throw new Error(`No ${SCRIPT} in ${platform}, the platform clone saved in ~/${MACHINE_FILE}; nothing was changed.`);
  const path = join(home, PLIST);
  for (const dir of [dirname(path), dirname(join(home, RUN_LOG)), dirname(join(home, LAUNCHD_LOG))]) mkdirSync(dir, { recursive: true });
  writeFileSync(path, plistText({ home, node, platform, interval }));
  const domain = `gui/${uid}`;
  // An earlier copy is booted out first; launchd can take a moment to let go of it, so bootstrap is retried briefly.
  const replaced = run("launchctl", ["bootout", `${domain}/${LABEL}`]).status === 0;
  let loaded = run("launchctl", ["bootstrap", domain, path]);
  for (let i = 0; replaced && loaded.status !== 0 && i < 5; i++) {
    wait(500);
    loaded = run("launchctl", ["bootstrap", domain, path]);
  }
  if (loaded.status !== 0) {
    // Left in place, launchd would load it at the next login although this run reported a failure.
    rmSync(path, { force: true });
    throw new Error(`launchctl bootstrap ${domain} failed: ${firstLine(loaded.stderr || loaded.stdout)}. The plist was removed, so nothing is scheduled.`);
  }
  return { path, domain, label: LABEL, interval, platform, node, replaced, log: join(home, RUN_LOG) };
}

/** Boots the job out and removes its plist. Returns { path, wasLoaded, removed }. */
export function unschedule({ home = homedir(), uid = process.getuid?.(), os = process.platform, run = runCommand } = {}) {
  if (os !== "darwin") throw new Error("--unschedule uses launchd, so it runs on macOS only; nothing was changed.");
  const path = join(home, PLIST);
  const wasLoaded = run("launchctl", ["bootout", `gui/${uid}/${LABEL}`]).status === 0;
  const removed = existsSync(path);
  if (removed) rmSync(path);
  return { path, wasLoaded, removed };
}

/** What a sync's --json result changed, in a few words: skills and settings written, or `current`. */
export function summarize(result) {
  const pending = (s) => s === "missing" || s === "outdated";
  const skills = (result.rows ?? []).filter((r) => Object.values(r.copies ?? {}).some(pending)).map((r) => r.name);
  const settings = (result.settings ?? []).filter((r) => pending(r.status)).map((r) => r.item);
  const notes = [];
  if (settings.includes("guard script")) notes.push("Codex asks once to approve the changed guard hook");
  if ((result.settings ?? []).some((r) => r.status === "unreadable")) notes.push("a settings file isn't valid JSON, so it was left alone");
  const changed = [...skills, ...settings];
  return `${changed.length ? `updated ${changed.join(", ")}` : "current"}${notes.length ? ` (${notes.join("; ")})` : ""}`;
}

/**
 * One scheduled run: pull `staging` into `root`, the clone whose script launchd runs (the clone saved in machine.json
 * when the job was scheduled), fast-forward only, then run its workspace-sync
 * --write. Appends one line to ~/.gemsforge/logs/workspace-sync.log and returns { ok, line }. `ok` is false only when
 * the sync itself failed; a clone left alone on purpose is a skip, logged with the reason.
 */
export function scheduledRun({ home = homedir(), root, run = runCommand, now = () => new Date(), node = process.execPath } = {}) {
  const finish = (commit, text, ok = true) => {
    const line = `${now().toISOString()} ${commit} ${text}`;
    mkdirSync(dirname(join(home, RUN_LOG)), { recursive: true });
    appendFileSync(join(home, RUN_LOG), `${line}\n`);
    return { ok, line };
  };
  let machine;
  try {
    machine = readMachine(home);
  } catch {
    return finish("-", `skipped: ~/${MACHINE_FILE} isn't valid JSON; nothing changed`);
  }
  if (!machine?.profile) return finish("-", `skipped: no saved profile in ~/${MACHINE_FILE}; nothing changed`);
  // The job's own clone, not machine.json's `platform`: a hand-run sync from a worktree rewrites that, and the hourly
  // job must not follow it there. The sync below saves this clone back as `platform`.
  const platform = root ?? platformOf(machine, root);
  const where = tilde(platform, home);
  // No prompts (a pull must never wait for a password) and a time limit, so an hourly run can't hang.
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_OPTIONAL_LOCKS: "0" };
  const git = (...args) => run("git", ["-C", platform, ...args], { env, timeout: 120_000 });
  const head = () => {
    const r = git("rev-parse", "--short", "HEAD");
    return r.status === 0 ? r.stdout.trim() : null;
  };
  const before = head();
  if (!before) return finish("-", `skipped: ${where} isn't a git clone; nothing changed`);
  const branch = git("symbolic-ref", "--quiet", "--short", "HEAD");
  const name = branch.status === 0 ? branch.stdout.trim() : "";
  if (name !== BRANCH) return finish(before, `skipped: ${where} is on ${name || "a detached HEAD"}, not ${BRANCH}; nothing changed`);
  const status = git("status", "--porcelain");
  if (status.status !== 0) return finish(before, `skipped: git status failed in ${where} (${firstLine(status.stderr)}); nothing changed`);
  const changes = status.stdout.split("\n").filter(Boolean).length;
  if (changes) return finish(before, `skipped: ${where} has ${changes} local change${changes === 1 ? "" : "s"}; nothing changed`);
  const pull = git("pull", "--quiet", "--ff-only", "--no-rebase", "origin", BRANCH);
  if (pull.status !== 0) {
    const why = `${pull.stderr}\n${pull.stdout}`;
    const what = /not possible to fast-forward|diverging branches/i.test(why) ? "pull can't fast-forward" : "pull failed in";
    const reason = why.split("\n").map((l) => l.trim()).filter((l) => /^(fatal|error):/.test(l)).pop() ?? firstLine(pull.stderr || pull.stdout);
    return finish(before, `skipped: ${what} ${where} (${reason}); nothing changed`);
  }
  const after = head() ?? before;
  const commit = after === before ? after : `${before}..${after}`;
  // The pulled script, in a new process: this one still holds the code from before the pull.
  const args = [join(platform, SCRIPT), "--write", "--json", ...(home === homedir() ? [] : ["--home", home])];
  const synced = run(node, args, { cwd: platform, env, timeout: 300_000 });
  if (synced.status !== 0) return finish(commit, `sync failed: ${firstLine(synced.stderr || synced.stdout)}`, false);
  let result;
  try {
    result = JSON.parse(synced.stdout);
  } catch {
    return finish(commit, "sync ran, but its report wasn't JSON", false);
  }
  return finish(commit, summarize(result));
}
