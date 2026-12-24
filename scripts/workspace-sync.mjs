#!/usr/bin/env node
/**
 * Install the suite's skills at user level on this computer, from GemsForge/platform (#200).
 *
 * Usage: node scripts/workspace-sync.mjs [--profile personal|work] [--write] [--prune] [--force] [--json] [--home <folder>]
 *        [--plugin-root <gemsforge-plugin checkout>]
 *        node scripts/workspace-sync.mjs --schedule hourly | --unschedule   (macOS: run it by itself every hour, #298)
 * (--home points at another home folder; tests use it. --scheduled-run is what the hourly job calls: see
 * scripts/workspace-sync-schedule.mjs.)
 *
 * - Dry run by default: lists each skill and whether it is current, missing or outdated in ~/.claude/skills (Claude Code)
 *   and ~/.agents/skills (Codex). Nothing is written without --write.
 * - The machine profile says which skill layers this computer gets (profiles/<name>.json). The computer's choice is saved in
 *   ~/.gemsforge/machine.json by `--profile <name> --write`; later runs read it.
 * - A skill names its layer in its SKILL.md front matter (`metadata: layer: core`). A skill with no layer, or an unknown
 *   one, counts as `brand`, so it never reaches a computer whose profile leaves `brand` out.
 * - Machine-only skills in ~/.gemsforge/local-skills/<name>/ install on this computer whatever their layer, and never
 *   enter a repository.
 * - GemsForge plugin skills (#222): the skills in PLUGIN_SKILLS come from a GemsForge/gemsforge-plugin checkout, their
 *   single source (`--plugin-root`, saved as `pluginRoot` in ~/.gemsforge/machine.json; by default
 *   ~/.gemsforge/gemsforge-plugin). Each records `gemsforge/<skill>` as its plugin form, so Claude Code keeps the plugin's
 *   copy (`via plugin`), as does a Codex with the plugin enabled (decision 0017); a Codex without it gets a managed copy. With no checkout, or a skill
 *   missing from it, they're reported and their copies kept (`no source`), never `retired`; a profile that leaves them
 *   out still prunes them. A skill folder holding a link is refused. Platform and local skills win on a name clash.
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
 * - User-level settings (#212): on every profile it installs the guard hook (scripts/hooks/guard.mjs) as
 *   ~/.gemsforge/hooks/guard.mjs and adds one PreToolUse `Bash` entry for it to ~/.claude/settings.json and
 *   ~/.codex/hooks.json. Other keys and hooks are kept; an earlier guard entry is replaced. The Codex command checks the
 *   script's SHA-256, so a changed script waits for the next sync. A settings file that isn't valid JSON is reported as
 *   `unreadable` and never written.
 *
 * - Boundary (#214): Claude Code `permissions.ask` rules for secret files and the guard on email and Drive sharing tools;
 *   in Codex a `gemsforge` permission profile that keeps sandboxed commands out of secret files (made the default in
 *   place of `sandbox_mode = "workspace-write"`) and ~/.codex/rules/gemsforge.rules, which asks before publishing.
 *   `--self-email a@x,b@y` saves the owner's own addresses in ~/.gemsforge/machine.json; email only to them sends
 *   without a prompt.
 *
 * Repository installs stay with scripts/install.mjs; this script reuses its helpers.
 */
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { codexHookCheck, listFiles, markManaged, readBlock, scriptHash } from "./install.mjs";
import { parseAddress, TOOL_MATCHER } from "./hooks/guard.mjs";
import { loadedPlugins, pluginProvides, skillPlugin } from "../skills/workspace-doctor/scripts/plugins.mjs";
// A static import on purpose: the schedule module imports this one back, which a top-level await import would deadlock.
import * as job from "./workspace-sync-schedule.mjs";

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
/** Where the gemsforge-plugin checkout is by default, relative to the home folder (#222). */
export const PLUGIN_CHECKOUT = ".gemsforge/gemsforge-plugin";
/**
 * Skills whose single source is GemsForge/gemsforge-plugin (#222), with their layer. All are brand: they name the
 * GemsForge look, the owner's artifacts or GemsForge's project keys, so the work profile never gets them.
 */
