#!/usr/bin/env node
/**
 * workspace-doctor facts: audits this computer against the 11-slot schema in GemsForge/platform
 * standards/ai-workspace.md and prints a table rated by slot (#201). Read-only: it never writes, moves or deletes a file.
 *
 * Usage: node doctor.mjs [--json] [--platform <platform checkout>] [--home <folder>]
 *
 * - Rates the slots it can measure (2, 3, 5, 6, 11) good, weak or empty, and marks the others "judge" for the agent.
 * - Reads the machine profile and the platform checkout from ~/.gemsforge/machine.json (written by workspace-sync).
 * - Reports names only: connector, hook and plugin names, never their settings, tokens or file contents.
 * - Counts plugins wherever each tool loads them (the Claude desktop app's plugin folders, Claude Code's settings and
 *   installed plugins, Codex's config), and the skills inside them, apart from loose user skills.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Skill folders each tool reads at user level; ~/.codex/skills is Codex's older location. */
export const SKILL_HOMES = { claude: ".claude/skills", codex: ".agents/skills", legacy: ".codex/skills" };

/** The 11 slots, used when no platform checkout is found to read them from. */
const FALLBACK_SLOTS = [
  "Purpose", "Standing rules", "Procedures", "Access", "Boundary", "Guardrails",
  "Roles and review", "Multi-stage work", "Unattended work", "Records and memory", "Sync and live copy",
].map((name, i) => ({ n: i + 1, name, check: "" }));

const read = (path) => (existsSync(path) ? readFileSync(path, "utf8") : null);
const json = (path) => {
  try {
    return JSON.parse(read(path) ?? "null");
  } catch {
    return null;
  }
};
const isDir = (p) => existsSync(p) && statSync(p).isDirectory();
const lines = (text) => (text == null ? 0 : text.trimEnd().split("\n").length);

/** Reads the slot table (number, name, check) from standards/ai-workspace.md, so the schema has one copy. */
export function readSlots(platform) {
  const text = platform ? read(join(platform, "standards/ai-workspace.md")) : null;
  const slots = [...(text ?? "").matchAll(/^\| \*\*(\d+)\. ([^*]+)\*\* \|[^|]*\|[^|]*\| ([^|]+) \|$/gm)].map((m) => ({
    n: Number(m[1]),
    name: m[2].trim(),
    check: m[3].trim(),
  }));
  return slots.length === 11 ? slots : FALLBACK_SLOTS;
}

/** Lists user-level skills in one folder: name → SKILL.md text. */
function skillsIn(dir) {
  if (!isDir(dir)) return new Map();
  return new Map(
    readdirSync(dir)
      .filter((n) => existsSync(join(dir, n, "SKILL.md")))
      .sort()
      .map((n) => [n, readFileSync(join(dir, n, "SKILL.md"), "utf8")]),
  );
}

const hasDescription = (text) => /^description:[ \t]*\S/m.test(/^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? "");
/**
 * Names under a TOML prefix, such as `[mcp_servers.notion]`, `[ mcp_servers."my server" ]` or a dotted key
 * `mcp_servers.notion.url = ...` → notion. Sub-tables count once.
 */
const tomlTables = (toml, prefix) => {
  const name = `("[^"]+"|[A-Za-z0-9_-]+)`;
  const header = new RegExp(`^\\s*\\[\\s*${prefix}\\s*\\.\\s*${name}`, "gm");
  const dotted = new RegExp(`^\\s*${prefix}\\s*\\.\\s*${name}\\s*\\.`, "gm");
  const all = [...(toml ?? "").matchAll(header), ...(toml ?? "").matchAll(dotted)].map((m) => m[1].replaceAll('"', ""));
  return [...new Set(all)];
};
/** A top-level TOML string value, without quotes or a trailing comment; only `allowed` values are returned, never free text. */
const tomlKey = (toml, key, allowed) => {
  const value = new RegExp(`^\\s*${key}\\s*=\\s*"?([A-Za-z0-9_-]+)`, "m").exec(toml ?? "")?.[1] ?? null;
  return value && allowed.includes(value) ? value : value ? "other" : null;
};
const CODEX_SANDBOX = ["read-only", "workspace-write", "danger-full-access"];
const CODEX_APPROVAL = ["untrusted", "on-failure", "on-request", "never"];
const CLAUDE_MODES = ["default", "acceptEdits", "plan", "auto", "dontAsk", "bypassPermissions"];
const hookEvents = (config) => Object.keys(config?.hooks ?? {}).filter((k) => (config.hooks[k] ?? []).length);
const subdirs = (dir) => (isDir(dir) ? readdirSync(dir).filter((n) => isDir(join(dir, n))).sort() : []);

