#!/usr/bin/env node
// Checks Markdown files against standards/scannability.md.
// Usage: node scripts/check-scannability.mjs [--informational] <file.md ...>
// --informational: the files are standards, SOPs, how-tos, references or
// explainers, which must contain a block labelled "Example" (standard, base rules).
// Exit code 1 when any file has a violation. No dependencies.
import { readFileSync } from 'node:fs';

const MAX_WORDS = 60;
const MAX_SENTENCES = 3;
const MAX_PROSE_RUN = 2;
const SECTION_WORDS = 120;
const LABEL_WORDS = 6;

const words = (t) => t.replace(/`[^`]*`/g, 'x').split(/\s+/).filter(Boolean).length;
const sentences = (t) => (t.replace(/`[^`]*`/g, 'x').replace(/\b(e\.g|i\.e|etc|vs)\./gi, '').match(/[.!?](\s|$)/g) || []).length;

function hasLabel(text) {
  const t = text.replace(/^\[[ xX]\]\s*/, '');
  const m = t.match(/^\*\*(.+?)\*\*/);
  return Boolean(m) && words(m[1]) <= LABEL_WORDS;
}

function bareUrls(text) {
  const stripped = text
    .replace(/`[^`]*`/g, '')
    .replace(/\]\([^)]*\)/g, ']')
    .replace(/<https?:[^>]*>/g, '');
  return /https?:\/\//.test(stripped);
}

/**
 * Checks one Markdown document.
 * @param {string} markdown The document text.
 * @param {{informational?: boolean}} [options] informational: require a labelled example.
 * @returns {{line: number, rule: string, message: string}[]} Violations, sorted by line.
 */
export function check(markdown, { informational = false } = {}) {
  const lines = markdown.split(/\r?\n/);
  const problems = [];
  const add = (line, rule, message) => problems.push({ line, rule, message });

  // Build blocks.
  const blocks = [];
  let i = 0;
  if (lines[0] === '---') { i = 1; while (i < lines.length && lines[i] !== '---') i++; i++; }
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*$/.test(line) || /^\s*<!--.*-->\s*$/.test(line)) { i++; continue; }
    const fence = line.match(/^\s*(```|~~~)\s*(\S*)/);
    if (fence) {
      const start = i; const lang = fence[2]; i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) i++;
      blocks.push({ type: 'code', lang, line: start + 1, text: '' }); i++; continue;
    }
    if (/^#{1,6}\s/.test(line)) { blocks.push({ type: 'heading', level: line.match(/^#+/)[0].length, line: i + 1, text: line }); i++; continue; }
    if (/^\s*\|/.test(line)) { const start = i; while (i < lines.length && /^\s*\|/.test(lines[i])) i++; blocks.push({ type: 'table', line: start + 1, text: '' }); continue; }
    const item = line.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
    if (item) {
      let text = item[3]; const start = i; i++;
      while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*+]|\d+[.)])\s/.test(lines[i])) { text += ' ' + lines[i].trim(); i++; }
      blocks.push({ type: 'item', ordered: /\d/.test(item[2]), nested: item[1].length > 0, line: start + 1, text }); continue;
    }
    // Blockquotes are quoted content or callouts: exempt from the label, length
    // and link rules (standard, "Quoted content is exempt"), and they end a prose run.
    if (/^\s*>/.test(line)) { const start = i; let text = ''; while (i < lines.length && /^\s*>/.test(lines[i])) { text += ' ' + lines[i].replace(/^\s*>\s?/, ''); i++; } blocks.push({ type: 'quote', line: start + 1, text: text.trim() }); continue; }
    const start = i; let text = '';
    while (i < lines.length && !/^\s*$/.test(lines[i]) && !/^(#{1,6}\s|\s*\||\s*([-*+]|\d+[.)])\s|\s*(```|~~~))/.test(lines[i])) { text += ' ' + lines[i].trim(); i++; }
    blocks.push({ type: 'para', line: start + 1, text: text.trim() });
  }

  // Block rules.
  let proseRun = 0;
  for (const b of blocks) {
    if (b.type === 'para' || b.type === 'item') {
      const isImageOnly = /^!\[[^\]]*\]\([^)]*\)$/.test(b.text);
      if (!isImageOnly && !hasLabel(b.text)) add(b.line, 'label', 'Start with a bold label of 6 words or fewer.');
      if (words(b.text) > MAX_WORDS) add(b.line, 'length', `${words(b.text)} words; keep to ${MAX_WORDS} or fewer.`);
      else if (sentences(b.text) > MAX_SENTENCES) add(b.line, 'length', `${sentences(b.text)} sentences; keep to ${MAX_SENTENCES} or fewer.`);
      if (bareUrls(b.text)) add(b.line, 'link', 'Bare URL: give the link descriptive text.');
    }
    if (b.type === 'para') {
      proseRun++;
      if (proseRun === MAX_PROSE_RUN + 1) add(b.line, 'prose-run', `More than ${MAX_PROSE_RUN} prose paragraphs in a row; use a list, table, callout or diagram.`);
    } else proseRun = 0;
  }

  // Section rules (split at H1 and H2).
  const sections = [];
  let current = { line: 1, blocks: [] };
  for (const b of blocks) {
    if (b.type === 'heading' && b.level <= 2) { sections.push(current); current = { line: b.line, blocks: [] }; } else current.blocks.push(b);
  }
  sections.push(current);
  for (const s of sections) {
    const total = s.blocks.reduce((n, b) => n + words(b.text), 0);
    const structured = s.blocks.some((b) => b.type === 'item' || b.type === 'table' || b.type === 'code' || b.type === 'quote');
    if (total > SECTION_WORDS && !structured) add(s.line, 'structure', `Section of ${total} words with no list, table, callout or diagram.`);
    const steps = s.blocks.filter((b) => b.type === 'item' && b.ordered && !b.nested).length;
    const diagram = s.blocks.some((b) => b.type === 'code' && b.lang === 'mermaid');
    if (steps >= 3 && !diagram) add(s.line, 'visual', `Process of ${steps} steps with no Mermaid flowchart.`);
  }
  // Informational docs need at least one example, as a heading or a bold label.
  if (informational) {
    const isExample = (b) => (b.type === 'heading' && /example/i.test(b.text)) || ((b.type === 'para' || b.type === 'item') && /^\*\*[^*]*example[^*]*\*\*/i.test(b.text));
    if (!blocks.some(isExample)) add(1, 'example', 'Informational doc with no example: add a block labelled "Example".');
  }
  return problems.sort((a, b) => a.line - b.line);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const informational = args.includes('--informational');
  const files = args.filter((a) => a !== '--informational');
  if (!files.length) { console.error('Usage: node scripts/check-scannability.mjs [--informational] <file.md ...>'); process.exit(2); }
  let failed = 0;
  for (const f of files) {
    const problems = check(readFileSync(f, 'utf8'), { informational });
    for (const p of problems) console.log(`${f}:${p.line}  ${p.rule}  ${p.message}`);
    console.log(`${f}: ${problems.length ? `${problems.length} violation(s)` : 'pass'}`);
    if (problems.length) failed++;
  }
  process.exit(failed ? 1 : 0);
}
