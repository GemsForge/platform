#!/usr/bin/env node
/**
 * Install or update the GemsForge engine contract in a repository checkout.
 *
 * Usage: node scripts/install.mjs <repo-path> [--dry-run]
 *
 * Writes managed files only, and only when their content differs, so a second run changes nothing:
 * - AGENTS.md: the shared block between `gemsforge:agents-block` markers. Text outside the markers is kept.
 *   A new AGENTS.md gets a project section to fill in.
 * - CLAUDE.md: created as `@AGENTS.md`, an import that makes Claude Code load AGENTS.md, when missing or when it
 *   is still the old plain-text pointer (OLD_CLAUDE_POINTERS). Any other CLAUDE.md is the repository's own and is kept.
 * - .github/agents/*.agent.md: the shared roles, marked as managed. Retired roles (RETIRED_ROLES) that
 *   still carry the managed note are deleted; a file without the note is the repository's own and is kept.
 * - .claude/skills/<name>/ and .agents/skills/<name>/: the shared skills, marked as managed. Claude Code reads
 *   the first and Codex the second; both get the same files.
 *   Folders of retired skill names (RETIRED_SKILLS) that still carry the managed note are deleted, so a renamed skill
 *   doesn't stay under both names; a folder without the note is the repository's own and is kept.
 * - design/: the brief template and skeleton, created only when missing; never overwritten.
 * - .claude/settings.json: sets `attribution` so Claude Code adds no AI attribution, and adds the "Rules used"
 *   PostToolUse hook (decisions/0010). Other keys and other hooks are kept.
 * - .claude/hooks/rules-used.mjs: the hook script (source: scripts/hooks/rules-used.mjs), marked as managed without a version.
 * - .codex/hooks.json: the same hook for Codex, on shell (`Bash`) calls with `--agent Codex` (#138). Its command carries the
 *   script's SHA-256, so a changed script is not run until the owner approves the new hook (#152). Other hooks are kept.
 *
 * Run on GemsForge/platform itself (`node scripts/install.mjs .`), it writes only AGENTS.md, CLAUDE.md,
 * .claude/settings.json and .codex/hooks.json: the roles, skills and hook script are already in agents/roles/, skills/ and scripts/hooks/,
 * and the platform has no design/. Its settings point the hook at scripts/hooks/rules-used.mjs.
 *
 * It does not commit, push, or change repository settings. Review the diff and open a PR.
 *
 * For skills at user level on a computer (not in a repository), use scripts/workspace-sync.mjs, which reuses these helpers.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const platformRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
/** Where each agent tool discovers repository skills. */
const SKILL_DIRS = [".claude/skills", ".agents/skills"];
/**
 * CLAUDE.md content: an `@` import, so Claude Code loads AGENTS.md at session start. Claude Code reads only
 * CLAUDE.md when one exists, so a plain sentence pointing at AGENTS.md leaves the shared rules unloaded.
 */
const CLAUDE_POINTER = "@AGENTS.md\n";
/** Pointers earlier versions wrote; a CLAUDE.md that is exactly one of these is upgraded to CLAUDE_POINTER. */
const OLD_CLAUDE_POINTERS = ["See AGENTS.md."];

const START = "<!-- gemsforge:agents-block:start";
const END = "<!-- gemsforge:agents-block:end -->";

/** Reads the shared block and its version from agents/AGENTS-block.md. */
export function readBlock(root = platformRoot) {
  const block = readFileSync(join(root, "agents/AGENTS-block.md"), "utf8").trim();
  const version = /agents-block:start (v[0-9.]+)/.exec(block)?.[1];
  if (!block.startsWith(START) || !block.endsWith(END) || !version) {
    throw new Error("agents/AGENTS-block.md must start and end with the versioned markers.");
  }
  return { block, version };
}

/** Returns AGENTS.md content with the shared block inserted or replaced; other text is preserved. */
export function mergeAgents(existing, block) {
  if (existing == null) {
    return `# AGENTS.md\n\n${block}\n\n${PROJECT_SECTION}`;
  }
  const start = existing.indexOf(START);
  // Look for the end marker after the start marker, so a stray end marker earlier in the file
  // can't make every run insert another copy of the block.
  const end = start === -1 ? -1 : existing.indexOf(END, start);
  if (start !== -1 && end !== -1) {
    return existing.slice(0, start) + block + existing.slice(end + END.length);
  }
  // No markers yet: put the block after the first heading, or at the top.
  const heading = /^# .*\n/m.exec(existing);
  const at = heading ? heading.index + heading[0].length : 0;
  return `${existing.slice(0, at)}\n${block}\n\n${existing.slice(at).replace(/^\n+/, "")}`;
}

