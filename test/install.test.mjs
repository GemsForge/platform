import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { apply, mergeAgents, readBlock } from "../scripts/install.mjs";

const fresh = () => mkdtempSync(join(tmpdir(), "gf-install-"));

test("a second run changes nothing", () => {
  const dir = fresh();
  const first = apply(dir);
  assert.ok(first.changed.includes("AGENTS.md"));
  assert.ok(first.changed.includes("CLAUDE.md"));
  assert.ok(first.changed.some((p) => p.startsWith(".github/agents/")));
  assert.ok(first.changed.some((p) => p.startsWith(".claude/skills/")));
  assert.ok(first.changed.some((p) => p.startsWith(".agents/skills/")));
  assert.ok(first.changed.includes("design/DESIGN-BRIEF.md"));
  assert.deepEqual(apply(dir).changed, []);
});

test("text outside the markers is kept, and the block is replaced in place", () => {
  const dir = fresh();
  writeFileSync(join(dir, "AGENTS.md"), "# Repo\n\nLocal rule A.\n");
  apply(dir);
  const once = readFileSync(join(dir, "AGENTS.md"), "utf8");
  assert.match(once, /^# Repo\n/);
  assert.match(once, /Local rule A\./);
  assert.equal(once.split("gemsforge:agents-block:start").length, 2);
  const old = once.replace(/<!-- gemsforge:agents-block:start[\s\S]*?agents-block:end -->/, "<!-- gemsforge:agents-block:start v0.0.1 -->\nold\n<!-- gemsforge:agents-block:end -->");
  writeFileSync(join(dir, "AGENTS.md"), old);
  apply(dir);
  assert.equal(readFileSync(join(dir, "AGENTS.md"), "utf8"), once);
});

test("project files are never overwritten", () => {
  const dir = fresh();
  mkdirSync(join(dir, "design"));
  writeFileSync(join(dir, "design/DESIGN-BRIEF.md"), "mine");
  writeFileSync(join(dir, "CLAUDE.md"), "my claude notes");
  apply(dir);
  assert.equal(readFileSync(join(dir, "design/DESIGN-BRIEF.md"), "utf8"), "mine");
  assert.equal(readFileSync(join(dir, "CLAUDE.md"), "utf8"), "my claude notes");
});

test("managed files carry the managed note after front matter", () => {
  const dir = fresh();
  apply(dir);
  const qa = readFileSync(join(dir, ".github/agents/reviewer.agent.md"), "utf8");
  assert.match(qa, /^---\n[\s\S]*?\n---\n<!-- Managed by GemsForge\/platform v/);
});

test("mergeAgents creates a project section for a new file", () => {
  assert.match(mergeAgents(null, "<!-- gemsforge:agents-block:start v1 -->\nx\n<!-- gemsforge:agents-block:end -->"), /## Project section/);
});

test("Claude Code attribution is turned off and other settings are kept", () => {
  const dir = fresh();
  mkdirSync(join(dir, ".claude"), { recursive: true });
  writeFileSync(join(dir, ".claude/settings.json"), JSON.stringify({ permissions: { deny: ["Read(./.env)"] }, attribution: { pr: "x" } }));
  apply(dir);
  const settings = JSON.parse(readFileSync(join(dir, ".claude/settings.json"), "utf8"));
  assert.deepEqual(settings.attribution, { commit: "", pr: "", sessionUrl: false });
  assert.deepEqual(settings.permissions, { deny: ["Read(./.env)"] });
  assert.deepEqual(apply(dir).changed, []);
});

test("a stray end marker before the block does not duplicate it", () => {
  const dir = fresh();
  writeFileSync(join(dir, "AGENTS.md"), "Quoted: <!-- gemsforge:agents-block:end -->\n# Repo\n");
  apply(dir);
  const once = readFileSync(join(dir, "AGENTS.md"), "utf8");
  assert.equal(once.split("gemsforge:agents-block:start").length, 2);
  assert.deepEqual(apply(dir).changed, []);
  assert.equal(readFileSync(join(dir, "AGENTS.md"), "utf8"), once);
});

test("a dry run reports changes and writes nothing", () => {
  const dir = fresh();
  const result = apply(dir, { dryRun: true });
  assert.ok(result.changed.includes("AGENTS.md"));
  assert.deepEqual(readdirSync(dir), []);
});

test("a renamed skill's old folder is removed only when the installer wrote it", () => {
  const dir = fresh();
  const note = "<!-- Managed by GemsForge/platform v0.24.0 (skills/gemsforge-docs/SKILL.md). Edit it there, not here. -->";
  for (const root of [".claude/skills", ".agents/skills"]) {
    mkdirSync(join(dir, root, "gemsforge-visuals/dashboard"), { recursive: true });
    writeFileSync(join(dir, root, "gemsforge-visuals/SKILL.md"), `---\nname: gemsforge-visuals\n---\n${note}\n`);
    writeFileSync(join(dir, root, "gemsforge-visuals/dashboard/kit.css"), "a{}\n");
  }
  mkdirSync(join(dir, ".claude/skills/gemsforge-docs"), { recursive: true });
  writeFileSync(join(dir, ".claude/skills/gemsforge-docs/SKILL.md"), "a skill this repository wrote itself\n");
  const { changed } = apply(dir);
  assert.ok(changed.includes(".agents/skills/gemsforge-visuals/dashboard/kit.css (removed)"));
  for (const root of [".claude/skills", ".agents/skills"]) {
    assert.ok(!existsSync(join(dir, root, "gemsforge-visuals")), root);
    assert.ok(existsSync(join(dir, root, "visuals/dashboard/kit.css")), root);
  }
  assert.ok(existsSync(join(dir, ".claude/skills/gemsforge-docs/SKILL.md")), "the repository's own skill stays");
  assert.deepEqual(apply(dir).changed, []);
});

test("retired role files are removed only when the installer wrote them", () => {
  const dir = fresh();
  mkdirSync(join(dir, ".github/agents"), { recursive: true });
  writeFileSync(join(dir, ".github/agents/qa.agent.md"), "---\nname: QA\n---\n<!-- Managed by GemsForge/platform v0.6.0 (agents/roles/qa.agent.md). Edit it there, not here. -->\nold\n");
  writeFileSync(join(dir, ".github/agents/ux.agent.md"), "a role this repository wrote itself\n");
  const dry = apply(dir, { dryRun: true });
  assert.ok(dry.changed.includes(".github/agents/qa.agent.md (removed)"));
  assert.ok(existsSync(join(dir, ".github/agents/qa.agent.md")));
  const result = apply(dir);
  assert.ok(result.changed.includes(".github/agents/qa.agent.md (removed)"));
  assert.ok(!existsSync(join(dir, ".github/agents/qa.agent.md")));
  assert.ok(existsSync(join(dir, ".github/agents/ux.agent.md")));
  assert.ok(existsSync(join(dir, ".github/agents/builder.agent.md")));
  assert.ok(existsSync(join(dir, ".github/agents/reviewer.agent.md")));
  assert.deepEqual(apply(dir).changed, []);
});

test("CLAUDE.md imports AGENTS.md, and the old plain-text pointer is upgraded", () => {
  const dir = fresh();
  apply(dir);
  assert.equal(readFileSync(join(dir, "CLAUDE.md"), "utf8"), "@AGENTS.md\n");
  const old = fresh();
  writeFileSync(join(old, "CLAUDE.md"), "See AGENTS.md.\n");
  assert.ok(apply(old).changed.includes("CLAUDE.md"));
  assert.equal(readFileSync(join(old, "CLAUDE.md"), "utf8"), "@AGENTS.md\n");
  assert.deepEqual(apply(old).changed, []);
});

test("the block carries the Code Review Rules heading Codex reads", () => {
  const dir = fresh();
  apply(dir);
  const agents = readFileSync(join(dir, "AGENTS.md"), "utf8");
  const block = agents.slice(agents.indexOf("gemsforge:agents-block:start"), agents.indexOf("agents-block:end"));
  assert.match(block, /^## Code Review Rules$/m);
  assert.match(block, /^### Flag as P0$/m);
  assert.match(block, /^### Flag as P1$/m);
  // The project section must still follow the block, so Codex's review section ends at it.
  assert.ok(agents.indexOf("## Project section") > agents.indexOf("## Code Review Rules"));
});

test("Codex and Claude Code get the same skill files", () => {
  const dir = fresh();
  apply(dir);
  const list = (root) => readdirSync(root, { recursive: true }).filter((f) => !f.endsWith("/")).sort();
  const claude = list(join(dir, ".claude/skills"));
  assert.deepEqual(list(join(dir, ".agents/skills")), claude);
  assert.ok(claude.includes(join("verify-ui", "scripts", "record.mjs")));
  assert.equal(
    readFileSync(join(dir, ".agents/skills/verify-ui/SKILL.md"), "utf8"),
    readFileSync(join(dir, ".claude/skills/verify-ui/SKILL.md"), "utf8"),
  );
  assert.equal(
    readFileSync(join(dir, ".agents/skills/verify-ui/scripts/record.mjs"), "utf8"),
    readFileSync(join(dir, ".claude/skills/verify-ui/scripts/record.mjs"), "utf8"),
  );
});

test("run on the platform itself, it writes only AGENTS.md, CLAUDE.md, .claude/settings.json and .codex/hooks.json", () => {
  const root = fresh();
  for (const dir of ["agents/roles", "skills/demo", "templates/design", "scripts/hooks"]) mkdirSync(join(root, dir), { recursive: true });
  writeFileSync(join(root, "scripts/hooks/rules-used.mjs"), "#!/usr/bin/env node\n");
  writeFileSync(join(root, "agents/AGENTS-block.md"), "<!-- gemsforge:agents-block:start v9.9.9 -->\nrules\n<!-- gemsforge:agents-block:end -->\n");
  writeFileSync(join(root, "agents/roles/builder.agent.md"), "# Builder\n");
  writeFileSync(join(root, "skills/demo/SKILL.md"), "# Demo\n");
  for (const name of ["DESIGN-BRIEF.md", "design-prompt.md"]) writeFileSync(join(root, "templates/design", name), "x\n");
  const { changed } = apply(root, { root });
  assert.deepEqual(changed.sort(), [".claude/settings.json", ".codex/hooks.json", "AGENTS.md", "CLAUDE.md"]);
});

test("the platform's own AGENTS.md carries the current shared block (run `node scripts/install.mjs .` after editing it)", () => {
  const repo = fileURLToPath(new URL("..", import.meta.url)); // not import.meta.dirname: that needs Node 20.11+
  const { block } = readBlock(repo);
  const own = readFileSync(join(repo, "AGENTS.md"), "utf8");
  assert.ok(own.includes(block), "AGENTS.md block differs from agents/AGENTS-block.md");
  assert.equal(readFileSync(join(repo, "CLAUDE.md"), "utf8"), "@AGENTS.md\n");
  assert.equal(apply(repo, { dryRun: true }).changed.length, 0);
});