/** Where the Claude desktop app keeps its data under a home folder: macOS, Windows, Linux. */
export const CLAUDE_APP_DIRS = ["Library/Application Support/Claude", "AppData/Roaming/Claude", ".config/Claude"];

/** Skill names in `<dir>/skills/<name>/SKILL.md`, or in the newest version folder below `dir` that has them. */
function pluginSkills(dir) {
  const direct = subdirs(join(dir, "skills")).filter((n) => existsSync(join(dir, "skills", n, "SKILL.md")));
  if (direct.length || !isDir(dir)) return direct;
  const versions = subdirs(dir).filter((v) => isDir(join(dir, v, "skills")));
  const newest = versions.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).at(-1);
  return newest ? pluginSkills(join(dir, newest)) : [];
}

/** Adds one plugin to a name → { sources, skills } map. */
function addPlugin(map, name, source, skills) {
  if (!name) return;
  const entry = map.get(name) ?? { name, sources: new Set(), skills: new Set() };
  entry.sources.add(source);
  for (const s of skills) entry.skills.add(s);
  map.set(name, entry);
}

const pluginList = (map) =>
  [...map.values()]
    .map((p) => ({ name: p.name, sources: [...p.sources].sort(), skills: [...p.skills].sort() }))
    .sort((a, b) => a.name.localeCompare(b.name));

/** Runs one plugin source; a source that can't be read is noted by name instead of stopping the report. */
function tryRead(unread, label, fn) {
  try {
    fn();
  } catch {
    unread.push(label);
  }
}

/**
 * Claude Code plugins, from every place they load: the desktop app's installed plugins and built-in Anthropic skills for
 * the account it loads (the one whose manifest changed last; other account folders are stale), plugins enabled in
 * ~/.claude/settings.json, and installed plugins in ~/.claude/plugins that settings don't turn off.
 * Returns { plugins, unread }: `unread` names sources that couldn't be read.
 */
export function claudePlugins(home, settings = {}) {
  const map = new Map();
  const unread = [];
  for (const app of CLAUDE_APP_DIRS) {
    const sessions = join(home, app, "local-agent-mode-sessions");
    tryRead(unread, "Claude desktop app plugins", () => {
      const accounts = [];
      for (const account of subdirs(sessions).filter((n) => n !== "skills-plugin")) {
        for (const org of subdirs(join(sessions, account))) {
          const rpm = join(sessions, account, org, "rpm");
          if (!isDir(rpm)) continue;
          const manifest = json(join(rpm, "manifest.json"));
          const entries = Array.isArray(manifest?.plugins) ? manifest.plugins.filter((p) => typeof p?.id === "string") : null;
          accounts.push({ account, org, rpm, entries, updated: Number(manifest?.lastUpdated) || 0 });
        }
      }
      // The app loads one account: take the most recently updated manifest.
      const current = accounts.sort((a, b) => b.updated - a.updated)[0];
      if (!current) return;
      const listed = current.entries ? new Map(current.entries.map((p) => [p.id, p.displayName])) : null;
      for (const id of subdirs(current.rpm).filter((n) => n.startsWith("plugin_"))) {
        if (listed && !listed.has(id)) continue; // a leftover folder the app no longer lists
        const name = json(join(current.rpm, id, ".claude-plugin/plugin.json"))?.name || listed?.get(id);
        addPlugin(map, typeof name === "string" ? name : null, "desktop app", pluginSkills(join(current.rpm, id)));
      }
      // Built-in skills sit under skills-plugin/<org>/<account>.
      const builtIn = join(sessions, "skills-plugin", current.org, current.account);
      if (isDir(builtIn)) addPlugin(map, json(join(builtIn, ".claude-plugin/plugin.json"))?.name, "desktop app", pluginSkills(builtIn));
    });
  }
  tryRead(unread, "~/.claude/plugins", () => {
    const plugins = join(home, ".claude/plugins");
    const installedRaw = json(join(plugins, "installed_plugins.json"))?.plugins;
    const installed = installedRaw && typeof installedRaw === "object" ? installedRaw : {};
    const flags = settings.enabledPlugins && typeof settings.enabledPlugins === "object" ? settings.enabledPlugins : {};
    const enabled = Object.keys(flags).filter((k) => flags[k] === true);
    const keys = [...enabled.map((k) => [k, "settings"]), ...Object.keys(installed).filter((k) => flags[k] !== false).map((k) => [k, "installed"])];
    for (const [key, source] of keys) {
      const [name, market] = key.split("@");
      const paths = [].concat(installed[key] ?? []).map((i) => i?.installPath).filter((p) => typeof p === "string");
      const skills = paths.length ? paths.flatMap(pluginSkills) : pluginSkills(join(plugins, "cache", market ?? "", name));
      addPlugin(map, name, source, skills);
    }
  });
  return { plugins: pluginList(map), unread };
}

