import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

// PLAT-245: the client plugin, "My AI Kit extras". Skills a client adds in Codex after the kit (owner decision, 20 Dec 2026: plugin only).
const plugin = "clients/plugin";
const skillsDir = join(plugin, "skills");
const skills = readdirSync(skillsDir);
const kitSkills = readdirSync(join("clients", "kit", "codex", ".agents", "skills"));
const json = (file) => JSON.parse(readFileSync(join(plugin, file), "utf8"));
const pluginText = () => [join(plugin, "README.md"), join(plugin, ".codex-plugin", "plugin.json"), ...skills.map((s) => join(skillsDir, s, "SKILL.md"))]
  .map((f) => [f, readFileSync(f, "utf8")]);

test("the marketplace lists only the client plugin, and the plugin points at its skills", () => {
  // Codex reads a Git marketplace only at the repository's root, so the file lives there and points into clients/plugin.
  const market = JSON.parse(readFileSync(join(".agents", "plugins", "marketplace.json"), "utf8"));
  const manifest = json(join(".codex-plugin", "plugin.json"));
  assert.equal(market.name, "my-ai-kit-extras", "never the owner's gemsforge marketplace name, and named as the client sees it");
  assert.deepEqual(market.plugins.map((p) => p.name), ["my-ai-kit-extras"]);
  assert.deepEqual(market.plugins[0].source, { source: "local", path: "./" + plugin });
  assert.ok(!existsSync(join(plugin, ".agents")), "one marketplace file only");
  assert.equal(manifest.name, "my-ai-kit-extras");
  assert.equal(manifest.skills, "./skills/");
  assert.equal(manifest.version, undefined, "each released commit counts as a new version");
  assert.equal(manifest.repository, "https://github.com/GemsForge/platform", "the public repository, never the owner's private plugin");
  // Owner request (21 Dec 2026): the plugin shows the GemsForge logo, the same file the owner's plugin uses.
  for (const key of ["composerIcon", "logo"]) {
    assert.equal(manifest.interface[key], "./assets/icon.png", key);
    assert.equal(readFileSync(join(plugin, "assets", "icon.png")).subarray(1, 4).toString(), "PNG", `${key}: a PNG file`);
  }
});