export const PLUGIN_SKILLS = {
  repo: "GemsForge/gemsforge-plugin",
  plugin: "ai-workspace-kit",
  skills: { dashboard: "brand", "devwiki-authoring": "brand", "project-notebook": "brand", "rename-chat": "brand", "resolve-chat": "brand", studio: "brand" },
};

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

/** Where this computer's gemsforge-plugin checkout is: the saved absolute `pluginRoot`, or ~/.gemsforge/gemsforge-plugin. */
export function pluginRootOf(home) {
  let saved;
  try {
    saved = readMachine(home)?.pluginRoot;
  } catch {
    saved = undefined;
  }
  // Only an absolute saved path counts: a relative one would depend on where sync runs.
  return typeof saved === "string" && isAbsolute(saved) ? saved : join(home, PLUGIN_CHECKOUT);
}

/** True when a folder holds a symbolic link anywhere below it (links are refused: they could pull in any file). */
function hasLink(dir) {
  return readdirSync(dir).some((n) => {
    const st = lstatSync(join(dir, n));
    return st.isSymbolicLink() || (st.isDirectory() && hasLink(join(dir, n)));
  });
}

/**
 * The PLUGIN_SKILLS found in a gemsforge-plugin checkout: { root, found, skills, missing, refused }. `found` is false
 * with no checkout, or one whose plugin.json isn't the gemsforge plugin's.
 */
export function pluginSource(pluginRoot) {
  let manifest = null;
  try {
    manifest = JSON.parse(readFileSync(join(pluginRoot, ".claude-plugin/plugin.json"), "utf8"));
  } catch {
    manifest = null;
  }
  const found = isDir(join(pluginRoot, "skills")) && manifest?.name === PLUGIN_SKILLS.plugin;
  // A linked skills/ folder could point anywhere: every skill in it is refused.
  const linkedRoot = found && lstatSync(join(pluginRoot, "skills")).isSymbolicLink();
  const skills = [];
  const missing = [];
  const refused = [];
  for (const [name, layer] of Object.entries(PLUGIN_SKILLS.skills)) {
    const dir = join(pluginRoot, "skills", name);
    if (!found) continue;
    if (linkedRoot) {
      refused.push(name);
      continue;
    }
    if (!existsSync(join(dir, "SKILL.md"))) {
      missing.push(name);
      continue;
    }
    if (lstatSync(dir).isSymbolicLink() || hasLink(dir)) {
      refused.push(name);
      continue;
    }
    skills.push({ name, layer, plugin: { plugin: PLUGIN_SKILLS.plugin, skill: name }, source: "gemsforge-plugin", dir, base: pluginRoot, version: "gemsforge-plugin", label: (rel) => `${PLUGIN_SKILLS.repo} skills/${name}/${rel}` });
  }
  return { root: pluginRoot, found, skills, missing, refused };
}

/**
 * Every skill this computer could get: GemsForge plugin skills, then platform skills, then machine-only skills (each
 * later source wins on a name clash).
 */
