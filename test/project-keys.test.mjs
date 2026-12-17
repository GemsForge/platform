import { test } from "node:test";
import assert from "node:assert/strict";
import { branchRef, contentText, keyFor, parseKeys, titleRef } from "../scripts/project-keys.mjs";

test("keys come from commit-policy.json and are matched case-insensitively", () => {
  const keys = parseKeys(JSON.stringify({ types: ["feat"], keys: { "GemsForge/professional-portfolio": "PORT", "GemsForge/bad": "port", "not a repo": "WIKI" } }));
  assert.deepEqual(keys, { "GemsForge/professional-portfolio": "PORT" });
  assert.equal(keyFor("gemsforge/Professional-Portfolio", keys), "PORT");
  assert.equal(keyFor("GemsForge/elsewhere", keys), "");
});

test("a policy file without keys, or one that doesn't parse, gives no keys", () => {
  assert.deepEqual(parseKeys(JSON.stringify({ types: ["feat"] })), {});
  assert.deepEqual(parseKeys("not json"), {});
  assert.deepEqual(parseKeys(JSON.stringify({ keys: ["PORT"] })), {});
});

test("references use the key when there is one and fall back to the number", () => {
  assert.equal(titleRef(399, "PORT"), "PORT-399");
  assert.equal(titleRef(399), "#399");
  assert.equal(branchRef(399, "PORT"), "PORT-399");
  assert.equal(branchRef(399), "399");
});

test("contents API answers are decoded from base64", () => {
  const text = JSON.stringify({ keys: { "GemsForge/ui": "GFUI" } });
  assert.equal(contentText({ encoding: "base64", content: Buffer.from(text).toString("base64") }), text);
});