/** Codex plugins turned on in ~/.codex/config.toml (`[plugins."name@market"]`, not `enabled = false`), with their skills. */
export function codexPlugins(home, toml) {
  const map = new Map();
  const text = toml ?? "";
  const header = /^\s*\[\s*plugins\s*\.\s*("[^"]+"|[A-Za-z0-9_@.-]+?)\s*\][^\n]*\n?/gm;
  const heads = [...text.matchAll(header)];
  heads.forEach((m, i) => {
    const body = text.slice(m.index + m[0].length, heads[i + 1]?.index ?? text.length).split(/^\s*\[/m)[0];
    if (/^\s*enabled\s*=\s*false/m.test(body)) return;
    const [name, market] = m[1].replaceAll('"', "").split("@");
    addPlugin(map, name, "config", pluginSkills(join(home, ".codex/plugins/cache", market ?? "", name)));
  });
  // Inline form: [plugins] then "name@market" = { enabled = true }
  const table = /^\s*\[\s*plugins\s*\][^\n]*\n((?:(?!\s*\[).*\n?)*)/m.exec(text)?.[1] ?? "";
  for (const m of table.matchAll(/^\s*("[^"]+"|[A-Za-z0-9_@.-]+)\s*=\s*\{([^}]*)\}/gm)) {
    if (/enabled\s*=\s*false/.test(m[2])) continue;
    const [name, market] = m[1].replaceAll('"', "").split("@");
    addPlugin(map, name, "config", pluginSkills(join(home, ".codex/plugins/cache", market ?? "", name)));
  }
  return pluginList(map);
}

/** Gathers every fact the doctor needs. Read-only. */
export async function gather({ home = homedir(), platform } = {}) {
  const machine = json(join(home, ".gemsforge/machine.json"));
  const root = platform ?? machine?.platform ?? null;
  const platformOk = Boolean(root && existsSync(join(root, "scripts/workspace-sync.mjs")));

  const claudeSettings = json(join(home, ".claude/settings.json")) ?? {};
  const codexToml = read(join(home, ".codex/config.toml"));
  const claudeFound = claudePlugins(home, claudeSettings);
  const plugins = { claude: claudeFound.plugins, codex: codexPlugins(home, codexToml) };
  /** Skill name → the plugins that carry it, for one tool. */
  const fromPlugins = (list) => {
    const m = new Map();
    for (const p of list) for (const s of p.skills) m.set(s, [...(m.get(s) ?? []), p.name]);
    return m;
  };
  const pluginSkillsBy = { claude: fromPlugins(plugins.claude), codex: fromPlugins(plugins.codex) };

  const skills = Object.fromEntries(Object.entries(SKILL_HOMES).map(([k, d]) => [k, skillsIn(join(home, d))]));
  const names = [...new Set([...skills.claude.keys(), ...skills.codex.keys()])].sort();
  // A loose skill is missing from the other tool only if that tool has it in no form: loose, older folder or plugin.
  const inCodex = (n) => skills.codex.has(n) || skills.legacy.has(n) || pluginSkillsBy.codex.has(n);
  const inClaude = (n) => skills.claude.has(n) || pluginSkillsBy.claude.has(n);
  const onlyClaude = names.filter((n) => skills.claude.has(n) && !inCodex(n));
  const onlyCodex = names.filter((n) => skills.codex.has(n) && !inClaude(n));
  const drift = names.filter((n) => skills.claude.has(n) && skills.codex.has(n) && skills.claude.get(n) !== skills.codex.get(n));
  const noDescription = names.filter((n) => !hasDescription(skills.claude.get(n) ?? skills.codex.get(n)));
  // The same skill loose and inside a plugin of the same tool: two copies, one wins.
  const alsoInPlugin = [
    ...[...skills.claude.keys()].filter((n) => pluginSkillsBy.claude.has(n)).map((n) => `${n} (Claude Code: ~/.claude/skills and plugin ${pluginSkillsBy.claude.get(n).join(", ")})`),
    ...[...skills.codex.keys()].filter((n) => pluginSkillsBy.codex.has(n)).map((n) => `${n} (Codex: ~/.agents/skills and plugin ${pluginSkillsBy.codex.get(n).join(", ")})`),
  ];
  // Where each skill comes from in each tool, for --json.
  const allNames = [...new Set([...names, ...skills.legacy.keys(), ...pluginSkillsBy.claude.keys(), ...pluginSkillsBy.codex.keys()])].sort();
  const sources = Object.fromEntries(
    allNames.map((n) => [
      n,
      {
        claude: [skills.claude.has(n) && "~/.claude/skills", ...(pluginSkillsBy.claude.get(n) ?? []).map((p) => `plugin ${p}`)].filter(Boolean),
        codex: [skills.codex.has(n) && "~/.agents/skills", skills.legacy.has(n) && "~/.codex/skills", ...(pluginSkillsBy.codex.get(n) ?? []).map((p) => `plugin ${p}`)].filter(Boolean),
      },
    ]),
  );
  const pluginOnlyClaude = [...pluginSkillsBy.claude.keys()].filter((n) => !inCodex(n)).sort();
  const codexHooks = json(join(home, ".codex/hooks.json"));
  const claudeUser = json(join(home, ".claude.json")) ?? {};

  let sync = null;
  if (platformOk && machine?.profile) {
    try {
      const mod = await import(pathToFileURL(join(root, "scripts/workspace-sync.mjs")).href);
      const plan = mod.planSync({ home, profile: mod.readProfile(machine.profile, root), root });
      const count = (s) => plan.rows.reduce((n, r) => n + Object.values(r.copies).filter((v) => v === s).length, 0);
      // Count hand-made copies only for skills this profile wants; a folder for a left-out skill is just the owner's own.
      const wantedCount = (s) => plan.rows.filter((r) => r.wanted).reduce((n, r) => n + Object.values(r.copies).filter((v) => v === s).length, 0);
      sync = { missing: count("missing"), outdated: count("outdated"), yours: wantedCount("yours"), notInProfile: count("not in profile"), retired: count("retired"), linked: count("linked"),
        // Hand-made copies of a platform skill: workspace-sync leaves them alone, so they can drift from the source.
        yoursNames: plan.rows.filter((r) => r.wanted && Object.values(r.copies).includes("yours")).map((r) => r.name) };
    } catch (error) {
      sync = { error: error.message };
    }
  }

  return {
    profile: machine?.profile ?? null,
    platform: platformOk ? root : null,
    slots: readSlots(platformOk ? root : null),
    rules: {
      claude: lines(read(join(home, ".claude/CLAUDE.md"))),
      codex: lines(read(join(home, ".codex/AGENTS.md"))),
    },
    skills: {
      claude: [...skills.claude.keys()],
      codex: [...skills.codex.keys()],
      legacy: [...skills.legacy.keys()],
      onlyClaude,
      onlyCodex,
      drift,
      noDescription,
      alsoInPlugin,
      plugin: { claude: pluginSkillsBy.claude.size, codex: pluginSkillsBy.codex.size },
      pluginOnlyClaude,
      sources,
    },
    sync,
    hooks: { claude: hookEvents(claudeSettings), codex: hookEvents(codexHooks) },
    permissions: {
      claude: {
        allow: claudeSettings.permissions?.allow?.length ?? 0,
        deny: claudeSettings.permissions?.deny?.length ?? 0,
        ask: claudeSettings.permissions?.ask?.length ?? 0,
        defaultMode: CLAUDE_MODES.includes(claudeSettings.permissions?.defaultMode) ? claudeSettings.permissions.defaultMode : claudeSettings.permissions?.defaultMode ? "other" : null,
      },
      codex: {
        approvalPolicy: tomlKey(codexToml, "approval_policy", CODEX_APPROVAL),
        sandboxMode: tomlKey(codexToml, "sandbox_mode", CODEX_SANDBOX),
        rules: isDir(join(home, ".codex/rules")) ? readdirSync(join(home, ".codex/rules")).length : 0,
      },
    },
    connectors: {
      // User servers, plus servers scoped to one project (named once each).
      claude: [...new Set([...Object.keys(claudeUser.mcpServers ?? {}), ...Object.values(claudeUser.projects ?? {}).flatMap((p) => Object.keys(p?.mcpServers ?? {}))])].sort(),
      codex: tomlTables(codexToml, "mcp_servers").sort(),
    },
    plugins,
    unread: claudeFound.unread,
  };
}

const list = (a) => (a.length ? a.join(", ") : "none");
/** "desktop app 23, settings 1": how many plugins each source gives. */
const pluginSources = (plugins) => {
  const n = {};
  for (const p of plugins) for (const s of p.sources) n[s] = (n[s] ?? 0) + 1;
  return Object.entries(n).map(([s, c]) => `${s} ${c}`).join(", ") || "none";
};

/** Rates each slot from the facts: good, weak, empty, or judge (the agent rates it with the slot's check). */
export function rate(f) {
  const r = (rating, found, next = "") => ({ rating, found, next });
  const ratings = {};
  const { rules, skills, sync, hooks, permissions: p } = f;

  ratings[2] =
    !rules.claude && !rules.codex
      ? r("empty", "No user rules file for either tool", "Add short personal rules, the same for both tools")
      : !rules.claude || !rules.codex
        ? r("weak", `Only ${rules.claude ? "Claude Code" : "Codex"} has a user rules file`, "Give both tools the same short rules")
        : Math.max(rules.claude, rules.codex) > 60
          ? r("weak", `Rules files are ${rules.claude} and ${rules.codex} lines`, "Move procedures into skills")
          : r("good", `Both tools have short rules (${rules.claude} and ${rules.codex} lines)`);

  const both = skills.claude.filter((n) => skills.codex.includes(n));
  const count = `Claude Code: ${skills.claude.length} in ~/.claude/skills + ${skills.plugin.claude} from ${f.plugins.claude.length} plugins; Codex: ${skills.codex.length} in ~/.agents/skills + ${skills.plugin.codex} from ${f.plugins.codex.length} plugins`;
  const note = skills.pluginOnlyClaude.length ? `. ${skills.pluginOnlyClaude.length} Claude Code plugin skills have no Codex copy (sources in --json)` : "";
  const skillGaps = [
    skills.onlyClaude.length && `only in Claude Code: ${list(skills.onlyClaude)}`,
    skills.onlyCodex.length && `only in Codex: ${list(skills.onlyCodex)}`,
    skills.drift.length && `different copies: ${list(skills.drift)}`,
    skills.noDescription.length && `no description: ${list(skills.noDescription)}`,
    skills.legacy.length && `in the older ~/.codex/skills: ${list(skills.legacy)}`,
    skills.alsoInPlugin.length && `also in a plugin: ${list(skills.alsoInPlugin)}`,
  ].filter(Boolean);
  const anySkills = skills.claude.length + skills.codex.length + skills.plugin.claude + skills.plugin.codex;
  ratings[3] = !anySkills
    ? r("empty", "No skills in either tool", "Run workspace-sync with --write")
    : skillGaps.length
      ? r("weak", `${count}. ${skillGaps.join("; ")}${note}`, "Move each loose skill into platform or local-skills and run workspace-sync; keep one copy of each duplicate")
      : r("good", `${count}; ${both.length} loose skills the same in both tools${note}`);

  ratings[4] = r(
    "judge",
    `Connectors: Claude Code ${list(f.connectors.claude)}; Codex ${list(f.connectors.codex)}. Plugins: Claude Code ${f.plugins.claude.length} (${pluginSources(f.plugins.claude)}), Codex ${f.plugins.codex.length} (names in --json)${f.unread?.length ? `. Couldn't read: ${list(f.unread)}` : ""}`,
    "Remove any connector no skill or task uses",
  );

  // A mode that skips every prompt, or a sandbox that is off, is no boundary whatever rules sit beside it.
  const claudeOpen = ["bypassPermissions", "dontAsk"].includes(p.claude.defaultMode);
  const codexOpen = p.codex.sandboxMode === "danger-full-access" || p.codex.approvalPolicy === "never";
  const claudeLimits = !claudeOpen && p.claude.deny + p.claude.ask > 0;
  const codexLimits = !codexOpen && Boolean(p.codex.sandboxMode || p.codex.approvalPolicy || p.codex.rules);
  const open = [claudeOpen && `Claude Code mode ${p.claude.defaultMode}`, codexOpen && `Codex ${p.codex.sandboxMode === "danger-full-access" ? "sandbox off" : "approvals never"}`].filter(Boolean);
  ratings[5] =
    claudeLimits && codexLimits
      ? r("good", `Claude Code: ${p.claude.deny} deny, ${p.claude.ask} ask; Codex: sandbox ${p.codex.sandboxMode ?? "default"}, approvals ${p.codex.approvalPolicy ?? "default"}, ${p.codex.rules} rules file(s)`)
      : claudeLimits || codexLimits || p.claude.allow || open.length
        ? r("weak", `Claude Code: ${p.claude.allow} allow, ${p.claude.deny} deny, ${p.claude.ask} ask; Codex: ${codexLimits ? "limits set" : "defaults only"}${open.length ? `; no boundary: ${open.join(", ")}` : ""}`, "Write the data boundary down and match both tools to it")
        : r("empty", "Both tools run on default permissions", "Write the data boundary down and set it in both tools");

  ratings[6] =
    hooks.claude.length && hooks.codex.length
      ? r("good", `Claude Code: ${list(hooks.claude)}; Codex: ${list(hooks.codex)}`)
      : hooks.claude.length || hooks.codex.length
        ? r("weak", `Hooks only in ${hooks.claude.length ? "Claude Code" : "Codex"}`, "Give each must-never an enforcer in both tools")
        : r("empty", "No user-level hooks (repository hooks are checked per repository)", "Name each must-never and its enforcer");

  if (!f.profile) ratings[11] = r("empty", "No machine profile", "Run workspace-sync with --profile personal or --profile work");
  else if (!f.platform) ratings[11] = r("weak", `Profile ${f.profile}, but no platform checkout found`, "Run workspace-sync --write from a platform checkout");
  else if (sync?.error) ratings[11] = r("weak", `Profile ${f.profile}; sync check failed: ${sync.error}`, "Pull platform and run workspace-sync");
  else {
    const gaps = sync.missing + sync.outdated + sync.notInProfile + sync.retired + sync.yours + skills.drift.length;
    const yours = sync.yoursNames.length ? ` (hand-made copies: ${list(sync.yoursNames)})` : "";
    ratings[11] = gaps
      ? r("weak", `Profile ${f.profile}: ${sync.missing} missing, ${sync.outdated} outdated, ${sync.yours} hand-made${yours}, ${sync.notInProfile} not in profile, ${sync.retired} retired, ${skills.drift.length} drifted`, "Run workspace-sync --write (--force replaces hand-made copies, --prune removes copies outside the profile)")
      : r("good", `Profile ${f.profile}: every skill current, no drift`);
  }

  return f.slots.map((s) => ({ ...s, ...(ratings[s.n] ?? r("judge", "", s.check ? `Check: ${s.check}` : "Rate it with its check in standards/ai-workspace.md")) }));
}

/** The report: one row per slot. */
export function table(f, rows) {
  const out = [
    `**Computer:** profile ${f.profile ?? "not set"} · platform ${f.platform ? "found" : "not found"} · read-only, nothing changed`,
    "",
    "| Slot | Rating | What was found | Next step |",
    "|---|---|---|---|",
  ];
  const cell = (t) => String(t || "-").replaceAll("|", "/");
  for (const s of rows) out.push(`| ${s.n}. ${s.name} | ${s.rating} | ${cell(s.found)} | ${cell(s.next)} |`);
  return out.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const valueOf = (flag) => {
    const i = args.indexOf(flag);
    return i === -1 ? undefined : args[i + 1];
  };
  const facts = await gather({ home: valueOf("--home") ?? homedir(), platform: valueOf("--platform") });
  const rows = rate(facts);
  console.log(args.includes("--json") ? JSON.stringify({ ...facts, ratings: rows }, null, 2) : table(facts, rows));
}
