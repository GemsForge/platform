#!/usr/bin/env node
/**
 * Install the suite's skills at user level on this computer, from GemsForge/platform (#200).
 *
 * Usage: node scripts/workspace-sync.mjs [--profile personal|work] [--write] [--prune] [--force] [--json]
 *
 * - Dry run by default: lists each skill and whether it is current, missing or outdated in ~/.claude/skills (Claude Code)
 *   and ~/.agents/skills (Codex). Nothing is written without --write.
 * - The machine profile says which skill layers this computer gets (profiles/<name>.json). The computer's choice is saved in
 *   ~/.gemsforge/machine.json by `--profile <name> --write`; later runs read it.
 * - A skill names its layer in its SKILL.md front matter (`metadata: layer: core`). A skill with no layer, or an unknown
 *   one, counts as `brand`, so it never reaches a computer whose profile leaves `brand` out.
 * - Machine-only skills in ~/.gemsforge/local-skills/<name>/ install on this computer whatever their layer, and never
 *   enter a repository.
 * - Copies carry the installer's "managed" note. A same-named skill without the note is the owner's own: it is reported as
 *   `yours` and left alone unless --force.
 * - --prune removes managed copies that the profile no longer includes. Nothing else is ever deleted, except stale files
 *   inside a managed copy that is being updated.
 *
 * Repository installs stay with scripts/install.mjs; this script reuses its helpers.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { listFiles, markManaged, readBlock } from "./install.mjs";

const platformRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Skill layers, from the most portable to the most personal. */
export const LAYERS = ["core", "general", "engine", "brand"];
/** Where each tool reads user-level skills: Claude Code, then Codex. */
export const USER_SKILL_DIRS = [".claude/skills", ".agents/skills"];
/** This computer's profile choice, relative to the home folder. */
export const MACHINE_FILE = ".gemsforge/machine.json";
/** Machine-only skills, relative to the home folder. */
export const LOCAL_SKILLS = ".gemsforge/local-skills";

const MANAGED_NOTE = "<!-- Managed by GemsForge/platform";

