// The dashboard kit's component catalog (skills/gemsforge-visuals/dashboard/components.json) stays true to kit.js.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import vm from "node:vm";
import { buildCatalog } from "../skills/gemsforge-visuals/dashboard/build-catalog.mjs";

const kit = "skills/gemsforge-visuals/dashboard";
const read = (f) => readFileSync(join(kit, f), "utf8");
const catalog = JSON.parse(read("components.json"));
const window = {};
vm.runInNewContext(read("kit.js"), { window, Intl, Date, Math, String, Infinity });
const GF = window.GF;

/** Checks a value against the part of JSON Schema the catalog uses; returns a list of problems. */
function check(schema, value, path = "value") {
  if (schema.$ref) return check(catalog.defs[schema.$ref.split("/").pop()], value, path);
  const errs = [];
  const typeOf = (v) => (Array.isArray(v) ? "array" : v === null ? "null" : Number.isInteger(v) ? "integer" : typeof v);
  if (schema.enum && !schema.enum.includes(value)) errs.push(`${path}: ${JSON.stringify(value)} is not one of ${schema.enum.join(", ")}`);
  if (schema.type) {
    const want = [].concat(schema.type), got = typeOf(value);
    if (!want.includes(got) && !(got === "integer" && want.includes("number"))) return [...errs, `${path}: expected ${want.join(" or ")}, got ${got}`];
  }
  if (schema.pattern && typeof value === "string" && !new RegExp(schema.pattern).test(value)) errs.push(`${path}: doesn't match ${schema.pattern}`);
  if (typeof value === "number") {
    if (schema.minimum != null && value < schema.minimum) errs.push(`${path}: below ${schema.minimum}`);
    if (schema.maximum != null && value > schema.maximum) errs.push(`${path}: above ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems != null && value.length < schema.minItems) errs.push(`${path}: fewer than ${schema.minItems} items`);
    if (schema.maxItems != null && value.length > schema.maxItems) errs.push(`${path}: more than ${schema.maxItems} items`);
    value.forEach((v, i) => { const s = schema.prefixItems?.[i] ?? schema.items; if (s) errs.push(...check(s, v, `${path}[${i}]`)); });
  } else if (value && typeof value === "object" && schema.properties) {
    for (const k of schema.required ?? []) if (!(k in value)) errs.push(`${path}: missing ${k}`);
    for (const [k, v] of Object.entries(value)) {
      if (schema.properties[k]) errs.push(...check(schema.properties[k], v, `${path}.${k}`));
      else if (schema.additionalProperties === false) errs.push(`${path}: unknown field ${k}`);
    }
  }
  return errs;
}

test("every drawing helper has a catalog entry and every entry names a helper", () => {
  const utilities = new Set(catalog.utilities.map((u) => u.helper));
  const listed = new Set(catalog.components.map((c) => c.helper));
  for (const name of Object.keys(GF)) assert.ok(listed.has(name) || utilities.has(name), `GF.${name} is not in components.json`);
  for (const name of [...listed, ...utilities]) assert.ok(name in GF, `components.json names GF.${name}, which kit.js doesn't have`);
  assert.equal(new Set(catalog.components.map((c) => c.name)).size, catalog.components.length, "component names are unique");
});

test("every entry is complete, and its example passes its schema and draws its classes", () => {
  const css = read("kit.css");
  for (const c of catalog.components) {
    for (const f of ["name", "helper", "group", "place"]) assert.ok(typeof c[f] === "string" && c[f], `${c.name}: ${f}`);
    assert.ok(c.purpose?.use && c.purpose?.avoid, `${c.name}: purpose`);
    assert.ok(c.example.length <= c.args.length, `${c.name}: more example values than inputs`);
    c.args.forEach((a, i) => {
      if (i >= c.example.length) return assert.ok(a.optional, `${c.name}: no example for required input ${a.name}`);
      assert.deepEqual(check(a.schema, c.example[i], a.name), [], `${c.name} example`);
    });
    const out = GF[c.helper](...c.example);
    const html = c.returns === "object" ? out.html : out;
    assert.equal(typeof html, "string", `${c.name} returns HTML`);
    for (const cls of c.classes) {
      assert.ok(new RegExp(`class="[^"]*\\b${cls}\\b`).test(html), `${c.name}: example doesn't draw .${cls}`);
      assert.ok(css.includes(`.${cls}`), `${c.name}: .${cls} is not in kit.css`);
    }
  }
});

test("the schema check itself rejects wrong input", () => {
  const tile = catalog.components.find((c) => c.name === "Tile").args[0].schema;
  assert.match(check(tile, { value: 1 }).join(), /missing label/);
  assert.match(check(tile, { value: 1, label: "x", status: "red" }).join(), /not one of/);
  assert.match(check(tile, { value: 1, label: "x", colour: "red" }).join(), /unknown field colour/);
  const nav = catalog.components.find((c) => c.name === "Nav").args[0].schema;
  assert.match(check(nav, [["bad id", "Label"]]).join(), /doesn't match/);
});

test("the icon list matches the kit and the status trio is unchanged", () => {
  assert.deepEqual(catalog.defs.icon.enum, Object.keys(GF.ICONS));
  assert.deepEqual(catalog.defs.status.enum, Object.keys(GF.STATUS));
});

test("the new helpers escape their text", () => {
  assert.match(GF.card({ title: "<i>x</i>", text: "<b>y</b>" }), /&lt;i&gt;x&lt;\/i&gt;.*&lt;b&gt;y&lt;\/b&gt;/);
  assert.doesNotMatch(GF.card({ title: "T", pill: true }), /gf-pill/, "no pill without a status");
  assert.match(GF.steps([{ title: "<a>", you: true }]), /gf-num you.*&lt;a&gt;/);
  assert.match(GF.footer({ text: "<x>" }), /&lt;x&gt;/);
});

test("catalog.html is what build-catalog.mjs produces", () => {
  assert.equal(read("catalog.html"), buildCatalog(), "run: node skills/gemsforge-visuals/dashboard/build-catalog.mjs");
});
