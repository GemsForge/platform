#!/usr/bin/env node
// Check Mermaid diagrams against the GemsForge visuals rules before they are rendered or handed over.
// Usage: node check-visual.mjs <file.mmd|file.md ...>
// In a Markdown file, every ```mermaid block is checked. Exits 1 on any violation.
//
// Rules (see ../SKILL.md, "Rules every diagram passes"):
//   title      a `%% title:` line (in .md, a bold line just above the block also counts)
//   caption    a `%% caption:` line (in .md, a line starting **Caption:** just below the block also counts)
//   theme      a %%{init}%% line with "theme":"base", so GitHub and Notion render the brand theme
//   palette    every hex colour is one of the brand palette or the two highlight colours
//   size       12 boxes at most (timelines: 12 events at most); split bigger diagrams
//   labels     each line of a box label is 6 words or fewer, and a box has 3 lines at most
//   highlights one `done` and one `todo` box at most per diagram (per subgraph when there are subgraphs)
import { readFileSync } from "node:fs";

export const PALETTE = ["#365e3c", "#1f2a22", "#5f6b66", "#f4f4f2", "#ffffff", "#fff", "#e3ede4", "#fdf3c4"];
const MAX_BOXES = 12;
const MAX_WORDS = 6;
const MAX_LINES = 3;

/** Pull the diagrams out of a file: the whole file for .mmd, each mermaid block for .md. */
export function extract(text, isMarkdown) {
  if (!isMarkdown) return [{ src: text, before: "", after: "", line: 1 }];
  const out = [];
  const re = /```mermaid\n([\s\S]*?)```/g;
  let m;
  while ((m = re.exec(text))) {
    const before = text.slice(0, m.index).trimEnd().split("\n").slice(-2).join("\n");
    const after = text.slice(m.index + m[0].length).trimStart().split("\n")[0] || "";
    out.push({ src: m[1], before, after, line: text.slice(0, m.index).split("\n").length });
  }
  return out;
}

const words = (s) => s.replace(/<[^>]+>/g, " ").replace(/[*_`"]/g, "").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));

/** Box labels: text inside the shape brackets of a node definition. */
function labels(src) {
  const found = [];
  const re = /(?:^|[\s;>-])([A-Za-z][\w-]*)\s*(\(\[|\[\[|\[\(|\(\(|\[\/|\[\\|\{\{|\[|\(|\{|>)\s*"?([^\]\)\}\n"]*)"?\s*(?:\]\)|\]\]|\)\]|\)\)|\/\]|\\\]|\}\}|\]|\)|\})/gm;
  let m;
  while ((m = re.exec(src))) found.push({ id: m[1], text: m[3] });
  return found;
}

export function checkDiagram({ src, before, after }) {
  const problems = [];
  const body = src.split("\n").filter((l) => !/^\s*%%/.test(l)).join("\n");
  const type = (body.trim().split(/\s+/)[0] || "").toLowerCase();
  const hasMeta = (k) => new RegExp(`^\\s*%%\\s*${k}:\\s*\\S`, "mi").test(src);
  if (!hasMeta("title") && !/\*\*[^*]+\*\*/.test(before)) problems.push("title: add a `%% title:` line (or a bold title just above the block)");
  if (!hasMeta("caption") && !/^\*\*Caption:\*\*/i.test(after.trim())) problems.push("caption: add a `%% caption:` line (or a **Caption:** line just below the block)");
  if (!/%%\{\s*init:[\s\S]*"theme"\s*:\s*"base"/.test(src)) problems.push('theme: start with the %%{init}%% line from theme/init.mmd ("theme":"base")');
  for (const hex of src.match(/#[0-9a-fA-F]{3,8}\b/g) || []) {
    if (!PALETTE.includes(hex.toLowerCase())) problems.push(`palette: ${hex} is not a GemsForge colour`);
  }
  if (type === "timeline") {
    const events = body.split("\n").filter((l) => /:\s*\S/.test(l) && !/^\s*(title|section)\b/.test(l)).length;
    if (events > MAX_BOXES) problems.push(`size: ${events} events; ${MAX_BOXES} at most, split the timeline`);
  } else if (type.startsWith("flowchart") || type === "graph") {
    const found = labels(body);
    const ids = new Set(found.map((f) => f.id).filter((id) => !["subgraph", "end", "class", "classDef", "style"].includes(id)));
    if (ids.size > MAX_BOXES) problems.push(`size: ${ids.size} boxes; ${MAX_BOXES} at most, split the diagram`);
    for (const { id, text } of found) {
      const lines = text.split(/<br\s*\/?>/i);
      if (lines.length > MAX_LINES) problems.push(`labels: box ${id} has ${lines.length} lines; ${MAX_LINES} at most`);
      for (const line of lines) {
        const n = words(line).length;
        if (n > MAX_WORDS) problems.push(`labels: box ${id} line "${line.trim()}" has ${n} words; ${MAX_WORDS} at most`);
      }
    }
    for (const cls of ["done", "todo"]) {
      const groups = body.split(/^\s*subgraph\b/m);
      for (const g of groups) {
        const uses = (g.match(new RegExp(`:::${cls}\\b`, "g")) || []).length +
          (g.match(new RegExp(`^\\s*class\\s+([\\w,\\s-]+)\\s+${cls}\\s*;?$`, "gm")) || [])
            .reduce((n, l) => n + l.replace(/^\s*class\s+/, "").replace(new RegExp(`\\s+${cls}\\s*;?$`), "").split(",").length, 0);
        if (uses > 1) {
          problems.push(`highlights: ${uses} ${cls} boxes in one group; one at most (the key is for what the reader must notice)`);
          break;
        }
      }
    }
  }
  return problems;
}

const files = process.argv.slice(2);
if (import.meta.url === `file://${process.argv[1]}`) {
  if (!files.length) {
    console.error("Usage: node check-visual.mjs <file.mmd|file.md ...>");
    process.exit(2);
  }
  let failed = 0;
  for (const file of files) {
    const diagrams = extract(readFileSync(file, "utf8"), /\.md$/i.test(file));
    for (const d of diagrams) {
      const problems = checkDiagram(d);
      const where = diagrams.length > 1 || /\.md$/i.test(file) ? `${file}:${d.line}` : file;
      if (problems.length) {
        failed += problems.length;
        for (const p of problems) console.log(`${where}  ${p}`);
      } else console.log(`${where}  ok`);
    }
  }
  if (failed) {
    console.log(`\n${failed} violation(s).`);
    process.exit(1);
  }
}