const PROJECT_SECTION = `## Project section (this repository only)

Fill in local facts. The shared block above covers everything common to GemsForge repositories.

- Purpose and owner:
- Stack:
- Commands (install, dev, lint, test, build):
- Environments and release (story branch → \`staging\` → release PR → \`master\`): staging deploy, production deploy, smoke check, rollback:
- Architecture docs:
- Design brief: \`design/DESIGN-BRIEF.md\`
`;

/**
 * Role files earlier versions installed into .github/agents/ and that no longer ship.
 * Six roles became Builder and Reviewer on 12 Dec 2026 (decisions/0004).
 */
export const RETIRED_ROLES = [
  "analyst.agent.md",
  "developer.agent.md",
  "qa.agent.md",
  "scrum.agent.md",
  "steward.agent.md",
  "ux.agent.md",
];

/**
 * Skill folders earlier versions installed and that no longer ship under that name.
 * Five skills dropped the company name on 22 Dec 2026 (#323): gemsforge-docs is now docs, and so on.
 */
export const RETIRED_SKILLS = ["gemsforge-docs", "gemsforge-email", "gemsforge-posts", "gemsforge-promo", "gemsforge-visuals"];

const MANAGED_NOTE = "<!-- Managed by GemsForge/platform";

/** Where Codex reads repository hooks (trusted projects only; the owner approves them once per repository, and again whenever the hook script changes, #152). */
export const CODEX_HOOKS = ".codex/hooks.json";

/**
 * SHA-256 of a hook script's text, in hex: the fingerprint the Codex hook command checks. Line endings are read as LF, so
 * a Windows checkout (CRLF) of the same script has the same fingerprint.
 */
export const scriptHash = (text) => createHash("sha256").update(text.replaceAll("\r\n", "\n")).digest("hex");

/**
 * Takes the "Rules used" command out of a list of hook entries. Another command in the same entry is kept; an entry
 * that held only ours is dropped.
 */
const withoutOurHook = (entries = []) =>
  entries.flatMap((entry) => {
    const all = entry?.hooks ?? [];
    const others = all.filter((h) => !String(h?.command ?? "").includes("rules-used.mjs"));
    if (others.length === all.length) return [entry];
    return others.length ? [{ ...entry, hooks: others }] : [];
  });

/**
 * The Codex command that runs the hook script at `scriptPath`, from the checkout's root (or the current folder), only
 * when the script's SHA-256 is `sha256`. Codex's approval covers this command and not the script file, so the
 * fingerprint is what ties the two: a changed script is not run, and the new fingerprint makes Codex ask again (#152).
 * A changed or missing script prints a notice and exits 0, because a hook must never break the agent's tool call.
 * The JavaScript contains no single quotes, since the shell command wraps it in them.
 */
export const codexHookCommand = (scriptPath, sha256) =>
  `${codexHookCheck(sha256)} "$(git rev-parse --show-toplevel 2>/dev/null || pwd)/${scriptPath}" record --agent Codex`;

/**
 * The `node -e '…'` part of a Codex hook command: it runs the script named by its first argument only when the script's
 * SHA-256 is `sha256`. Shared by repository hooks (above) and user-level hooks (workspace-sync, #212).
 */
export const codexHookCheck = (sha256) => {
  if (!/^[0-9a-f]{64}$/.test(sha256 ?? "")) throw new Error("codexHookCommand needs the hook script's SHA-256.");
  const check = [
    "const p=process.argv[1]",
    "let t=null",
    'try{t=require("fs").readFileSync(p,"utf8").split("\\r\\n").join("\\n")}catch{}',
    `if(t!==null&&require("crypto").createHash("sha256").update(t).digest("hex")==="${sha256}")import(require("url").pathToFileURL(p).href)`,
    // Reading stdin to the end keeps a large hook event from breaking Codex's pipe.
    'else{console.error("GemsForge hook not run: its script is missing or changed since this hook was installed.");process.stdin.resume()}',
  ].join(";");
  return `node -e '${check}'`;
};