test("every plugin skill has the kit's layout and a name of its own", () => {
  assert.ok(skills.includes("make-a-template"));
  for (const name of skills) {
    const md = readFileSync(join(skillsDir, name, "SKILL.md"), "utf8");
    const front = md.match(/^---\nname: (.+)\ndescription: (.+)\n---\n/);
    assert.ok(front, `${name}: frontmatter`);
    assert.equal(front[1], name);
    assert.ok(front[2].length <= 300, `${name}: description is short`);
    assert.match(md, /\n## What I can ask for\n/, `${name}: what I can ask for`);
    assert.match(md, /\n## How you work\n/, `${name}: how you work`);
    assert.match(md, /\n## Never\n- Never /, `${name}: Never list`);
    assert.match(md, /\n## Example\n/, `${name}: example`);
    // One copy: a skill lives in the kit or in the plugin, never both, and my- stays the client's own.
    assert.ok(!kitSkills.includes(name), `${name}: also a kit skill`);
    assert.ok(!name.startsWith("my-"), `${name}: my- is kept for the client's own skills`);
  }
});

test("the guide lists every plugin skill", () => {
  const guide = readFileSync(join(plugin, "README.md"), "utf8");
  const listed = [...guide.split("\n## ")[0].matchAll(/^\| `([a-z-]+)` \|/gm)].map((m) => m[1]);
  assert.deepEqual(listed.sort(), [...skills].sort());
});

test("the plugin holds no personal data or GemsForge-internal rules", () => {
  for (const [file, text] of pluginText()) {
    assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.[\w.]+/, `${file}: email address`);
    assert.doesNotMatch(text, /\b\d{3}-\d{2}-\d{4}\b/, `${file}: SSN-like number`);
    assert.doesNotMatch(text, /\(?\d{3}\)?[ .-]\d{3}-\d{4}/, `${file}: phone number`);
    // Client names and their tools are kept out by review: this repository is public.
    assert.doesNotMatch(text, /staging|QA-PP|pull request|decisions\/0|Rules used/i, `${file}: GemsForge-internal rule`);
  }
});

test("make-a-template checks Templates first, follows the brand and waits for a yes", () => {
  const skill = readFileSync(join(skillsDir, "make-a-template", "SKILL.md"), "utf8");
  assert.match(skill, /^description: Use when I ask for a template, or ask for the same kind of document again/m);
  // Reuse before new.
  assert.match(skill, /\n1\. \*\*Look in `Templates` first:\*\* read my list `Templates\/My templates\.md` and the file names in `Templates`\. If a template already does this job, or most of it, offer to use it or add to it instead of making a new one\./);
  assert.match(skill, /\n- Never make a second template for a job one of mine already does/);
  // Her brand, never invented.
  assert.match(skill, /\n2\. \*\*Read my brand:\*\* .+read `Brand kit\/My brand\.md` and follow it/);
  assert.match(skill, /\n   - \*\*A missing piece:\*\* .+"Not decided yet".+stop and ask me for it, one plain question at a time, as `My filing system\.md` says\./);
  // Review (PLAT-245): a saved answer once broke her brand table with a line break inside a row.
  assert.match(skill, /Keep the file's layout: in a table, the answer stays on its field's one line, with ` \/ ` between its lines\./);
  // Review (PLAT-245): no Templates folder follows the filing map's "No folder for it" rule, and a missing brand file is written whole.
  assert.match(skill, /With no `Templates` folder, my workspace has no business areas: say so, offer to save the template in `To sort`, and tell me I can run the setup again as a business or both workspace\./);
  assert.doesNotMatch(skill, /make one at the top of my workspace/);
  assert.match(skill, /\n   - \*\*No brand file:\*\* .+every field in the list under "My brand file" in `My filing system\.md`, one plain question at a time, with "Not decided yet".+Save it only after my yes\./);
  assert.match(skill, /\n   - \*\*No logo file:\*\* use my business name in plain text and tell me the logo is missing\./);
  assert.match(skill, /\n- Never invent a missing brand piece: not a logo, colour, font, photo, tagline, phone number, address, website or social handle\./);
  // Made-up samples only.
  assert.match(skill, /\n5\. \*\*Made-up samples only:\*\* .+never a real client's name or details and never anything from `Clients`\./);
  assert.match(skill, /\n- Never use a real client's name or details, or anything from `Clients`, in a template or a sample\./);
  // Her yes, then one place and one list.
  assert.match(skill, /\n6\. \*\*Show me the draft and wait for my yes\.\*\* Save nothing before it\./);
  assert.match(skill, /\n8\. \*\*Add it to my list:\*\* `Templates\/My templates\.md`, a table with Template, What it's for, Blanks, Date made and Notes\./);
  assert.match(skill, /\n- Never save, change, rename or move a template or my list before I say yes\./);
  assert.match(skill, /\n- Never delete a template\. A retired one goes to `To sort\/To delete`\./);
  assert.match(skill, /never rewrite the rest of the list/);
  // The example is made up and shows the list row.
  assert.match(skill.split("\n## Example\n")[1], /Sample Business[^]+Sample Client[^]+\(made-up name\)[^]+"Thank-you letter, Thanking a client after a job, /);
});

test("the kit setup never makes or replaces a template or the templates list", () => {
  // The kit ships nothing into Templates and no setup names the list, so a setup run can't write either.
  assert.ok(!existsSync(join("clients", "kit", "codex", "workspace", "Templates")));
  for (const f of ["Setup-MyAI.sh", "Setup-MyAI.ps1"]) assert.doesNotMatch(readFileSync(join("clients", "kit", f), "utf8"), /My templates/);
  const home = mkdtempSync(join(tmpdir(), "gf-client-plugin-"));
  const run = () => spawnSync("bash", [join("clients", "kit", "Setup-MyAI.sh"), "--home", home, "--no-pause", "--type", "business"], { encoding: "utf8" });
  assert.equal(run().status, 0);
  const templates = join(home, "My AI Workspace", "Templates");
  assert.deepEqual(readdirSync(templates), [], "a fresh business workspace starts with an empty Templates folder");
  mkdirSync(templates, { recursive: true });
  writeFileSync(join(templates, "My templates.md"), "my list\n");
  writeFileSync(join(templates, "Thank-you letter.md"), "my letter\n");
  const again = run();
  assert.equal(again.status, 0, again.stderr);
  assert.equal(readFileSync(join(templates, "My templates.md"), "utf8"), "my list\n");
  assert.equal(readFileSync(join(templates, "Thank-you letter.md"), "utf8"), "my letter\n");
  assert.deepEqual(readdirSync(templates).sort(), ["My templates.md", "Thank-you letter.md"]);
});