/** Returns the layer a SKILL.md names in its front matter (`metadata:` then `layer:`), or `brand` when none or unknown. */
export function skillLayer(text) {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? "";
  const meta = /^metadata:\s*\r?\n((?:[ \t]+.*(?:\r?\n|$))*)/m.exec(fm)?.[1] ?? "";
  const layer = /^[ \t]+layer:\s*["']?([a-z]+)["']?\s*$/m.exec(meta)?.[1];
  return LAYERS.includes(layer) ? layer : "brand";
}

/** Reads profiles/<name>.json. Throws on an unknown profile or a layer that isn't in LAYERS. */
export function readProfile(name, root = platformRoot) {
  if (!/^[a-z][a-z0-9-]*$/.test(name ?? "")) throw new Error(`Not a profile name: ${name}`);
  const path = join(root, "profiles", `${name}.json`);
  if (!existsSync(path)) {
    const known = readdirSync(join(root, "profiles")).map((f) => f.replace(/\.json$/, ""));
    throw new Error(`No profile "${name}". Profiles: ${known.join(", ")}.`);
  }
  const profile = JSON.parse(readFileSync(path, "utf8"));
  const bad = (profile.layers ?? []).filter((l) => !LAYERS.includes(l));
  if (profile.name !== name || !Array.isArray(profile.layers) || bad.length) {
    throw new Error(`profiles/${name}.json needs "name": "${name}" and "layers" from ${LAYERS.join(", ")}.`);
  }
  return profile;
}

/** Reads this computer's saved choice from ~/.gemsforge/machine.json, or null. */
export function readMachine(home) {
  const path = join(home, MACHINE_FILE);
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
}

const isDir = (p) => existsSync(p) && statSync(p).isDirectory();
const skillDirs = (dir) => (isDir(dir) ? readdirSync(dir).filter((n) => existsSync(join(dir, n, "SKILL.md"))).sort() : []);

/** Every skill this computer could get: platform skills, then machine-only skills (which win on a name clash). */
export function listSkills(home, root = platformRoot) {
  const { version } = readBlock(root);
  const skills = new Map();
  for (const name of skillDirs(join(root, "skills"))) {
    const dir = join(root, "skills", name);
    const layer = skillLayer(readFileSync(join(dir, "SKILL.md"), "utf8"));
    skills.set(name, { name, layer, source: "platform", dir, version, label: (rel) => `skills/${name}/${rel}` });
  }
  for (const name of skillDirs(join(home, LOCAL_SKILLS))) {
    const dir = join(home, LOCAL_SKILLS, name);
    const layer = skillLayer(readFileSync(join(dir, "SKILL.md"), "utf8"));
    skills.set(name, { name, layer, source: "local", dir, version: "local", label: (rel) => `~/${LOCAL_SKILLS}/${name}/${rel}` });
  }
  return [...skills.values()];
}

/** The files a skill's installed copy should hold: relative path → content, with the managed note in Markdown files. */
function skillFiles(skill) {
  const files = new Map();
  for (const file of listFiles(skill.dir)) {
    const rel = relative(skill.dir, file);
    const text = readFileSync(file, "utf8");
    files.set(rel, file.endsWith(".md") ? markManaged(text, skill.version, skill.label(rel)) : text);
  }
  return files;
}

/** Compares one installed copy with what it should hold. */
function copyStatus(target, files) {
  if (!isDir(target)) return { status: "missing", stale: [] };
  const skillMd = join(target, "SKILL.md");
  if (existsSync(skillMd) && !readFileSync(skillMd, "utf8").includes(MANAGED_NOTE)) return { status: "yours", stale: [] };
  const differs = [...files].some(([rel, content]) => {
    const path = join(target, rel);
    return !existsSync(path) || readFileSync(path, "utf8") !== content;
  });
  const stale = listFiles(target).map((f) => relative(target, f)).filter((rel) => !files.has(rel));
  return { status: differs || stale.length ? "outdated" : "current", stale };
}

/**
 * Works out what a sync would do, without writing.
 * Returns { profile, rows: [{ name, layer, source, wanted, copies: { [dir]: status } }], writes, removals }.
 * Statuses: current, missing, outdated, yours (same name, not installed by this script), not in profile.
 */
export function planSync({ home = homedir(), profile, root = platformRoot, prune = false, force = false } = {}) {
  const rows = [];
  const writes = [];
  const removals = [];
  for (const skill of listSkills(home, root)) {
    const wanted = skill.source === "local" || profile.layers.includes(skill.layer);
    const files = skillFiles(skill);
    const copies = {};
    for (const dir of USER_SKILL_DIRS) {
      const target = join(home, dir, skill.name);
      if (!wanted) {
        if (!isDir(target)) continue;
        const skillMd = join(target, "SKILL.md");
        const managed = existsSync(skillMd) && readFileSync(skillMd, "utf8").includes(MANAGED_NOTE);
        copies[dir] = managed ? "not in profile" : "yours";
        if (managed && prune) removals.push(target);
        continue;
      }
      const { status, stale } = copyStatus(target, files);
      copies[dir] = status;
      if (status === "current" || (status === "yours" && !force)) continue;
      for (const [rel, content] of files) writes.push({ path: join(target, rel), content });
      for (const rel of stale) removals.push(join(target, rel));
    }
    if (wanted || Object.keys(copies).length) rows.push({ name: skill.name, layer: skill.layer, source: skill.source, wanted, copies });
  }
  return { profile, rows, writes, removals };
}

/** Runs planSync and, unless dryRun, writes the copies, applies removals and saves the machine profile. */
export function sync({ home = homedir(), profileName, root = platformRoot, dryRun = true, prune = false, force = false } = {}) {
  const machine = readMachine(home);
  const name = profileName ?? machine?.profile;
  if (!name) throw new Error("No machine profile yet. Run again with --profile personal or --profile work.");
  const profile = readProfile(name, root);
  const result = planSync({ home, profile, root, prune, force });
  if (dryRun) return { ...result, dryRun };
  for (const { path, content } of result.writes) {
    mkdirSync(dirname(path), { recursive: true });
    if (!existsSync(path) || readFileSync(path, "utf8") !== content) writeFileSync(path, content);
  }
  for (const path of result.removals) {
    if (isDir(path)) rmSync(path, { recursive: true });
    else if (existsSync(path)) unlinkSync(path);
  }
  if (machine?.profile !== name || machine?.platform !== root) {
    mkdirSync(join(home, dirname(MACHINE_FILE)), { recursive: true });
    writeFileSync(join(home, MACHINE_FILE), `${JSON.stringify({ ...machine, profile: name, platform: root }, null, 2)}\n`);
  }
  return { ...result, dryRun };
}

/** A short Markdown report: one row per skill, then a summary line. */
export function report({ profile, rows, writes, removals, dryRun }) {
  const lines = [
    `**Profile:** ${profile.name} (${profile.layers.join(", ")}) · ${dryRun ? "dry run, nothing written" : "written"}`,
    "",
    `| Skill | Layer | ~/${USER_SKILL_DIRS[0]} | ~/${USER_SKILL_DIRS[1]} |`,
    "|---|---|---|---|",
  ];
  for (const r of rows) {
    const name = r.source === "local" ? `${r.name} (this computer only)` : r.name;
    lines.push(`| ${name} | ${r.layer} | ${USER_SKILL_DIRS.map((d) => r.copies[d] ?? "-").join(" | ")} |`);
  }
  const count = (s) => rows.reduce((n, r) => n + Object.values(r.copies).filter((v) => v === s).length, 0);
  lines.push("", `**Summary:** ${count("missing")} missing, ${count("outdated")} outdated, ${count("yours")} yours, ${count("not in profile")} not in profile.`);
  if (dryRun && (writes.length || removals.length)) lines.push("**Next:** run again with `--write` to apply.");
  return lines.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const valueOf = (flag) => {
    const i = args.indexOf(flag);
    return i === -1 ? undefined : args[i + 1];
  };
  try {
    const result = sync({
      home: valueOf("--home") ?? homedir(),
      profileName: valueOf("--profile"),
      dryRun: !args.includes("--write"),
      prune: args.includes("--prune"),
      force: args.includes("--force"),
    });
    if (args.includes("--json")) {
      const { profile, rows, dryRun, writes, removals } = result;
      console.log(JSON.stringify({ profile, rows, dryRun, writes: writes.length, removals: removals.length }, null, 2));
    } else console.log(report(result));
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
}