/**
 * Returns .codex/hooks.json content with the "Rules used" PostToolUse hook on shell calls (`Bash`, which is how Codex
 * reports shell and unified exec calls), tied to the script's `sha256`. Other hooks are kept; an earlier copy of this hook
 * is replaced.
 */
export function mergeCodexHooks(existing, sha256, scriptPath = HOOK_TARGET) {
  const config = existing == null || existing.trim() === "" ? {} : JSON.parse(existing);
  const entry = { matcher: "Bash", hooks: [{ type: "command", command: codexHookCommand(scriptPath, sha256), timeout: 10 }] };
  const hooks = config.hooks ?? {};
  const post = withoutOurHook(hooks.PostToolUse);
  config.hooks = { ...hooks, PostToolUse: [...post, entry] };
  return `${JSON.stringify(config, null, 2)}\n`;
}

/** Claude Code attribution off: no co-author trailer, no PR footer, no session link. */
export const NO_ATTRIBUTION = { commit: "", pr: "", sessionUrl: false };

/** Where the "Rules used" hook script lives in the platform, and where the installer copies it in other repositories. */
export const HOOK_SOURCE = "scripts/hooks/rules-used.mjs";
export const HOOK_TARGET = ".claude/hooks/rules-used.mjs";

/** The Claude Code command that runs the hook script at `scriptPath` (relative to the repository root). */
export const hookCommand = (scriptPath) => `node "$CLAUDE_PROJECT_DIR/${scriptPath}" record`;

/**
 * Returns .claude/settings.json content with attribution turned off and the "Rules used" PostToolUse hook in place.
 * Other keys and other hooks are preserved; an earlier copy of this hook (any command naming rules-used.mjs) is replaced,
 * so a second run changes nothing.
 */
export function mergeSettings(existing, scriptPath = HOOK_TARGET) {
  const settings = existing == null || existing.trim() === "" ? {} : JSON.parse(existing);
  settings.attribution = { ...NO_ATTRIBUTION };
  const entry = { matcher: "Skill|Read", hooks: [{ type: "command", command: hookCommand(scriptPath) }] };
  const hooks = settings.hooks ?? {};
  const post = withoutOurHook(hooks.PostToolUse);
  settings.hooks = { ...hooks, PostToolUse: [...post, entry] };
  return `${JSON.stringify(settings, null, 2)}\n`;
}

/**
 * The hook script as installed in other repositories, with a "managed" note. The note names no version on purpose: the
 * Codex hook checks this file's fingerprint, so a version stamp would force a new approval on every rules release.
 */
