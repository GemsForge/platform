#!/usr/bin/env node
/**
 * Install the suite's skills at user level on this computer, from GemsForge/platform (#200).
 *
 * Usage: node scripts/workspace-sync.mjs [--profile personal|work] [--write] [--prune] [--force] [--json] [--home <folder>]
 * (--home points at another home folder; tests use it.)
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
 * - A skill that a loaded plugin already ships (`metadata: plugin: gemsforge/email` in its front matter: plugin name, then
 *   the skill's name inside it) is `via plugin` for that tool and not written there; the other tool still gets it unless one
 *   of its plugins ships it too. Plugins are found as workspace-doctor finds them: the desktop app's signed-in account,
 *   plugins enabled in Claude Code, and Codex's config. A managed copy beside the plugin is a `duplicate of plugin`.
 * - --prune removes managed copies that the profile no longer includes, that duplicate a plugin, or whose source is gone (`retired`). Nothing else
 *   is ever deleted, except stale files inside a managed copy that is being updated. A copy that is a link into the
 *   platform's own skills/ is never written to.
 *
 * Repository installs stay with scripts/install.mjs; this script reuses its helpers.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { listFiles, markManaged, readBlock } from "./install.mjs";
import { loadedPlugins, pluginProvides, skillPlugin } from "../skills/workspace-doctor/scripts/plugins.mjs";

const platformRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Skill layers, from the most portable to the most personal. */
export const LAYERS = ["core", "general", "engine", "brand"];
/** Where each tool reads user-level skills: Claude Code, then Codex. */
export const USER_SKILL_DIRS = [".claude/skills", ".agents/skills"];
/** Which tool reads each folder, to match the plugins that tool loads. */
const TOOL_OF = { ".claude/skills": "claude", ".agents/skills": "codex" };
/** This computer's profile choice, relative to the home folder. */
export const MACHINE_FILE = ".gemsforge/machine.json";
/** Machine-only skills, relative to the home folder. */
export const LOCAL_SKILLS = ".gemsforge/local-skills";

const MANAGED_NOTE = "<!-- Managed by GemsForge/platform";