export function listSkills(home, root = platformRoot, pluginRoot = pluginRootOf(home)) {
  const { version } = readBlock(root);
  const skills = new Map();
  for (const skill of pluginSource(pluginRoot).skills) skills.set(skill.name, skill);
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
export function planSync({ home = homedir(), profile, root = platformRoot, prune = false, force = false, plugins = loadedPlugins(home), pluginRoot = pluginRootOf(home) } = {}) {
  const rows = [];
  const writes = [];
  const removals = [];
  const skipped = [];
  const source = pluginSource(pluginRoot);
  const skills = listSkills(home, root, pluginRoot);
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
      if (isDir(target) && (insideRoot(target, root) || (skill.base && insideRoot(target, skill.base)))) {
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
  // Managed copies whose source is gone (a retired platform skill, or a deleted local skill). A plugin skill whose
  // checkout is missing isn't gone: it's skipped until the checkout is back.
  // A plugin skill with no source here (no checkout, or missing from it) keeps its copies while this profile wants it;
  // a profile that leaves it out treats its copies as `not in profile`.
  const listed = new Set(skills.map((s) => s.name));
  for (const [name, layer] of Object.entries(PLUGIN_SKILLS.skills)) {
    if (listed.has(name)) continue;
    const copies = {};
    for (const dir of USER_SKILL_DIRS) {
      const target = join(home, dir, name);
      if (!isDir(target) || !isManaged(target)) continue;
      if (pluginProvides(plugins[TOOL_OF[dir]] ?? [], { plugin: PLUGIN_SKILLS.plugin, skill: name })) {
        // This tool loads the plugin's own copy, so the managed one is a second copy, with or without a source.
        copies[dir] = "duplicate of plugin";
        if (prune) removals.push(target);
      } else if (profile.layers.includes(layer)) copies[dir] = "no source";
      else {
        copies[dir] = "not in profile";
        if (prune) removals.push(target);
      }
    }
    if (Object.keys(copies).length) rows.push({ name, layer, source: "gemsforge-plugin", wanted: profile.layers.includes(layer), copies });
  }
  const known = new Set([...listed, ...Object.keys(PLUGIN_SKILLS.skills)]);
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
  const pluginCheckout = { root: source.root, found: source.found, skills: source.skills.map((s) => s.name), missing: source.missing, refused: source.refused, wanted: Object.entries(PLUGIN_SKILLS.skills).filter(([, l]) => profile.layers.includes(l)).map(([n]) => n) };
  return { profile, rows, skipped, writes, removals, pluginCheckout };
}

/** The guard hook's source in platform, and where it is installed on a computer (relative to the home folder). */
export const GUARD_SOURCE = "scripts/hooks/guard.mjs";
export const GUARD_TARGET = ".gemsforge/hooks/guard.mjs";
/** User-level settings files this script merges into, relative to the home folder. */
export const CLAUDE_SETTINGS = ".claude/settings.json";
export const CODEX_HOOKS = ".codex/hooks.json";
export const CODEX_CONFIG = ".codex/config.toml";
export const CODEX_RULES = ".codex/rules/gemsforge.rules";

/** Secret files: reading or editing them asks first (owner, 19 Dec 2026). Claude Code permission rule paths. */
export const SECRET_PATHS = ["//**/.env*", "~/.ssh/**", "~/.aws/**", "~/.codex/auth.json", "//**/*.pem", "//**/*.key"];
export const ASK_RULES = SECRET_PATHS.flatMap((p) => [`Read(${p})`, `Edit(${p})`]);

/** The Codex permission profile: workspace writes as before, secret files closed to sandboxed commands. */
export const CODEX_PROFILE = "gemsforge";
const BLOCK_START = "# >>> GemsForge boundary (managed by workspace-sync from GemsForge/platform; edit it there)";
const BLOCK_END = "# <<< GemsForge boundary";
export const CODEX_PROFILE_BLOCK = [
  BLOCK_START,
  `[permissions.${CODEX_PROFILE}]`,
  'extends = ":workspace"',
  "",
  `[permissions.${CODEX_PROFILE}.filesystem]`,
  '"~/.ssh" = "deny"',
  '"~/.aws" = "deny"',
  '"~/.codex/auth.json" = "deny"',
  "",
  `[permissions.${CODEX_PROFILE}.filesystem.":workspace_roots"]`,
  "# Read-only as in :workspace, so a sandboxed command can't plant git hooks or tool config.",
  '".git" = "read"',
  '".codex" = "read"',
  '".agents" = "read"',
  '"**/.env" = "deny"',
  '"**/.env.*" = "deny"',
  '"**/*.pem" = "deny"',
  '"**/*.key" = "deny"',
  BLOCK_END,
].join("\n");

/** Codex rules: publishing commands ask first. Prefixes only, so every such command asks. */
export const CODEX_RULES_TEXT = [
  "# Managed by GemsForge/platform (workspace-sync, #214). Edit it there.",
  ...[["gh", "repo", "create"], ["gh", "repo", "edit"], ["gh", "gist", "create"]].map(
    (p) => `prefix_rule(pattern=${JSON.stringify(p).replaceAll(",", ", ")}, decision="prompt", justification="Publishing asks the owner first (GemsForge boundary)")`,
  ),
  "",
].join("\n");

/**
 * Where each line of a TOML file starts: clean (a top-level key or a table header can begin there), or inside a
 * multi-line string or array. Enough to find top-level keys and headers safely; not a full parser.
 */
export function tomlLines(text) {
  const lines = text.split("\n");
  const clean = [];
  let multi = null; // the closing quotes while inside a multi-line string
  let depth = 0; // open [ and { inside a value
  for (const line of lines) {
    clean.push(!multi && depth === 0);
    const header = !multi && depth === 0 && /^\s*\[/.test(line);
    for (let i = 0; i < line.length; i++) {
      if (multi) {
        if (line.startsWith(multi, i)) {
          i += 2;
          multi = null;
        } else if (multi === '"""' && line[i] === "\\") i++;
        continue;
      }
      const c = line[i];
      if (c === "#") break;
      if (line.startsWith('"""', i) || line.startsWith("'''", i)) {
        multi = line.slice(i, i + 3);
        i += 2;
      } else if (c === '"' || c === "'") {
        for (i++; i < line.length && line[i] !== c; i++) if (c === '"' && line[i] === "\\") i++;
      } else if (!header && (c === "[" || c === "{")) depth++;
      else if (!header && (c === "]" || c === "}")) depth = Math.max(0, depth - 1);
    }
  }
  return { lines, clean };
}

/**
 * Codex config.toml with the boundary: the managed profile block (replaced or appended) and `default_permissions` in
 * place of `sandbox_mode = "workspace-write"`. Returns { text, status, note }: status current, missing, outdated or
 * "left alone". The owner's choice is left alone and reported: another sandbox mode, another default profile, no
 * sandbox mode at all, or a gemsforge table of their own outside the block.
 */
export function mergeCodexConfig(text) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const { lines, clean } = tomlLines(text.replace(/\r\n/g, "\n"));
  const firstTable = lines.findIndex((l, i) => clean[i] && /^\s*\[/.test(l));
  const top = firstTable === -1 ? lines.length : firstTable;
  const keyAt = (key) => lines.slice(0, top).findIndex((l, i) => clean[i] && new RegExp(`^\\s*${key}\\s*=`).test(l));
  const value = (i) => {
    const m = /=\s*(?:"([^"]*)"|'([^']*)')/.exec(lines[i]);
    return m ? (m[1] ?? m[2]) : undefined;
  };
  const leave = (note) => ({ text, status: "left alone", note });
  const startAt = lines.indexOf(BLOCK_START);
  const endAt = lines.indexOf(BLOCK_END);
  const header = new RegExp(`^\\s*\\[\\s*permissions\\.${CODEX_PROFILE}\\b`);
  if (lines.some((l, i) => clean[i] && header.test(l) && !(i > startAt && i < endAt))) {
    return leave(`a [permissions.${CODEX_PROFILE}] table of yours is outside the managed block`);
  }
  const sandbox = keyAt("sandbox_mode");
  const perms = keyAt("default_permissions");
  if (perms !== -1 && value(perms) !== CODEX_PROFILE) return leave(`default_permissions is ${value(perms) ?? "set"}`);
  if (sandbox !== -1 && value(sandbox) !== "workspace-write") return leave(`sandbox_mode is ${value(sandbox) ?? "set"}`);
  if (sandbox === -1 && perms === -1) return leave('no sandbox_mode; set sandbox_mode = "workspace-write" to use the boundary');
  const out = [...lines];
  let note = "";
  if (sandbox !== -1) {
    const comment = /\s+#.*$/.exec(lines[sandbox].replace(/=\s*("[^"]*"|'[^']*')/, "="))?.[0] ?? "";
    note = `replaces \`${lines[sandbox].slice(0, lines[sandbox].length - comment.length).trim()}\``;
    if (perms === -1) out[sandbox] = `default_permissions = "${CODEX_PROFILE}"${comment}`;
    else out.splice(sandbox, 1);
  }
  let body = out.join("\n");
  const start = body.indexOf(BLOCK_START);
  const end = body.indexOf(BLOCK_END);
  if (start !== -1 && end > start) body = body.slice(0, start) + CODEX_PROFILE_BLOCK + body.slice(end + BLOCK_END.length);
  else body = `${body.replace(/\n*$/, "")}${body.trim() ? "\n\n" : ""}${CODEX_PROFILE_BLOCK}\n`;
  body = body.replace(/\n/g, eol);
  return { text: body, status: body === text ? "current" : text.includes(BLOCK_START) || perms !== -1 ? "outdated" : "missing", note };
}

/** The guard script as installed, with a managed note after the shebang. */
export function installedGuard(root = platformRoot) {
  const text = readFileSync(join(root, GUARD_SOURCE), "utf8");
  return text.replace(/^(#!.*\n)/, `$1// Managed by GemsForge/platform (${GUARD_SOURCE}). Edit it there; workspace-sync installs it.\n`);
}

/** A hook command that runs the guard: Claude Code runs it directly, Codex only while its SHA-256 matches. */
export const guardCommand = (tool, path, sha256) => (tool === "codex" ? `${codexHookCheck(sha256)} ${JSON.stringify(path)} --codex` : `node ${JSON.stringify(path)}`);
const isGuardHook = (h) => /\.gemsforge[\\/]hooks[\\/]guard\.mjs/.test(String(h?.command ?? ""));
/** Hook entries without the guard; another command in the same entry is kept. */
const withoutGuard = (entries) =>
  (Array.isArray(entries) ? entries : []).flatMap((entry) => {
    const all = Array.isArray(entry?.hooks) ? entry.hooks : [];
    const others = all.filter((h) => !isGuardHook(h));
    if (others.length === all.length) return [entry];
    return others.length ? [{ ...entry, hooks: others }] : [];
  });
/** The guard entries in a settings object, or undefined when there are none. */
const guardEntry = (config) => {
  const found = (Array.isArray(config?.hooks?.PreToolUse) ? config.hooks.PreToolUse : []).filter((e) => (e?.hooks ?? []).some(isGuardHook));
  return found.length ? found : undefined;
};

/**
 * The managed pieces of each user-level settings file: what each adds and how to find it again. Each piece's `apply`
 * returns the config with the piece in place (other keys and entries kept); `get` returns the piece as it stands.
 */
function settingsPieces(home, root) {
  const guardPath = join(home, GUARD_TARGET);
  const sha = scriptHash(installedGuard(root));
  const guard = (tool) => ({
    item: "guard hook",
    get: guardEntry,
    apply: (config) => {
      const hooks = config.hooks && typeof config.hooks === "object" ? config.hooks : {};
      const run = [{ type: "command", command: guardCommand(tool, guardPath, sha), timeout: 10 }];
      // Claude Code also runs it on email and Drive sharing tools (#214); Codex hooks can only deny, so there it's shell only.
      const entries = tool === "claude" ? [{ matcher: "Bash", hooks: run }, { matcher: TOOL_MATCHER, hooks: run }] : [{ matcher: "Bash", hooks: run }];
      return { ...config, hooks: { ...hooks, PreToolUse: [...withoutGuard(hooks.PreToolUse), ...entries] } };
    },
  });
  const ask = {
    item: "secret files ask first",
    get: (config) => {
      const have = new Set(Array.isArray(config?.permissions?.ask) ? config.permissions.ask : []);
      const present = ASK_RULES.filter((r) => have.has(r));
      return present.length ? present : undefined;
    },
    apply: (config) => {
      const permissions = config.permissions && typeof config.permissions === "object" ? config.permissions : {};
      const existing = Array.isArray(permissions.ask) ? permissions.ask : [];
      return { ...config, permissions: { ...permissions, ask: [...existing, ...ASK_RULES.filter((r) => !existing.includes(r))] } };
    },
  };
  return [
    { file: CLAUDE_SETTINGS, pieces: [guard("claude"), ask] },
    { file: CODEX_HOOKS, pieces: [guard("codex")] },
  ];
}

/**
 * Works out the user-level settings writes: the guard script, then each settings file's managed pieces.
 * Returns { rows: [{ file, item, status }], writes }. Statuses: current, missing, outdated, unreadable (not valid JSON:
 * reported, never written).
 */
export function planSettings({ home = homedir(), root = platformRoot, selfEmails } = {}) {
  const rows = [];
  const writes = [];
  const script = installedGuard(root);
  const scriptPath = join(home, GUARD_TARGET);
  const current = existsSync(scriptPath) ? readFileSync(scriptPath, "utf8") : null;
  rows.push({ file: `~/${GUARD_TARGET}`, item: "guard script", status: current === null ? "missing" : current === script ? "current" : "outdated" });
  if (current !== script) writes.push({ path: scriptPath, content: script });
  for (const { file, pieces } of settingsPieces(home, root)) {
    const path = join(home, file);
    const text = existsSync(path) ? readFileSync(path, "utf8") : "";
    let config;
    try {
      config = text.trim() ? JSON.parse(text) : {};
      if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error("not an object");
    } catch {
      for (const { item } of pieces) rows.push({ file: `~/${file}`, item, status: "unreadable" });
      continue;
    }
    let next = config;
    let changed = false;
    for (const { item, get, apply } of pieces) {
      const before = get(next);
      next = apply(next);
      const same = JSON.stringify(before) === JSON.stringify(get(next));
      rows.push({ file: `~/${file}`, item, status: before === undefined ? "missing" : same ? "current" : "outdated" });
      changed ||= !same;
    }
    if (changed) writes.push({ path, content: `${JSON.stringify(next, null, 2)}\n` });
  }
  // Codex: the permission profile in config.toml, and the publishing rules file.
  const configPath = join(home, CODEX_CONFIG);
  const toml = existsSync(configPath) ? readFileSync(configPath, "utf8") : "";
  const merged = mergeCodexConfig(toml);
  rows.push({ file: `~/${CODEX_CONFIG}`, item: "secret files profile", status: merged.status, ...(merged.note ? { note: merged.note } : {}) });
  if (merged.text !== toml) writes.push({ path: configPath, content: merged.text });
  const rulesPath = join(home, CODEX_RULES);
  const rules = existsSync(rulesPath) ? readFileSync(rulesPath, "utf8") : null;
  rows.push({ file: `~/${CODEX_RULES}`, item: "publishing asks first", status: rules === null ? "missing" : rules === CODEX_RULES_TEXT ? "current" : "outdated" });
  if (rules !== CODEX_RULES_TEXT) writes.push({ path: rulesPath, content: CODEX_RULES_TEXT });
  // The owner's own addresses: email only to them sends without a prompt.
  const saved = readMachine(home)?.selfEmails;
  const wanted = selfEmails ?? saved;
  rows.push({ file: `~/${MACHINE_FILE}`, item: "owner's email addresses", status: !wanted?.length ? "not set (all email asks)" : JSON.stringify(wanted) === JSON.stringify(saved) ? "current" : "missing", count: wanted?.length ?? 0 });
  return { rows, writes };
}

/** Runs planSync and, unless dryRun, writes the copies, applies removals and saves the machine profile. */
export function sync({ home = homedir(), profileName, root = platformRoot, dryRun = true, prune = false, force = false, plugins, selfEmails, pluginRoot } = {}) {
  const machine = readMachine(home);
  const name = profileName ?? machine?.profile;
  if (!name) throw new Error("No machine profile yet. Run again with --profile personal or --profile work.");
  const profile = readProfile(name, root);
  // A given checkout must be one: a typo is never saved.
  if (pluginRoot !== undefined && (String(pluginRoot).startsWith("-") || !pluginSource(resolve(pluginRoot)).found)) {
    throw new Error(`No gemsforge-plugin checkout at ${pluginRoot} (it needs skills/ and a .claude-plugin/plugin.json named "${PLUGIN_SKILLS.plugin}"); nothing was changed.`);
  }
  const skills = planSync({ home, profile, root, prune, force, ...(plugins ? { plugins } : {}), ...(pluginRoot ? { pluginRoot: resolve(pluginRoot) } : {}) });
  // The owner's addresses: all must read cleanly, or nothing changes (the saved list stays). Values are never echoed.
  let emails;
  if (selfEmails) {
    const given = selfEmails.map((e) => String(e).trim()).filter(Boolean);
    const parsed = given.map(parseAddress);
    const bad = parsed.filter((a) => !a).length;
    if (!given.length) throw new Error("No addresses were given to --self-email; nothing was changed.");
    if (bad) throw new Error(`${bad} address${bad === 1 ? "" : "es"} given to --self-email ${bad === 1 ? "isn't" : "aren't"} valid; nothing was changed. Give plain addresses, comma-separated.`);
    emails = [...new Set(parsed)];
  }
  const settings = planSettings({ home, root, selfEmails: emails });
  const result = { ...skills, settings: settings.rows, writes: [...skills.writes, ...settings.writes] };
  if (dryRun) return { ...result, dryRun, prune };
  for (const { path, content } of result.writes) {
    mkdirSync(dirname(path), { recursive: true });
    if (!existsSync(path) || readFileSync(path, "utf8") !== content) writeFileSync(path, content);
  }
  for (const path of result.removals) {
    if (isDir(path)) rmSync(path, { recursive: true });
    else if (existsSync(path)) unlinkSync(path);
  }
  const next = { ...machine, profile: name, platform: root, ...(emails ? { selfEmails: emails } : {}), ...(pluginRoot ? { pluginRoot: resolve(pluginRoot) } : {}) };
  if (JSON.stringify(next) !== JSON.stringify(machine)) {
    mkdirSync(join(home, dirname(MACHINE_FILE)), { recursive: true });
    writeFileSync(join(home, MACHINE_FILE), `${JSON.stringify(next, null, 2)}\n`);
  }
  return { ...result, dryRun, prune };
}

/** A short Markdown report: one row per skill, then a summary line. */
export function report({ profile, rows, skipped = [], settings = [], writes, removals, dryRun, prune = false, pluginCheckout }) {
  const lines = [
    `**Profile:** ${profile.name} (${profile.layers.join(", ")}) · ${dryRun ? "dry run, nothing written" : "written"}`,
    "",
    `| Skill | Layer | ~/${USER_SKILL_DIRS[0]} | ~/${USER_SKILL_DIRS[1]} |`,
    "|---|---|---|---|",
  ];
  for (const r of rows) {
    const name = r.source === "local" ? `${r.name} (this computer only)` : r.source === "gemsforge-plugin" ? `${r.name} (from gemsforge-plugin)` : r.name;
    lines.push(`| ${name} | ${r.layer} | ${USER_SKILL_DIRS.map((d) => r.copies[d] ?? "-").join(" | ")} |`);
  }
  const count = (s) => rows.reduce((n, r) => n + Object.values(r.copies).filter((v) => v === s).length, 0);
  lines.push("", `**Summary:** ${count("no source") ? `${count("no source")} kept with no source, ` : ""}${count("missing")} missing, ${count("outdated")} outdated, ${count("yours")} yours, ${count("yours, also in plugin")} yours and also in a plugin (remove by hand), ${count("via plugin")} via plugin, ${count("duplicate of plugin")} duplicate of plugin, ${count("not in profile")} not in profile, ${count("retired")} retired.`);
  if (skipped.length) lines.push(`**Left out by this profile:** ${skipped.length} skill(s).`);
  if (pluginCheckout && !pluginCheckout.found && pluginCheckout.wanted.length) {
    lines.push(`**gemsforge-plugin:** no checkout at ${pluginCheckout.root}, so ${pluginCheckout.wanted.length} plugin skill(s) for Codex were skipped. Clone ${PLUGIN_SKILLS.repo} there, or pass --plugin-root.`);
  }
  if (pluginCheckout?.missing?.length) lines.push(`**gemsforge-plugin:** the checkout has no ${pluginCheckout.missing.join(", ")}; pull it, or remove the name from PLUGIN_SKILLS.`);
  if (pluginCheckout?.refused?.length) lines.push(`**gemsforge-plugin:** skipped ${pluginCheckout.refused.join(", ")}: a skill folder, or skills/ itself, is or holds a link.`);
  if (settings.length) {
    lines.push("", "| Setting | File | Status |", "|---|---|---|");
    for (const r of settings) lines.push(`| ${r.item}${r.count ? ` (${r.count})` : ""} | ${r.file} | ${r.status}${r.note ? `: ${r.note}` : ""} |`);
    lines.push("");
    if (settings.some((r) => r.status === "unreadable")) lines.push("**Fix first:** a settings file isn't valid JSON, so it was left alone.");
  }
  if (dryRun && (writes.length || removals.length || settings.some((r) => ["missing", "outdated"].includes(r.status)))) lines.push("**Next:** run again with `--write` to apply.");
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
    // The hourly job (#298): set it up, take it away, or be it.
    if (["--schedule", "--unschedule", "--scheduled-run"].some((f) => args.includes(f))) {
      const home = valueOf("--home") ?? homedir();
      if (args.includes("--scheduled-run")) {
        const { ok, line } = job.scheduledRun({ home, root: platformRoot });
        console.log(line);
        process.exit(ok ? 0 : 1);
      }
      if (args.includes("--unschedule")) {
        const { path, wasLoaded, removed } = job.unschedule({ home });
        console.log(wasLoaded || removed ? `**Unscheduled:** ${job.LABEL} ${wasLoaded ? "booted out" : "wasn't loaded"}; ${removed ? `removed ${path}` : "no plist to remove"}.` : `**Nothing to unschedule:** ${job.LABEL} wasn't loaded and ${path} doesn't exist.`);
        process.exit(0);
      }
      const done = job.schedule({ every: valueOf("--schedule"), home, root: platformRoot });
      console.log([
        `**Scheduled:** ${done.label} runs every ${done.interval / 60} minutes and once now (${done.replaced ? "replaced the earlier job" : "new job"}).`,
        `**Plist:** ${done.path}`,
        `**Each run:** pulls ${job.BRANCH} into ${done.platform} (fast-forward only), then runs its workspace-sync --write with node ${done.node}.`,
        `**Log:** ${done.log} (one line per run). Check it with: launchctl print ${done.domain}/${done.label}`,
      ].join("\n"));
      process.exit(0);
    }
    let selfEmails = valueOf("--self-email")?.split(",");
    // Asked once, in a terminal, on --write: never printed back, never in the repository.
    if (!selfEmails && args.includes("--write") && process.stdin.isTTY && !readMachine(valueOf("--home") ?? homedir())?.selfEmails) {
      const { createInterface } = await import("node:readline/promises");
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      const answer = await rl.question("Your own email addresses, comma-separated (email only to them sends without asking; blank to skip): ");
      rl.close();
      if (answer.trim()) selfEmails = answer.split(",");
    }
    const result = sync({
      selfEmails,
      home: valueOf("--home") ?? homedir(),
      profileName: valueOf("--profile"),
      dryRun: !args.includes("--write"),
      prune: args.includes("--prune"),
      force: args.includes("--force"),
      pluginRoot: valueOf("--plugin-root"),
    });
    if (args.includes("--json")) {
      const { profile, rows, skipped, settings, dryRun, writes, removals, pluginCheckout } = result;
      console.log(JSON.stringify({ profile, rows, skipped: skipped.length, settings, dryRun, writes: writes.length, removals: removals.length, pluginCheckout }, null, 2));
    } else console.log(report(result));
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
}
