#!/usr/bin/env node
/**
 * Copies the shared checklist styles from @gemsforge/tokens into the client kit's Start Here page
 * (PLAT-305), between the two "shared checklist" markers. The page is one file that must open
 * offline, so it carries its own copy; this script is how that copy is refreshed. Never edit the
 * block by hand: change GemsForge/ui, release it, then run this again and raise the kit version.
 *
 * It copies every `.gf-checklist` rule, the status pill, its done colours and the check icon, plus
 * the size tokens those rules use. Colours are not copied: the page maps the shared colour names to
 * its own light and dark palette, just before the block, and the script stops if one isn't mapped.
 *
 * Usage: node scripts/sync-kit-checklist.mjs <@gemsforge/tokens folder> [page]
 * Example, from a GemsForge/ui checkout of the released tag beside this repository:
 *   node scripts/sync-kit-checklist.mjs ../ui/packages/tokens
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const PAGE = "clients/kit/Start-Here.html";
const START = /\/\* shared checklist: start [^*]*\*\/\n/;
const END = "/* shared checklist: end */";
/** The shared parts the checklist markup uses besides its own classes. */
const PARTS = [".gf-status-pill", ".gf-st-ok", ".gf-dash-icon"];

const squash = (css) => css.replace(/\s+/g, " ").replace(/\s*([{};,])\s*/g, "$1").replace(/:\s+/g, ":").replace(/;}/g, "}").trim();

/** Splits CSS into its top-level `prelude { body }` blocks; statements without a block are skipped. */
export function blocks(css) {
  const found = [];
  let depth = 0, from = 0, open = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === "{" && depth++ === 0) open = i;
    else if (css[i] === "}" && --depth === 0) {
      found.push({ prelude: css.slice(from, open).trim(), body: css.slice(open + 1, i).trim() });
      from = i + 1;
    } else if (css[i] === ";" && depth === 0) from = i + 1;
  }
  return found;
}

/** The checklist rules, minified, from components.css. */
export function checklistRules(componentsCss) {
  const css = componentsCss.replace(/\/\*[\s\S]*?\*\//g, "");
  const wanted = ({ prelude }) => prelude.includes(".gf-checklist") || prelude.split(",").some((s) => PARTS.includes(s.trim()));
  const rules = blocks(css).filter((b) => b.prelude === "@layer gf.components").flatMap((b) => blocks(b.body)).filter(wanted);
  const text = rules.map((r) => `${squash(r.prelude)}{${squash(r.body)}}`).join("\n").replace(/;}/g, "}");
  const count = (s) => s.split(".gf-checklist").length;
  if (count(text) !== count(css) || count(text) === 1) throw new Error("Some .gf-checklist rules sit where this script doesn't look (a media query or another layer). Update scripts/sync-kit-checklist.mjs.");
  return text;
}

/** The size tokens (space, shape, type) the rules use, from the first :root block of tokens.css. */
export function sizeTokens(rules, tokensCss) {
  const scales = blocks(tokensCss.replace(/\/\*[\s\S]*?\*\//g, "")).find((b) => b.prelude === ":root")?.body ?? "";
  const values = new Map([...scales.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  const used = [...new Set([...rules.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))].sort();
  return { sizes: used.filter((n) => values.has(n)).map((n) => `${n}:${values.get(n)}`), others: used.filter((n) => !values.has(n)) };
}

/** The page with its shared checklist block replaced. */
export function syncPage(page, { componentsCss, tokensCss, version }) {
  const start = page.match(START);
  const from = start ? start.index : -1;
  const to = page.indexOf(END, from);
  if (from < 0 || to < 0) throw new Error("The page has no shared checklist markers.");
  const rules = checklistRules(componentsCss);
  const { sizes, others } = sizeTokens(rules, tokensCss);
  const outside = page.slice(0, from);
  const missing = others.filter((n) => !outside.includes(`${n}:`) && !rules.includes(`${n}:`));
  if (missing.length) throw new Error(`Map these shared colours in the page first: ${missing.join(", ")}`);
  const block = `/* shared checklist: start (copied from @gemsforge/tokens ${version} by scripts/sync-kit-checklist.mjs; don't edit here) */\n.gf-checklist{${sizes.join(";")}}\n${rules}\n`;
  return outside + block + page.slice(to);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [tokens, pagePath = PAGE] = process.argv.slice(2);
  if (!tokens) {
    console.error("Usage: node scripts/sync-kit-checklist.mjs <@gemsforge/tokens folder> [page]");
    process.exit(2);
  }
  const read = (file) => readFileSync(join(tokens, file), "utf8");
  const before = readFileSync(pagePath, "utf8");
  const { version } = JSON.parse(read("package.json"));
  const after = syncPage(before, { componentsCss: read("components/components.css"), tokensCss: read("dist/tokens.css"), version });
  if (after === before) console.log(`${pagePath} already has the @gemsforge/tokens ${version} checklist.`);
  else {
    writeFileSync(pagePath, after);
    console.log(`Copied the @gemsforge/tokens ${version} checklist into ${pagePath}. Raise the kit version if this ships.`);
  }
}
