import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { apply } from "../scripts/install.mjs";
import { MEANING_COLOURS, PALETTE, checkDiagram, extract } from "../skills/visuals/scripts/check-visual.mjs";

const skill = "skills/visuals";
const read = (p) => readFileSync(p, "utf8");
const diagrams = [
  ...readdirSync(join(skill, "patterns")).map((f) => join(skill, "patterns", f)),
  ...readdirSync(join(skill, "examples")).map((f) => join(skill, "examples", f)),
];

test("the installer gives Claude Code and Codex the visuals skill", () => {
  const dir = mkdtempSync(join(tmpdir(), "gf-visuals-"));
  apply(dir);
  for (const root of [".claude/skills", ".agents/skills"]) {
    for (const f of ["SKILL.md", "theme/gemsforge-mermaid.json", "theme/init.mmd", "scripts/render.mjs", "scripts/check-visual.mjs", "templates/BrandMermaid.tsx"]) {
      assert.ok(read(join(dir, root, "visuals", f)).length > 0, `${root}/${f}`);
    }
  }
  // JSON is copied byte for byte, so it still parses.
  JSON.parse(read(join(dir, ".agents/skills/visuals/theme/gemsforge-mermaid.json")));
});

test("init.mmd is generated from the theme JSON and every diagram starts with it", () => {
  const generated = execFileSync("node", [join(skill, "scripts/render.mjs"), "--print-init"], { encoding: "utf8" }).trim();
  const init = read(join(skill, "theme/init.mmd")).trim();
  assert.equal(init, generated, "regenerate: node scripts/render.mjs --print-init > theme/init.mmd");
  for (const file of diagrams) assert.equal(read(file).split("\n")[0], init, file);
});

test("the theme uses only brand colours", () => {
  const theme = read(join(skill, "theme/gemsforge-mermaid.json")) + read(join(skill, "theme/classes.mmd"));
  for (const hex of theme.match(/#[0-9a-fA-F]{3,8}\b/g)) assert.ok(PALETTE.includes(hex.toLowerCase()), hex);
});

test("every pattern, the example and the skill's own diagram pass the check", () => {
  for (const file of [...diagrams, join(skill, "SKILL.md")]) {
    for (const d of extract(read(file), file.endsWith(".md"))) assert.deepEqual(checkDiagram(d), [], file);
  }
});

test("sage and gold pass only in their own colour-meaning class", () => {
  const head = ['%%{init: {"theme":"base"}}%%', "%% title: t", "%% caption: c", "flowchart TB", "  A[One]:::do --> B[Two]:::check"];
  const meanings = read(join(skill, "theme/meanings.mmd"));
  const check = (...lines) => checkDiagram({ src: [...head, ...lines].join("\n") }).join("\n");
  assert.equal(check(meanings), "");
  for (const hex of Object.values(MEANING_COLOURS)) assert.ok(meanings.includes(hex), hex);
  assert.match(check("  style A fill:#f0c46a"), /palette: #f0c46a is only for/);
  assert.match(check("  classDef auto fill:#f0c46a"), /palette: #f0c46a is only for/);
  assert.match(check("  classDef other fill:#c5d6c6"), /palette: #c5d6c6 is only for/);
  assert.match(check("  classDef check fill:#98ff98"), /palette: #98ff98 is not/);
  assert.match(check("  B --> C[Three]:::done"), /meanings:/);
  assert.match(check("  C[Three]", "  class C key"), /meanings:/);
});

test("the check catches off-brand diagrams", () => {
  const bad = [
    "flowchart TB",
    "  A[This label has far too many words in it] --> B[Two]",
    "  style B fill:#9370db",
    ...Array.from({ length: 12 }, (_, i) => `  N${i}[Box ${i}] --> A`),
    "  C[One]:::done --> D[Two]:::done",
  ].join("\n");
  const problems = checkDiagram({ src: bad, before: "", after: "" }).join("\n");
  for (const rule of ["title:", "caption:", "theme:", "palette: #9370db", "size:", "labels: box A", "highlights:"]) {
    assert.match(problems, new RegExp(rule.replace(/[#]/g, "\\$&")), rule);
  }
});

test("the check counts unlabelled boxes and catches named colours", () => {
  const head = ['%%{init: {"theme":"base"}}%%', "%% title: t", "%% caption: c", "flowchart TB"];
  const chain = Array.from({ length: 13 }, (_, i) => `  N${i} --> N${i + 1}`);
  assert.match(checkDiagram({ src: [...head, ...chain].join("\n") }).join("\n"), /size: 14 boxes/);
  // Edge labels and subgraph names are not boxes.
  const labelled = [...head, '  subgraph Notion["Notion"]', "    A -- one two three --> B", "  end", "  Notion -. a b .-> C", "  C -->|x y| D"];
  assert.deepEqual(checkDiagram({ src: labelled.join("\n") }), []);
  assert.match(checkDiagram({ src: [...head, "  A --> B", "  linkStyle 0 stroke:red"].join("\n") }).join("\n"), /palette: red/);
});

test("the check finds mermaid blocks in CRLF and ~~~ Markdown", () => {
  assert.equal(extract("**T**\r\n\r\n```mermaid\r\nflowchart LR\r\n  A --> B\r\n```\r\n", true).length, 1);
  assert.equal(extract("~~~mermaid\nflowchart LR\n  A --> B\n~~~\n", true).length, 1);
});