/** Returns the layer a SKILL.md names in its front matter (`metadata:` then `layer:`), or `brand` when none or unknown. */
export function skillLayer(text) {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? "";
  const meta = (/^metadata:\s*\r?\n((?:[ \t]+.*(?:\r?\n|$))*)/m.exec(fm)?.[1] ?? "").split(/\r?\n/);
  // Only a direct child of metadata counts: a `layer:` nested deeper must not open a computer to a skill.
  const indent = /^[ \t]+/.exec(meta[0] ?? "")?.[0] ?? "";
  const line = meta.find((l) => l.startsWith(`${indent}layer:`));
  const layer = indent && line ? /^layer:\s*["']?([a-z]+)["']?\s*$/.exec(line.slice(indent.length))?.[1] : undefined;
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
/** A copy this script wrote: its SKILL.md carries the managed note. A folder without SKILL.md is not ours. */
const isManaged = (dir) => existsSync(join(dir, "SKILL.md")) && readFileSync(join(dir, "SKILL.md"), "utf8").includes(MANAGED_NOTE);
/** True when `path` resolves inside `root`, such as a user skill folder linked to the platform's own skills/. */
const insideRoot = (path, root) => {
  const real = realpathSync(path);
  const base = realpathSync(root);
  return real === base || real.startsWith(base + sep);
};
/** True when two paths are the same folder on disk, such as ~/.claude/skills linked to ~/.agents/skills. */
const samePlace = (a, b) => {
  try {
    return isDir(a) && isDir(b) && realpathSync(a) === realpathSync(b);
  } catch {
    return false;
  }
};
const skillDirs = (dir) => (isDir(dir) ? readdirSync(dir).filter((n) => existsSync(join(dir, n, "SKILL.md"))).sort() : []);

/** Every skill this computer could get: platform skills, then machine-only skills (which win on a name clash). */
export function listSkills(home, root = platformRoot) {
  const { version } = readBlock(root);
  const skills = new Map();
  for (const name of skillDirs(join(root, "skills"))) {
    const dir = join(root, "skills", name);
    const text = readFileSync(join(dir, "SKILL.md"), "utf8");
    const layer = skillLayer(text);
    skills.set(name, { name, layer, plugin: skillPlugin(text), source: "platform", dir, version, label: (rel) => `skills/${name}/${rel}` });
  }
  for (const name of skillDirs(join(home, LOCAL_SKILLS))) {
    const dir = join(home, LOCAL_SKILLS, name);
    const text = readFileSync(join(dir, "SKILL.md"), "utf8");
    const layer = skillLayer(text);
    skills.set(name, { name, layer, plugin: skillPlugin(text), source: "local", dir, version: "local", label: (rel) => `~/${LOCAL_SKILLS}/${name}/${rel}` });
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
  if (!isManaged(target)) return { status: "yours", stale: [] };
  const differs = [...files].some(([rel, content]) => {
    const path = join(target, rel);
    return !existsSync(path) || readFileSync(path, "utf8") !== content;
  });
  const stale = listFiles(target).map((f) => relative(target, f)).filter((rel) => !files.has(rel));
  return { status: differs || stale.length ? "outdated" : "current", stale };
}

/**
 * Works out what a sync would do, without writing.
 * Returns { profile, rows: [{ name, layer, source, wanted, copies: { [dir]: status } }], skipped, writes, removals }.
 * Statuses: current, missing, outdated, yours (same name, not installed by this script), linked (a link into the
 * platform's skills/), via plugin (a loaded plugin ships it, so no copy is written), duplicate of plugin (a managed copy
 * beside that plugin), yours, also in plugin (a hand-made copy beside it: never touched, even with --force), not in profile, retired (a managed copy whose source is gone).
 * `plugins` defaults to the plugins found on this computer ({ claude, codex } lists from workspace-doctor). `skipped` names the skills outside
 * the profile that have no copy here.
 */
export function planSync({ home = homedir(), profile, root = platformRoot, prune = false, force = false, plugins = loadedPlugins(home) } = {}) {
  const rows = [];
  const writes = [];
  const removals = [];
  const skipped = [];
  const skills = listSkills(home, root);
  for (const skill of skills) {
    const wanted = skill.source === "local" || profile.layers.includes(skill.layer);
    const files = skillFiles(skill);
    const copies = {};
    for (const dir of USER_SKILL_DIRS) {
      const target = join(home, dir, skill.name);
      if (!wanted) {
        if (!isDir(target)) continue;
        const managed = isManaged(target) && !insideRoot(target, root);
        copies[dir] = managed ? "not in profile" : "yours";
        if (managed && prune) removals.push(target);
        continue;
      }
      if (isDir(target) && insideRoot(target, root)) {
        copies[dir] = "linked";
        continue;
      }
      // When both skill folders are one place on disk, a copy here serves the other tool too: it is only left out when
      // the other tool also gets the skill from a plugin. (A link to one skill is just a second copy, safe to prune.)
      const others = USER_SKILL_DIRS.filter((d) => d !== dir);
      const shared = others.some((d) => samePlace(join(home, dir), join(home, d)) && !pluginProvides(plugins[TOOL_OF[d]] ?? [], skill.plugin));
      if (!shared && pluginProvides(plugins[TOOL_OF[dir]] ?? [], skill.plugin)) {
        // This tool already loads the skill from a plugin: a copy here would be a second one.
        const managed = isDir(target) && isManaged(target);
        copies[dir] = !isDir(target) ? "via plugin" : managed ? "duplicate of plugin" : "yours, also in plugin";
        if (managed && prune) removals.push(target);
        continue;
      }
      const { status, stale } = copyStatus(target, files);
      copies[dir] = status;
      if (status === "current" || (status === "yours" && !force)) continue;
      for (const [rel, content] of files) writes.push({ path: join(target, rel), content });
      for (const rel of stale) removals.push(join(target, rel));
    }
    const plugin = skill.plugin ? `${skill.plugin.plugin}/${skill.plugin.skill}` : null;
    if (wanted || Object.keys(copies).length) rows.push({ name: skill.name, layer: skill.layer, source: skill.source, plugin, wanted, copies });
    else skipped.push(skill.name);
  }
  // Managed copies whose source is gone (a retired platform skill, or a deleted local skill).
  const known = new Set(skills.map((s) => s.name));
  const retired = new Map();
  for (const dir of USER_SKILL_DIRS) {
    const base = join(home, dir);
    if (!isDir(base)) continue;
    for (const name of readdirSync(base).sort()) {
      const target = join(base, name);
      if (known.has(name) || !isDir(target) || !isManaged(target) || insideRoot(target, root)) continue;
      if (!retired.has(name)) retired.set(name, {});
      retired.get(name)[dir] = "retired";
      if (prune) removals.push(target);
    }
  }
  for (const [name, copies] of retired) rows.push({ name, layer: "-", source: "gone", wanted: false, copies });
  return { profile, rows, skipped, writes, removals };
}

/** Runs planSync and, unless dryRun, writes the copies, applies removals and saves the machine profile. */
export function sync({ home = homedir(), profileName, root = platformRoot, dryRun = true, prune = false, force = false, plugins } = {}) {
  const machine = readMachine(home);
  const name = profileName ?? machine?.profile;
  if (!name) throw new Error("No machine profile yet. Run again with --profile personal or --profile work.");
  const profile = readProfile(name, root);
  const result = planSync({ home, profile, root, prune, force, ...(plugins ? { plugins } : {}) });
  if (dryRun) return { ...result, dryRun, prune };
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
  return { ...result, dryRun, prune };
}

/** A short Markdown report: one row per skill, then a summary line. */
export function report({ profile, rows, skipped = [], writes, removals, dryRun, prune = false }) {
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
  lines.push("", `**Summary:** ${count("missing")} missing, ${count("outdated")} outdated, ${count("yours")} yours, ${count("yours, also in plugin")} yours and also in a plugin (remove by hand), ${count("via plugin")} via plugin, ${count("duplicate of plugin")} duplicate of plugin, ${count("not in profile")} not in profile, ${count("retired")} retired.`);
  if (skipped.length) lines.push(`**Left out by this profile:** ${skipped.length} skill(s).`);
  if (dryRun && (writes.length || removals.length)) lines.push("**Next:** run again with `--write` to apply.");
  if (count("not in profile") + count("retired") + count("duplicate of plugin") && !prune) lines.push("**Remove:** add `--prune` to remove copies outside the profile, retired, or duplicating a plugin.");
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
      const { profile, rows, skipped, dryRun, writes, removals } = result;
      console.log(JSON.stringify({ profile, rows, skipped: skipped.length, dryRun, writes: writes.length, removals: removals.length }, null, 2));
    } else console.log(report(result));
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
}