export function installedHook(root = platformRoot) {
  const text = readFileSync(join(root, HOOK_SOURCE), "utf8");
  return text.replace(/^(#!.*\n)/, `$1// Managed by GemsForge/platform (${HOOK_SOURCE}). Edit it there, not here.\n`);
}

/** Inserts a "managed" note after the front matter of a Markdown file. */
export function markManaged(text, version, source) {
  const note = `<!-- Managed by GemsForge/platform ${version} (${source}). Edit it there, not here. -->`;
  const fm = /^---\n[\s\S]*?\n---\n/.exec(text);
  return fm ? `${fm[0]}${note}\n${text.slice(fm[0].length)}` : `${note}\n${text}`;
}

export function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

/** Computes every managed write for a target repository. */
export function plan(target, root = platformRoot) {
  const { block, version } = readBlock(root);
  const writes = [];
  const agentsPath = join(target, "AGENTS.md");
  writes.push({
    path: agentsPath,
    content: mergeAgents(existsSync(agentsPath) ? readFileSync(agentsPath, "utf8") : null, block),
  });
  const claude = join(target, "CLAUDE.md");
  const claudeText = existsSync(claude) ? readFileSync(claude, "utf8") : null;
  if (claudeText === null || OLD_CLAUDE_POINTERS.includes(claudeText.trim())) {
    writes.push({ path: claude, content: CLAUDE_POINTER });
  }
  const isPlatform = resolve(target) === resolve(root);
  const settingsPath = join(target, ".claude/settings.json");
  writes.push({
    path: settingsPath,
    content: mergeSettings(
      existsSync(settingsPath) ? readFileSync(settingsPath, "utf8") : null,
      isPlatform ? HOOK_SOURCE : HOOK_TARGET,
    ),
  });
  const hookText = isPlatform ? readFileSync(join(root, HOOK_SOURCE), "utf8") : installedHook(root);
  const codexPath = join(target, CODEX_HOOKS);
  writes.push({
    path: codexPath,
    content: mergeCodexHooks(
      existsSync(codexPath) ? readFileSync(codexPath, "utf8") : null,
      scriptHash(hookText),
      isPlatform ? HOOK_SOURCE : HOOK_TARGET,
    ),
  });
  // The platform is its own source: copying roles, skills, the hook and the design skeleton into it would only add drift.
  if (isPlatform) return { version, writes };

  writes.push({ path: join(target, HOOK_TARGET), content: hookText });

  for (const file of listFiles(join(root, "agents/roles"))) {
    const source = relative(root, file);
    writes.push({
      path: join(target, ".github/agents", relative(join(root, "agents/roles"), file)),
      content: markManaged(readFileSync(file, "utf8"), version, source),
    });
  }
  for (const file of listFiles(join(root, "skills"))) {
    const source = relative(root, file);
    const text = readFileSync(file, "utf8");
    const content = file.endsWith(".md") ? markManaged(text, version, source) : text;
    // Same skill for every agent: Claude Code looks in .claude/skills, Codex in .agents/skills.
    for (const dir of SKILL_DIRS) {
      writes.push({ path: join(target, dir, relative(join(root, "skills"), file)), content });
    }
  }
  for (const name of RETIRED_ROLES) {
    const path = join(target, ".github/agents", name);
    // Only delete what the installer wrote: a role file without the managed note belongs to the repository.
    if (existsSync(path) && readFileSync(path, "utf8").includes(MANAGED_NOTE)) writes.push({ path, remove: true });
  }
  for (const name of RETIRED_SKILLS) {
    for (const dir of SKILL_DIRS) {
      const folder = join(target, dir, name);
      const skill = join(folder, "SKILL.md");
      if (!existsSync(skill) || !readFileSync(skill, "utf8").includes(MANAGED_NOTE)) continue;
      for (const path of listFiles(folder)) writes.push({ path, remove: true });
    }
  }
  const createOnly = [
    [join(target, "design/DESIGN-BRIEF.md"), readFileSync(join(root, "templates/design/DESIGN-BRIEF.md"), "utf8")],
    [join(target, "design/design-prompt.md"), readFileSync(join(root, "templates/design/design-prompt.md"), "utf8")],
    [join(target, "design/references/.gitkeep"), ""],
  ];
  for (const [path, content] of createOnly) if (!existsSync(path)) writes.push({ path, content });
  return { version, writes };
}

/** Applies a plan, writing only files whose content differs and deleting retired managed files. Returns the changed paths. */
export function apply(target, { dryRun = false, root = platformRoot } = {}) {
  const { version, writes } = plan(target, root);
  const changed = [];
  for (const { path, content, remove } of writes) {
    if (remove) {
      changed.push(`${relative(target, path)} (removed)`);
      if (!dryRun) {
        unlinkSync(path);
        // Git doesn't track empty folders, but an agent tool would still list a leftover one.
        for (let dir = dirname(path); dir !== target && readdirSync(dir).length === 0; dir = dirname(dir)) rmdirSync(dir);
      }
      continue;
    }
    if (existsSync(path) && readFileSync(path, "utf8") === content) continue;
    changed.push(relative(target, path));
    if (!dryRun) {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, content);
    }
  }
  return { version, changed };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const target = args.find((a) => !a.startsWith("--"));
  if (!target || !existsSync(target)) {
    console.error("Usage: node scripts/install.mjs <repo-path> [--dry-run]");
    process.exit(2);
  }
  const dryRun = args.includes("--dry-run");
  const { version, changed } = apply(resolve(target), { dryRun });
  console.log(`GemsForge engine ${version}: ${changed.length} file(s) ${dryRun ? "would change" : "changed"}.`);
  for (const path of changed) console.log(`  ${path}`);
}
