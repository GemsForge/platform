import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { PassThrough } from "node:stream";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkValue, classicTokenUrl, day, githubOptions, GITHUB_TOKEN, parseEnvPair, parseName, parseTarget, redact, redactAll, redactedPipe, run, TokenError, writeEnvLine } from "../skills/keychain-tokens/scripts/token.mjs";
import { skillLayer } from "../scripts/workspace-sync.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const skill = join(root, "skills/keychain-tokens");
const script = join(skill, "scripts/token.mjs");
const fakes = join(root, "test/fixtures/keychain-fakes");
// A made-up value; nothing here is a real token.
const VALUE = "tk_TEST_0123456789abcdefghijklmnop";

function setup() {
  const dir = mkdtempSync(join(tmpdir(), "gf-tokens-"));
  const home = join(dir, "home");
  mkdirSync(home);
  const env = {
    ...process.env,
    HOME: home,
    PATH: `${fakes}:${process.env.PATH}`,
    GEMSFORGE_TOKEN_BIN: fakes,
    FAKE_LOG: join(dir, "calls.jsonl"),
    FAKE_KEYCHAIN: join(dir, "keychain.json"),
    FAKE_CLIPBOARD: `${VALUE}\n`,
  };
  const cli = (args, { input = "", cwd = dir, extra = {} } = {}) => {
    const r = spawnSync(process.execPath, [script, ...args], { input, cwd, encoding: "utf8", env: { ...env, ...extra } });
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  const calls = () => (existsSync(env.FAKE_LOG) ? readFileSync(env.FAKE_LOG, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
  const keychain = () => (existsSync(env.FAKE_KEYCHAIN) ? JSON.parse(readFileSync(env.FAKE_KEYCHAIN, "utf8")) : {});
  return { dir, home, env, cli, calls, keychain };
}

/** The value never shows in our output, in any argument, or in the index. */
function neverShown(s, ...outputs) {
  for (const o of outputs) assert.ok(!String(o).includes(VALUE), `value shown in output: ${o}`);
  for (const c of s.calls()) assert.ok(!c.args.join(" ").includes(VALUE), `value in ${c.tool} arguments`);
  const index = join(s.home, ".gemsforge/tokens.json");
  if (existsSync(index)) assert.ok(!readFileSync(index, "utf8").includes(VALUE), "value in the index");
}

test("names follow <service>/<purpose> and map to Keychain service gemsforge-<service>, like the notebook token", () => {
  assert.deepEqual(parseName("notebooks/notebook MCP bridge"), { name: "notebooks/notebook MCP bridge", service: "gemsforge-notebooks", account: "notebook MCP bridge" });
  assert.deepEqual(parseName("cloudflare/workers deploy"), { name: "cloudflare/workers deploy", service: "gemsforge-cloudflare", account: "workers deploy" });
  for (const bad of ["", "cloudflare", "Cloudflare/x", "cf/", "cf/a/b", 'cf/a"b', "cf/a\nb", `cf/${"x".repeat(81)}`]) {
    assert.throws(() => parseName(bad), TokenError, bad);
  }
});

test("values: one line, no quotes or backslashes, and error messages never include them", () => {
  assert.equal(checkValue(VALUE), VALUE);
  assert.equal(checkValue("x".repeat(3000)), "x".repeat(3000));
  for (const bad of ["", "a\nb", "a b", 'a"b', "a\\b", "tök", "x".repeat(3001), `${"x".repeat(2990)} error -25300`]) {
    assert.throws(() => checkValue(bad), (e) => e instanceof TokenError && !e.message.includes(bad || "\u0000"));
  }
  assert.equal(redact(`gh: bad ${VALUE} here ${VALUE}`, VALUE), "gh: bad [redacted] here [redacted]");
});

test("targets parse, keep colons in folders and paths, and refuse anything else", () => {
  assert.deepEqual(parseTarget("gh:GemsForge/platform:NOTEBOOK_TOKEN"), { kind: "gh", repo: "GemsForge/platform", secret: "NOTEBOOK_TOKEN", environment: undefined });
  assert.equal(parseTarget("gh:o/r:X@production").environment, "production");
  assert.deepEqual(parseTarget("wrangler:API_KEY@staging:/a:b/worker"), { kind: "wrangler", secret: "API_KEY", env: "staging", folder: "/a:b/worker" });
  assert.deepEqual(parseTarget("env:/a:b/.env.local:API_KEY"), { kind: "env", path: "/a:b/.env.local", variable: "API_KEY" });
  assert.deepEqual(parseTarget("lookup"), { kind: "lookup" });
  for (const bad of ["gh:repo:X", "gh:o/r:1X", "wrangler:", "env:.env", "env:.env:A-B", "s3:x", ""]) assert.throws(() => parseTarget(bad), TokenError, bad);
});

test("save from the clipboard stores the value through security -i on stdin, clears the clipboard and never shows it", () => {
  const s = setup();
  const r = s.cli(["save", "cloudflare/workers deploy", "--from-clipboard"]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Saved cloudflare\/workers deploy in the Keychain \(service gemsforge-cloudflare, account workers deploy\)/);
  assert.match(r.out, /Cleared the clipboard/);
  assert.deepEqual(s.keychain(), { "gemsforge-cloudflare|workers deploy": VALUE });
  const add = s.calls().find((c) => c.tool === "security" && c.args[0] === "-i");
  assert.deepEqual(add.args, ["-i"]);
  assert.match(add.stdin, /^add-generic-password -U -s "gemsforge-cloudflare" -a "workers deploy"/);
  assert.equal(readFileSync(`${s.env.FAKE_KEYCHAIN}.clipboard`, "utf8"), "");
  const index = JSON.parse(readFileSync(join(s.home, ".gemsforge/tokens.json"), "utf8"));
  assert.deepEqual(index.tokens["cloudflare/workers deploy"], { service: "gemsforge-cloudflare", account: "workers deploy", saved: day(), rotated: null, applied: [] });
  assert.equal(statSync(join(s.home, ".gemsforge/tokens.json")).mode & 0o777, 0o600);
  neverShown(s, r.out, r.err);
  // A second save is refused: rotate replaces.
  const again = s.cli(["save", "cloudflare/workers deploy", "--from-clipboard"]);
  assert.equal(again.code, 1);
  assert.match(again.err, /already saved; use rotate/);
});

test("save from stdin, or from a file, keeps the file unless the owner says yes in a terminal", () => {
  const s = setup();
  assert.equal(s.cli(["save", "github/actions deploy", "--stdin"], { input: `${VALUE}\n` }).code, 0);
  const file = join(s.dir, "token.txt");
  writeFileSync(file, `\n${VALUE}\n`);
  const r = s.cli(["save", "resend/inbox agent", "--from-file", file]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Kept .*token\.txt/);
  assert.ok(existsSync(file), "no terminal, so the file stays");
  const envFile = join(s.dir, ".env");
  writeFileSync(envFile, `OTHER=1\nexport API_KEY="${VALUE}"\n`);
  assert.equal(s.cli(["save", "openai/evals", "--from-file", envFile, "--key", "API_KEY"]).code, 0);
  assert.equal(s.cli(["save", "openai/two", "--from-file", envFile]).code, 1, "two lines need --key");
  assert.deepEqual(Object.values(s.keychain()), [VALUE, VALUE, VALUE]);
  neverShown(s, r.out, r.err);
});

test("with no source and no terminal it says how to give one; it never waits on stdin", () => {
  const s = setup();
  const r = s.cli(["save", "github/x"]);
  assert.equal(r.code, 1);
  assert.match(r.err, /No terminal to type into\. Copy the token and use --from-clipboard/);
  assert.deepEqual(s.keychain(), {});
});

test("in a terminal: the hidden prompt is used, and a file is deleted only on a yes", async () => {
  const s = setup();
  const said = [];
  let asked = 0;
  const io = (answer) => ({ tty: true, hidden: async () => VALUE, yes: async () => (asked++, answer) });
  await run(["save", "github/prompted"], { env: s.env, home: s.home, out: (x) => said.push(x), io: io(false) });
  assert.equal(s.keychain()["gemsforge-github|prompted"], VALUE);
  const file = join(s.dir, "t.txt");
  writeFileSync(file, VALUE);
  await run(["save", "github/kept", "--from-file", file], { env: s.env, home: s.home, out: (x) => said.push(x), io: io(false) });
  assert.ok(existsSync(file));
  await run(["save", "github/deleted", "--from-file", file], { env: s.env, home: s.home, out: (x) => said.push(x), io: io(true) });
  assert.ok(!existsSync(file));
  assert.equal(asked, 2);
  neverShown(s, said.join("\n"));
});

test("apply sends the value to gh and wrangler on stdin, keeps their output back, and records where it went", () => {
  const s = setup();
  s.cli(["save", "cloudflare/workers deploy", "--from-clipboard"]);
  const worker = join(s.dir, "worker");
  mkdirSync(worker);
  const r = s.cli(["apply", "cloudflare/workers deploy", "--to", "gh:GemsForge/platform:CF_TOKEN@staging", "--to", `wrangler:CF_TOKEN@staging:${worker}`]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Set GitHub secret CF_TOKEN in GemsForge\/platform \(environment staging\)/);
  assert.match(r.out, /Set Worker secret CF_TOKEN \(env staging\)/);
  const gh = s.calls().find((c) => c.tool === "gh");
  assert.deepEqual(gh.args, ["secret", "set", "CF_TOKEN", "--repo", "GemsForge/platform", "--env", "staging"]);
  assert.equal(gh.stdin, VALUE);
  const wr = s.calls().find((c) => c.tool === "wrangler");
  assert.deepEqual(wr.args, ["secret", "put", "CF_TOKEN", "--env", "staging"]);
  assert.equal(wr.stdin, VALUE);
  assert.equal(wr.cwd, execFileSync("realpath", [worker], { encoding: "utf8" }).trim());
  const list = s.cli(["list"]);
  assert.match(list.out, /\| cloudflare\/workers deploy \| gemsforge-cloudflare \| workers deploy \| .* \| – \| yes \| gh:GemsForge\/platform:CF_TOKEN@staging<br>wrangler:CF_TOKEN@staging:/);
  neverShown(s, r.out, r.err, list.out);
});

test("a failing gh or wrangler shows its error with the value redacted", () => {
  const s = setup();
  s.cli(["save", "github/x", "--from-clipboard"]);
  const r = s.cli(["apply", "github/x", "--to", "gh:o/r:X"], { extra: { FAKE_FAIL: "gh" } });
  assert.equal(r.code, 1);
  assert.match(r.err, /gh failed: gh: rejected value \[redacted\]/);
  neverShown(s, r.out, r.err);
});

test("apply to a .env writes one owner-only line, only in a git-ignored file or outside a repository", () => {
  const s = setup();
  s.cli(["save", "resend/api", "--from-clipboard"]);
  const repo = join(s.dir, "repo");
  mkdirSync(repo);
  execFileSync("git", ["init", "-q", repo]);
  writeFileSync(join(repo, ".gitignore"), ".env.local\n");
  // Not ignored: refused.
  const refused = s.cli(["apply", "resend/api", "--to", `env:${join(repo, ".env")}:RESEND_API_KEY`]);
  assert.equal(refused.code, 1);
  assert.match(refused.err, /isn't git-ignored; add it to \.gitignore first/);
  assert.ok(!existsSync(join(repo, ".env")));
  // Tracked, even if ignored later: refused.
  writeFileSync(join(repo, ".env.example"), "RESEND_API_KEY=\n");
  execFileSync("git", ["-C", repo, "add", ".env.example"]);
  writeFileSync(join(repo, ".gitignore"), ".env.local\n.env.example\n");
  assert.match(s.cli(["apply", "resend/api", "--to", `env:${join(repo, ".env.example")}:RESEND_API_KEY`]).err, /is tracked by git/);
  // Ignored: written, then replaced in place, other lines kept.
  const local = join(repo, ".env.local");
  writeFileSync(local, "A=1\nRESEND_API_KEY=old\nB=2\n");
  const r = s.cli(["apply", "resend/api", "--to", `env:${local}:RESEND_API_KEY`]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Replaced RESEND_API_KEY in .*\.env\.local \(git-ignored, owner-only\)/);
  assert.equal(readFileSync(local, "utf8"), `A=1\nRESEND_API_KEY=${VALUE}\nB=2\n`);
  assert.equal(statSync(local).mode & 0o777, 0o600);
  s.cli(["apply", "resend/api", "--to", `env:${local}:RESEND_API_KEY`]);
  assert.equal(readFileSync(local, "utf8").match(/RESEND_API_KEY=/g).length, 1);
  // Outside a repository: allowed.
  mkdirSync(join(s.dir, "loose"));
  const loose = join(s.dir, "loose", ".env");
  assert.equal(s.cli(["apply", "resend/api", "--to", `env:${loose}:K`]).code, 0);
  assert.match(readFileSync(loose, "utf8"), /^K=/);
  // Only env files by name.
  assert.match(s.cli(["apply", "resend/api", "--to", `env:${join(s.dir, "loose", "config.txt")}:K`]).err, /isn't an env file/);
  neverShown(s, r.out, r.err, refused.err);
});

test("env: links are refused, so the token can't land in a tracked file the link points to", () => {
  const s = setup();
  s.cli(["save", "resend/api", "--from-clipboard"]);
  const repo = join(s.dir, "repo");
  mkdirSync(repo);
  execFileSync("git", ["init", "-q", repo]);
  writeFileSync(join(repo, "config.txt"), "tracked\n");
  writeFileSync(join(repo, ".gitignore"), ".env\n");
  execFileSync("git", ["-C", repo, "add", "config.txt", ".gitignore"]);
  symlinkSync(join(repo, "config.txt"), join(repo, ".env"));
  mkdirSync(join(s.dir, "out"));
  symlinkSync(join(repo, "config.txt"), join(s.dir, "out", ".env"));
  for (const link of [join(repo, ".env"), join(s.dir, "out", ".env")]) {
    const r = s.cli(["apply", "resend/api", "--to", `env:${link}:K`]);
    assert.equal(r.code, 1, link);
    assert.match(r.err, /is a link; give the file itself/);
  }
  assert.equal(readFileSync(join(repo, "config.txt"), "utf8"), "tracked\n");
  // A token file that's a link is kept, even on a yes: deleting the link would leave the token behind.
  const real = join(s.dir, "real.txt");
  writeFileSync(real, VALUE);
  symlinkSync(real, join(s.dir, "link.txt"));
  const r = s.cli(["save", "github/linked", "--from-file", join(s.dir, "link.txt")]);
  assert.match(r.out, /it's a link, and the token is in the file it points to/);
  assert.ok(existsSync(real));
  neverShown(s, r.out);
});

test("without git, env: refuses rather than guessing the file is safe", () => {
  const s = setup();
  s.cli(["save", "resend/api", "--from-clipboard"]);
  mkdirSync(join(s.dir, "p"));
  const r = s.cli(["apply", "resend/api", "--to", `env:${join(s.dir, "p", ".env")}:K`], { extra: { PATH: `${fakes}:${dirname(process.execPath)}` } });
  assert.equal(r.code, 1);
  assert.match(r.err, /git isn't available/);
  assert.ok(!existsSync(join(s.dir, "p", ".env")));
  // A git that runs but fails (a shim, say) is refused too.
  const broken = join(s.dir, "broken-git");
  mkdirSync(broken);
  writeFileSync(join(broken, "git"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
  const shim = s.cli(["apply", "resend/api", "--to", `env:${join(s.dir, "p", ".env")}:K`], { extra: { PATH: `${broken}:${fakes}:${dirname(process.execPath)}:/bin` } });
  assert.equal(shim.code, 1);
  assert.match(shim.err, /git didn't answer/);
  assert.ok(!existsSync(join(s.dir, "p", ".env")));
});

test("a corrupt index, --to on rotate, and a failed clipboard clear are each reported", () => {
  const s = setup();
  assert.match(s.cli(["rotate", "github/x", "--from-clipboard", "--to", "lookup"]).err, /--to goes with apply, save, create or new; after rotate, use --reapply/);
  const cleared = s.cli(["save", "github/x", "--from-clipboard"], { extra: { FAKE_FAIL: "pbcopy" } });
  assert.match(cleared.out, /Couldn't clear the clipboard/);
  mkdirSync(join(s.home, ".gemsforge"), { recursive: true });
  writeFileSync(join(s.home, ".gemsforge/tokens.json"), "{ broken");
  const list = s.cli(["list"]);
  assert.equal(list.code, 1);
  assert.match(list.err, /isn't valid JSON/);
});

test("writeEnvLine quotes values a shell would change, and drops duplicate lines", () => {
  const dir = mkdtempSync(join(tmpdir(), "gf-tokens-env-"));
  const f = join(dir, ".env");
  writeFileSync(f, "K=1\nexport K=2\nZ=3");
  assert.equal(writeEnvLine(f, "K", "ab$c`d#e"), "replaced");
  assert.equal(readFileSync(f, "utf8"), "K='ab$c`d#e'\nZ=3\n");
  assert.throws(() => writeEnvLine(f, "K", "it's"), /single quote/);
});

test("replacing an exported .env line keeps its export, and only then (#314)", () => {
  const file = join(setup().dir, ".env");
  for (const [before, after] of [
    ["export KEY=old\nB=2\n", `export KEY=${VALUE}\nB=2\n`],
    ["KEY=old\nexport B=2\n", `KEY=${VALUE}\nexport B=2\n`],
  ]) {
    writeFileSync(file, before);
    assert.equal(writeEnvLine(file, "KEY", VALUE), "replaced");
    assert.equal(readFileSync(file, "utf8"), after);
  }
});

test("save --key never offers to delete the file, which may hold other settings (#314)", async () => {
  const s = setup();
  const file = join(s.dir, ".env");
  const text = `OTHER=1\nAPI_KEY=${VALUE}\n`;
  writeFileSync(file, text);
  const r = await inProcess(s, ["save", "openai/x", "--from-file", file, "--key", "API_KEY"], { tty: true, answer: true });
  assert.equal(r.code, 0);
  assert.match(r.out, /only API_KEY was saved/);
  assert.equal(readFileSync(file, "utf8"), text);
  neverShown(s, r.out);
});

test("lookup prints the command a tool runs at run time, never the value, and needs no Keychain read", () => {
  const s = setup();
  s.cli(["save", "notebooks/notebook MCP bridge", "--from-clipboard"]);
  const before = s.calls().length;
  const r = s.cli(["apply", "notebooks/notebook MCP bridge", "--to", "lookup"]);
  assert.equal(r.code, 0);
  assert.equal(r.out.trim(), "Run at run time: security find-generic-password -s gemsforge-notebooks -a 'notebook MCP bridge' -w");
  assert.equal(s.calls().length, before);
});

test("track adds an item already in the Keychain without reading its value; list marks missing items", () => {
  const s = setup();
  writeFileSync(s.env.FAKE_KEYCHAIN, JSON.stringify({ "gemsforge-notebooks|notebook MCP bridge": VALUE }));
  const r = s.cli(["track", "notebooks/notebook MCP bridge"]);
  assert.equal(r.code, 0, r.err);
  assert.ok(s.calls().every((c) => !c.args.includes("-w")), "track never asks for the value");
  assert.equal(s.cli(["track", "notebooks/other"]).code, 1);
  writeFileSync(s.env.FAKE_KEYCHAIN, "{}");
  assert.match(s.cli(["list"]).out, /\| notebooks\/notebook MCP bridge \| gemsforge-notebooks \| notebook MCP bridge \| before tracking \| – \| \*\*missing\*\* \| – \|/);
  neverShown(s, r.out);
});

test("rotate replaces the value, dates it, and re-applies where it went only with --reapply", () => {
  const s = setup();
  s.cli(["save", "github/actions", "--from-clipboard"]);
  s.cli(["apply", "github/actions", "--to", "gh:o/r:TOKEN"]);
  assert.equal(s.cli(["rotate", "github/missing", "--from-clipboard"]).code, 1);
  const NEW = "tk_TEST_rotated_zyxwvutsrqponm";
  const r = s.cli(["rotate", "github/actions", "--from-clipboard"], { extra: { FAKE_CLIPBOARD: NEW } });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Applied before to: gh:o\/r:TOKEN\. Run again with --reapply/);
  assert.equal(s.keychain()["gemsforge-github|actions"], NEW);
  const again = s.cli(["rotate", "github/actions", "--from-clipboard", "--reapply"], { extra: { FAKE_CLIPBOARD: NEW } });
  assert.match(again.out, /Set GitHub secret TOKEN in o\/r/);
  assert.equal(s.calls().filter((c) => c.tool === "gh").at(-1).stdin, NEW);
  assert.match(s.cli(["list"]).out, new RegExp(`\\| ${day()} \\| ${day()} \\| yes \\|`));
  // One target failing doesn't stop the others, and the failures are named.
  s.cli(["apply", "github/actions", "--to", `wrangler:TOKEN:${s.dir}`]);
  const partial = s.cli(["rotate", "github/actions", "--from-clipboard", "--reapply"], { extra: { FAKE_FAIL: "gh" } });
  assert.equal(partial.code, 1);
  assert.match(partial.out, /Couldn't update gh:o\/r:TOKEN/);
  assert.match(partial.out, /Set Worker secret TOKEN/);
  assert.match(partial.err, /these still have the old value: gh:o\/r:TOKEN/);
  assert.ok(!again.out.includes(NEW) && !r.out.includes(NEW));
  neverShown(s, r.out, again.out);
});

test("keychain-tokens is a core skill with the never-show rule, evals and a README row", () => {
  const text = readFileSync(join(skill, "SKILL.md"), "utf8");
  assert.equal(skillLayer(text), "core");
  assert.match(text, /^name: keychain-tokens$/m);
  assert.match(text, /\*\*Never:\*\* read, print, echo or paste a token's value/);
  assert.match(text, /<service>\/<purpose>/);
  for (const command of ["exec --env", "create", "delete", "--revoke", "--yes"]) assert.ok(text.includes(command), `SKILL.md covers ${command}`);
  assert.match(text, /GitHub has no API/);
  const cases = readdirSync(join(skill, "evals"));
  assert.ok(cases.length >= 2 && cases.length <= 3);
  for (const name of cases) assert.match(readFileSync(join(skill, "evals", name, "case.yaml"), "utf8"), new RegExp(`^schema_version: "1.1"\\nname: ${name}\\n`));
  assert.match(readFileSync(join(root, "README.md"), "utf8"), /`keychain-tokens`/);
});

// ---- delete, exec and create (#269) --------------------------------------------------------------------------------

const ADMIN = "tk_TEST_admin_9876543210qwertyuiop";
const NEW = "re_TEST_created_abcdefghij0123456789";

/** A stand-in provider API on localhost. `answer(req, body)` returns [status, json]; every request is recorded. */
async function fakeApi(answer) {
  const seen = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const parsed = body ? JSON.parse(body) : null;
      seen.push({ method: req.method, url: req.url, auth: req.headers.authorization, body: parsed });
      const [status, json] = answer(req, parsed);
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(json));
    });
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { url: `http://127.0.0.1:${server.address().port}`, seen, close: () => new Promise((done) => server.close(done)) };
}

/** run() in this process, so the fake API can answer; no terminal unless asked. */
async function inProcess(s, argv, { extra = {}, tty = false, answer = false } = {}) {
  const said = [];
  try {
    const code = await run(argv, { env: { ...s.env, ...extra }, home: s.home, out: (x) => said.push(x), io: { tty, hidden: async () => "", yes: async () => answer } });
    return { code, out: said.join("\n"), err: "" };
  } catch (error) {
    if (!(error instanceof TokenError)) throw error;
    return { code: 1, out: said.join("\n"), err: error.message };
  }
}

test("delete removes the Keychain item and index entry on a yes, names where it was applied, and refuses otherwise", async () => {
  const s = setup();
  s.cli(["save", "github/actions", "--from-clipboard"]);
  s.cli(["apply", "github/actions", "--to", "gh:o/r:TOKEN"]);
  const refused = s.cli(["delete", "github/actions"]);
  assert.equal(refused.code, 1);
  assert.match(refused.err, /delete removes github\/actions from the Keychain, which can't be undone\. Ask the owner, then run again with --yes/);
  assert.equal(s.keychain()["gemsforge-github|actions"], VALUE);
  const no = await inProcess(s, ["delete", "github/actions"], { tty: true, answer: false });
  assert.match(no.err, /Stopped; nothing changed/);
  assert.equal(s.keychain()["gemsforge-github|actions"], VALUE);
  const before = s.calls().length;
  const r = s.cli(["delete", "github/actions", "--yes"]);
  assert.equal(r.code, 0, r.err);
  assert.ok(s.calls().slice(before).every((c) => !c.args.includes("-w")), "delete never reads the value");
  assert.ok(s.calls().slice(before).some((c) => c.args[0] === "delete-generic-password"));
  assert.match(r.out, /Deleted github\/actions from the Keychain\./);
  assert.match(r.out, /These still hold it: gh:o\/r:TOKEN\. Remove or replace it there\./);
  assert.deepEqual(s.keychain(), {});
  assert.deepEqual(JSON.parse(readFileSync(join(s.home, ".gemsforge/tokens.json"), "utf8")).tokens, {});
  assert.match(s.cli(["delete", "github/actions", "--yes"]).err, /No token github\/actions/);
  s.cli(["save", "github/plain", "--from-clipboard"]);
  assert.match(s.cli(["delete", "github/plain", "--revoke", "--yes"]).err, /wasn't made by create/);
  assert.match(s.cli(["save", "github/x", "--from-clipboard", "--yes"]).err, /--yes goes with create or delete/);
  neverShown(s, r.out, r.err, refused.err);
});

test("exec passes tokens as environment variables only, redacts them in stdout and stderr, and keeps the exit code", () => {
  const s = setup();
  s.cli(["save", "cloudflare/deploy", "--from-clipboard"]);
  s.cli(["save", "resend/api", "--stdin"], { input: "re_TEST_second_value_0000000000" });
  const script = [
    "console.log('cf=' + process.env.CF_API_TOKEN + ' resend=' + process.env.RESEND_API_KEY);",
    "console.error('err ' + process.env.CF_API_TOKEN);",
    "process.stdout.write('tail:' + process.env.CF_API_TOKEN);",
    "process.exit(3);",
  ].join("");
  const r = s.cli(["exec", "--env", "CF_API_TOKEN=cloudflare/deploy", "--env", "RESEND_API_KEY=resend/api", "--", process.execPath, "-e", script]);
  assert.equal(r.code, 3, r.err);
  assert.equal(r.out, "cf=[redacted] resend=[redacted]\ntail:[redacted]");
  assert.equal(r.err, "err [redacted]\n");
  assert.ok(!r.out.includes("re_TEST_second_value"));
  assert.equal(s.cli(["exec", "--env", "X=cloudflare/deploy", "--", process.execPath, "-e", "process.exit(0)"]).code, 0);
  assert.match(s.cli(["exec", "--env", "X=cloudflare/deploy"]).err, /needs the command after --/);
  assert.match(s.cli(["exec", "--", "true"]).err, /needs at least one --env/);
  assert.match(s.cli(["exec", "--env", "X=cloudflare/missing", "--", "true"]).err, /No Keychain item for cloudflare\/missing/);
  assert.match(s.cli(["exec", "--env", "1X=a/b", "--", "true"]).err, /--env is VAR=/);
  assert.match(s.cli(["apply", "cloudflare/deploy", "--env", "X=a/b"]).err, /--env and -- go with exec/);
  assert.deepEqual(parseEnvPair("CF=cloudflare/workers deploy").token.account, "workers deploy");
  assert.equal(redactAll("ab abc", ["ab", "abc"]), "[redacted] [redacted]");
  neverShown(s, r.out, r.err);
});

test("create at Resend sends the admin token only as a header, stores the new key unseen, and delete --revoke revokes it", async () => {
  const s = setup();
  writeFileSync(s.env.FAKE_KEYCHAIN, JSON.stringify({ "gemsforge-resend|admin": ADMIN }));
  const api = await fakeApi((req) => (req.method === "POST" ? [200, { id: "key_123", token: NEW }] : [200, { object: "api_key", id: "key_123", deleted: true }]));
  const extra = { GEMSFORGE_TOKEN_RESEND_API: api.url };
  try {
    const refused = await inProcess(s, ["create", "resend/inbox agent", "--using", "resend/admin", "--domain", "dom_1"], { extra });
    assert.match(refused.err, /create makes a real key at resend: a resend key "resend\/inbox agent" \(sending_access for domain dom_1\) with resend\/admin\. Ask the owner, then run again with --yes/);
    assert.equal(api.seen.length, 0);
    const r = await inProcess(s, ["create", "resend/inbox agent", "--using", "resend/admin", "--domain", "dom_1", "--yes"], { extra });
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, /Created resend\/inbox agent at resend \(key ID key_123\) and saved it in the Keychain/);
    assert.deepEqual(api.seen[0], { method: "POST", url: "/api-keys", auth: `Bearer ${ADMIN}`, body: { name: "resend/inbox agent", permission: "sending_access", domain_id: "dom_1" } });
    assert.equal(s.keychain()["gemsforge-resend|inbox agent"], NEW);
    const entry = JSON.parse(readFileSync(join(s.home, ".gemsforge/tokens.json"), "utf8")).tokens["resend/inbox agent"];
    assert.deepEqual(entry.created, { provider: "resend", id: "key_123", using: "resend/admin" });
    assert.match((await inProcess(s, ["create", "resend/inbox agent", "--using", "resend/admin", "--yes"], { extra })).err, /already saved/);
    const del = await inProcess(s, ["delete", "resend/inbox agent", "--revoke", "--yes"], { extra });
    assert.equal(del.code, 0, del.err);
    assert.match(del.out, /Revoked key key_123 at resend\.\nDeleted resend\/inbox agent from the Keychain\./);
    assert.deepEqual(api.seen.at(-1), { method: "DELETE", url: "/api-keys/key_123", auth: `Bearer ${ADMIN}`, body: null });
    assert.equal(s.keychain()["gemsforge-resend|inbox agent"], undefined);
    for (const o of [r.out, refused.err, del.out, readFileSync(join(s.home, ".gemsforge/tokens.json"), "utf8")]) assert.ok(!o.includes(NEW) && !o.includes(ADMIN));
    for (const c of s.calls()) assert.ok(![NEW, ADMIN].some((v) => c.args.join(" ").includes(v)), `a value in ${c.tool} arguments`);
    assert.match((await inProcess(s, ["create", "resend/x", "--using", "resend/admin", "--permission", "owner", "--yes"], { extra })).err, /full_access or sending_access/);
    assert.match((await inProcess(s, ["create", "resend/x", "--using", "resend/admin", "--permission", "full_access", "--domain", "d", "--yes"], { extra })).err, /only with sending_access/);
    assert.match((await inProcess(s, ["create", "resend/x", "--using", "resend/admin", "--account", "a", "--yes"], { extra })).err, /--account doesn't apply to resend/);
  } finally {
    await api.close();
  }
});

test("a failed revoke keeps the local copy, and a provider error never shows a token", async () => {
  const s = setup();
  writeFileSync(s.env.FAKE_KEYCHAIN, JSON.stringify({ "gemsforge-resend|admin": ADMIN }));
  let fail = false;
  const api = await fakeApi((req) => (fail ? [401, { message: `bad key ${ADMIN}` }] : [200, { id: "key_9", token: NEW }]));
  const extra = { GEMSFORGE_TOKEN_RESEND_API: api.url };
  try {
    await inProcess(s, ["create", "resend/kept", "--using", "resend/admin", "--yes"], { extra });
    fail = true;
    const r = await inProcess(s, ["delete", "resend/kept", "--revoke", "--yes"], { extra });
    assert.equal(r.code, 1);
    assert.match(r.err, /refused DELETE \(HTTP 401\): bad key \[redacted\]/);
    assert.equal(s.keychain()["gemsforge-resend|kept"], NEW, "the local copy stays when revoking fails");
    const c = await inProcess(s, ["create", "resend/other", "--using", "resend/admin", "--yes"], { extra });
    assert.match(c.err, /refused POST \(HTTP 401\): bad key \[redacted\]/);
    assert.ok(!r.err.includes(ADMIN) && !c.err.includes(ADMIN));
  } finally {
    await api.close();
  }
});

test("a created key the Keychain can't take is revoked at once", async () => {
  const s = setup();
  writeFileSync(s.env.FAKE_KEYCHAIN, JSON.stringify({ "gemsforge-resend|admin": ADMIN }));
  const api = await fakeApi((req) => (req.method === "POST" ? [200, { id: "key_bad", token: "re TEST has a space" }] : [200, { deleted: true }]));
  try {
    const r = await inProcess(s, ["create", "resend/odd", "--using", "resend/admin", "--yes"], { extra: { GEMSFORGE_TOKEN_RESEND_API: api.url } });
    assert.equal(r.code, 1);
    assert.match(r.err, /has a space.*The new key was revoked, so nothing is left behind\./);
    assert.deepEqual(api.seen.map((x) => `${x.method} ${x.url}`), ["POST /api-keys", "DELETE /api-keys/key_bad"]);
    assert.equal(s.keychain()["gemsforge-resend|odd"], undefined);
  } finally {
    await api.close();
  }
});

test("create at Cloudflare looks up permission groups by name and scopes account and zone groups to the account", async () => {
  const s = setup();
  writeFileSync(s.env.FAKE_KEYCHAIN, JSON.stringify({ "gemsforge-cloudflare|token maker": ADMIN }));
  const groups = [
    { id: "g_workers", name: "Workers Scripts Write", scopes: ["com.cloudflare.api.account"] },
    { id: "g_dns", name: "DNS Write", scopes: ["com.cloudflare.api.account.zone"] },
    { id: "g_r2", name: "Workers R2 Storage Bucket Item Write", scopes: ["com.cloudflare.edge.r2.bucket"] },
    { id: "g_locked", name: "Billing Write", scopes: ["com.cloudflare.api.account"], is_selectable: false },
  ];
  const api = await fakeApi((req) => {
    const url = new URL(req.url, "http://x");
    if (req.method === "GET") return [200, { success: true, errors: [], messages: [], result: groups.filter((g) => g.name === url.searchParams.get("name")) }];
    return [200, { success: true, errors: [], messages: [], result: { id: "tok_1", name: "x", value: "cfat_TEST_value_0123456789abcdefghijklmnopqrstu" } }];
  });
  const extra = { GEMSFORGE_TOKEN_CLOUDFLARE_API: api.url };
  const base = ["--using", "cloudflare/token maker", "--account", "acc1", "--yes"];
  try {
    const r = await inProcess(s, ["create", "cloudflare/workers deploy", ...base, "--permission", "Workers Scripts Write", "--permission", "DNS Write", "--expires", "2099-06-30"], { extra });
    assert.equal(r.code, 0, r.err);
    const post = api.seen.find((x) => x.method === "POST");
    assert.equal(post.url, "/accounts/acc1/tokens");
    assert.equal(post.auth, `Bearer ${ADMIN}`);
    assert.deepEqual(post.body, {
      name: "cloudflare/workers deploy",
      policies: [
        { effect: "allow", resources: { "com.cloudflare.api.account.acc1": "*" }, permission_groups: [{ id: "g_workers" }] },
        { effect: "allow", resources: { "com.cloudflare.api.account.acc1": { "com.cloudflare.api.account.zone.*": "*" } }, permission_groups: [{ id: "g_dns" }] },
      ],
      expires_on: "2099-06-30T00:00:00Z",
    });
    assert.match(api.seen[0].url, /^\/accounts\/acc1\/tokens\/permission_groups\?name=Workers%20Scripts%20Write$/);
    assert.ok(s.keychain()["gemsforge-cloudflare|workers deploy"].startsWith("cfat_TEST"));
    const zone = await inProcess(s, ["create", "cloudflare/dns one zone", ...base, "--permission", "DNS Write", "--zone", "z1"], { extra });
    assert.equal(zone.code, 0, zone.err);
    assert.deepEqual(api.seen.at(-1).body.policies[0].resources, { "com.cloudflare.api.account.zone.z1": "*" });
    const del = await inProcess(s, ["delete", "cloudflare/workers deploy", "--revoke", "--yes"], { extra });
    assert.equal(del.code, 0, del.err);
    assert.equal(api.seen.at(-1).url, "/accounts/acc1/tokens/tok_1");
    assert.match((await inProcess(s, ["create", "cloudflare/a", ...base, "--permission", "Nope"], { extra })).err, /no permission group you can pick named "Nope"/);
    assert.match((await inProcess(s, ["create", "cloudflare/a", ...base, "--permission", "Billing Write"], { extra })).err, /no permission group you can pick/);
    assert.match((await inProcess(s, ["create", "cloudflare/a", ...base, "--permission", "Workers R2 Storage Bucket Item Write"], { extra })).err, /applies to com\.cloudflare\.edge\.r2\.bucket; create that token in the dashboard/);
    assert.match((await inProcess(s, ["create", "cloudflare/a", "--using", "cloudflare/token maker", "--permission", "DNS Write", "--yes"], { extra })).err, /needs --account/);
    assert.match((await inProcess(s, ["create", "cloudflare/a", ...base], { extra })).err, /at least one --permission/);
    assert.match((await inProcess(s, ["create", "cloudflare/a", ...base, "--permission", "DNS Write", "--expires", "2001-01-01"], { extra })).err, /future date/);
    assert.match((await inProcess(s, ["create", "cloudflare/a", ...base, "--permission", "Workers Scripts Write", "--zone", "z1"], { extra })).err, /--zone applies to zone permissions only/);
    for (const o of [r.out, zone.out, del.out, readFileSync(join(s.home, ".gemsforge/tokens.json"), "utf8")]) assert.ok(!o.includes("cfat_TEST") && !o.includes(ADMIN));
    for (const c of s.calls()) assert.ok(!c.args.join(" ").includes("cfat_TEST") && !c.args.join(" ").includes(ADMIN), `a value in ${c.tool} arguments`);
  } finally {
    await api.close();
  }
});

test("create refuses GitHub and providers it doesn't know, and needs --using", async () => {
  const s = setup();
  assert.match((await inProcess(s, ["create", "github/actions", "--using", "github/admin", "--yes"])).err, /GitHub has no API to create personal access tokens\. Run new "github\/<purpose>" --to gh:<owner\/repo>:<SECRET>/);
  assert.match((await inProcess(s, ["create", "openai/evals", "--using", "openai/admin", "--yes"])).err, /create can make keys at resend and cloudflare only\. Make the openai key in its dashboard/);
  assert.match((await inProcess(s, ["create", "resend/x", "--yes"])).err, /create needs --using/);
  assert.match((await inProcess(s, ["create", "resend/x", "--using", "resend/x", "--yes"])).err, /names the admin token that makes the key/);
  assert.match((await inProcess(s, ["create", "resend/x", "--using", "resend/admin", "--yes"])).err, /No Keychain item for resend\/admin/);
  assert.match(s.cli(["save", "resend/x", "--using", "resend/admin"]).err, /--using goes with create/);
  for (const name of ["constructor/x", "tostring/x", "hasownproperty/x"]) {
    const r = s.cli(["create", name, "--using", "resend/admin", "--yes"]);
    assert.equal(r.code, 1, name);
    assert.match(r.err, /create can make keys at resend and cloudflare only/);
  }
  assert.equal(s.cli(["list", "extra"]).code, 0, "list still ignores a stray word");
});

test("exec output shows a prompt with no line break at once, and holds back only what could start a value", async () => {
  const from = new PassThrough();
  const to = new PassThrough();
  let got = "";
  to.setEncoding("utf8");
  to.on("data", (c) => (got += c));
  const done = redactedPipe(from, to, [VALUE]);
  from.write("Continue? (y/n) ");
  await new Promise((r) => setImmediate(r));
  assert.equal(got, "Continue? (y/n) ");
  from.write(`token ${VALUE.slice(0, 10)}`);
  await new Promise((r) => setImmediate(r));
  assert.equal(got, "Continue? (y/n) token ", "a possible start of the value is held");
  from.write(`${VALUE.slice(10)} done\rtk_ not it`);
  from.end();
  await done;
  assert.equal(got, "Continue? (y/n) token [redacted] done\rtk_ not it");
});

test("a revoke that worked is recorded, so a delete macOS refuses doesn't revoke twice", async () => {
  const s = setup();
  writeFileSync(s.env.FAKE_KEYCHAIN, JSON.stringify({ "gemsforge-resend|admin": ADMIN }));
  const api = await fakeApi((req) => (req.method === "POST" ? [200, { id: "key_r", token: NEW }] : [200, { deleted: true }]));
  const extra = { GEMSFORGE_TOKEN_RESEND_API: api.url };
  try {
    await inProcess(s, ["create", "resend/twice", "--using", "resend/admin", "--yes"], { extra });
    // Make the Keychain delete fail once: a fake security that refuses delete-generic-password.
    const broken = join(s.dir, "broken-bin");
    mkdirSync(broken);
    // A new file, never a link: writing through a link would overwrite the shared fake.
    writeFileSync(join(broken, "security"), `#!/bin/sh\n[ "$1" = delete-generic-password ] && exit 1\nexec "${join(fakes, "security")}" "$@"\n`, { flag: "wx", mode: 0o755 });
    const first = await inProcess(s, ["delete", "resend/twice", "--revoke", "--yes"], { extra: { ...extra, GEMSFORGE_TOKEN_BIN: broken } });
    assert.equal(first.code, 1);
    assert.match(first.out, /Revoked key key_r at resend/);
    assert.match(first.err, /Keychain didn't delete resend\/twice/);
    const second = await inProcess(s, ["delete", "resend/twice", "--revoke", "--yes"], { extra });
    assert.equal(second.code, 0, second.err);
    assert.ok(!second.out.includes("Revoked") && !second.out.includes("still active"));
    assert.equal(api.seen.filter((x) => x.method === "DELETE").length, 1);
  } finally {
    await api.close();
  }
});

// ---- one step: save --to, create --to and new (#289) -------------------------------------------------------------

const GH_NEW = "github_pat_TEST_new_0123456789abcdefghijklmnopqrstuvwxyz";
// A classic-format token: the clipboard holds it when new starts, so it must be passed over.
const GH_OLD = "ghp_TESTold0123456789abcdefghijklmnopqrstuv";

/** No value in output, any argument (the opened URL included), the index or the clipboard file after clearing. */
function noneShown(s, values, ...outputs) {
  for (const v of values) {
    for (const o of outputs) assert.ok(!String(o).includes(v), `value shown in output: ${o}`);
    for (const c of s.calls()) assert.ok(!c.args.join(" ").includes(v), `value in ${c.tool} arguments`);
    const index = join(s.home, ".gemsforge/tokens.json");
    if (existsSync(index)) assert.ok(!readFileSync(index, "utf8").includes(v), "value in the index");
  }
}

test("save --to stores and applies in one run, and a bad --to stops it before anything is stored", () => {
  const s = setup();
  const r = s.cli(["save", "cloudflare/workers deploy", "--from-clipboard", "--to", "gh:GemsForge/platform:CF_API_TOKEN", "--to", "lookup"]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Saved cloudflare\/workers deploy in the Keychain[^\n]*\nCleared the clipboard\.\nSet GitHub secret CF_API_TOKEN in GemsForge\/platform\.\nRun at run time: security find-generic-password/);
  const gh = s.calls().find((c) => c.tool === "gh");
  assert.deepEqual(gh.args, ["secret", "set", "CF_API_TOKEN", "--repo", "GemsForge/platform"]);
  assert.equal(gh.stdin, VALUE);
  const entry = JSON.parse(readFileSync(join(s.home, ".gemsforge/tokens.json"), "utf8")).tokens["cloudflare/workers deploy"];
  assert.deepEqual(entry.applied, ["gh:GemsForge/platform:CF_API_TOKEN"]);
  neverShown(s, r.out, r.err);

  const bad = s.cli(["save", "cloudflare/other", "--from-clipboard", "--to", "gh:repo:X"]);
  assert.equal(bad.code, 1);
  assert.match(bad.err, /--to is one of/);
  assert.equal(s.keychain()["gemsforge-cloudflare|other"], undefined);
  assert.equal(s.calls().filter((c) => c.tool === "pbpaste").length, 1, "the clipboard isn't read for a bad --to");
});

test("env: and wrangler: targets are checked before anything is read, created, opened or stored (#301)", async () => {
  const s = setup();
  const repo = join(s.dir, "repo");
  mkdirSync(repo);
  execFileSync("git", ["init", "-q", repo]);
  mkdirSync(join(s.dir, "loose"));
  symlinkSync(join(repo, "x.txt"), join(s.dir, "loose", ".env.link"));
  const bad = [
    [`env:${join(s.dir, "loose", "live.env")}:K`, /live\.env isn't an env file/],
    [`env:${join(s.dir, "missing", ".env")}:K`, /No folder/],
    [`env:${join(repo, ".env")}:K`, /isn't git-ignored/],
    [`env:${join(s.dir, "loose", ".env.link")}:K`, /is a link; give the file itself/],
    [`wrangler:S:${join(s.dir, "no-worker")}`, /No folder .*no-worker/],
  ];
  const tools = (name) => s.calls().filter((c) => c.tool === name).length;
  // The live check of #295: new with a mistyped env file name opened GitHub's page and saved the token first.
  const seq = join(s.dir, "clipboard.json");
  writeFileSync(seq, JSON.stringify(["", GH_NEW]));
  for (const [to, message] of bad) {
    for (const argv of [["save", "github/x", "--from-clipboard", "--to", to], ["new", "github/x", "--wait", "0.002", "--to", to]]) {
      const r = s.cli(argv, { extra: { FAKE_CLIPBOARD_SEQ: seq, GEMSFORGE_TOKEN_POLL_MS: "5" } });
      assert.equal(r.code, 1, argv.join(" "));
      assert.match(r.err, message, argv.join(" "));
    }
  }
  assert.equal(tools("open") + tools("pbpaste"), 0, "no page opened and no clipboard read");
  assert.deepEqual(s.keychain(), {});
  // create stops before the provider, even after the owner's yes.
  writeFileSync(s.env.FAKE_KEYCHAIN, JSON.stringify({ "gemsforge-resend|admin": ADMIN }));
  const api = await fakeApi(() => [200, { id: "key_1", token: NEW }]);
  try {
    for (const [to, message] of bad) {
      const r = await inProcess(s, ["create", "resend/x", "--using", "resend/admin", "--to", to, "--yes"], { extra: { GEMSFORGE_TOKEN_RESEND_API: api.url } });
      assert.equal(r.code, 1, to);
      assert.match(r.err, message, to);
    }
    assert.equal(api.seen.length, 0, "no key created");
  } finally {
    await api.close();
  }
  // A good target still works, and apply still refuses the same file.
  const ok = s.cli(["save", "resend/api", "--from-clipboard", "--to", `env:${join(s.dir, "loose", ".env")}:K`]);
  assert.equal(ok.code, 0, ok.err);
  assert.match(ok.out, /Added K in .*\.env \(outside a repository, owner-only\)/);
  assert.match(s.cli(["apply", "resend/api", "--to", bad[0][0]]).err, bad[0][1]);
  neverShown(s, ok.out, ok.err);
});

test("save --to keeps the token when an apply fails, records what worked and names what didn't", () => {
  const s = setup();
  const r = s.cli(["save", "cloudflare/deploy", "--from-clipboard", "--to", "gh:o/r:A", "--to", "wrangler:B"], { extra: { FAKE_FAIL: "wrangler" } });
  assert.equal(r.code, 1);
  assert.equal(s.keychain()["gemsforge-cloudflare|deploy"], VALUE);
  assert.match(r.out, /Set GitHub secret A in o\/r\.\nCouldn't apply to wrangler:B: wrangler failed: wrangler: rejected value \[redacted\]/);
  assert.match(r.err, /Saved cloudflare\/deploy, but these didn't get it: wrangler:B\. Fix them, then run apply "cloudflare\/deploy" --to for each\./);
  const entry = JSON.parse(readFileSync(join(s.home, ".gemsforge/tokens.json"), "utf8")).tokens["cloudflare/deploy"];
  assert.deepEqual(entry.applied, ["gh:o/r:A"]);
  neverShown(s, r.out, r.err);
});

test("create --to applies the new key after storing it, and still needs the owner's yes first", async () => {
  const s = setup();
  writeFileSync(s.env.FAKE_KEYCHAIN, JSON.stringify({ "gemsforge-resend|admin": ADMIN }));
  const api = await fakeApi(() => [200, { id: "key_9", token: NEW }]);
  const extra = { GEMSFORGE_TOKEN_RESEND_API: api.url };
  try {
    const argv = ["create", "resend/newsletter", "--using", "resend/admin", "--to", "gh:GemsForge/platform:RESEND_API_KEY"];
    const refused = await inProcess(s, argv, { extra });
    assert.match(refused.err, /Ask the owner, then run again with --yes/);
    assert.equal(api.seen.length + s.calls().filter((c) => c.tool === "gh").length, 0);
    const r = await inProcess(s, [...argv, "--yes"], { extra });
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, /Created resend\/newsletter at resend \(key ID key_9\)[^\n]*\nSet GitHub secret RESEND_API_KEY in GemsForge\/platform\./);
    assert.equal(s.calls().find((c) => c.tool === "gh").stdin, NEW);
    const entry = JSON.parse(readFileSync(join(s.home, ".gemsforge/tokens.json"), "utf8")).tokens["resend/newsletter"];
    assert.deepEqual(entry.applied, ["gh:GemsForge/platform:RESEND_API_KEY"]);
    assert.equal(entry.created.id, "key_9");
    const failed = await inProcess(s, ["create", "resend/other", "--using", "resend/admin", "--to", "gh:o/r:X", "--yes"], { extra: { ...extra, FAKE_FAIL: "gh" } });
    assert.match(failed.err, /Created and saved resend\/other, but these didn't get it: gh:o\/r:X/);
    assert.equal(s.keychain()["gemsforge-resend|other"], NEW, "a failed apply doesn't revoke or drop the key");
    noneShown(s, [NEW, ADMIN], r.out, refused.err, failed.out, failed.err);
  } finally {
    await api.close();
  }
});

test("new opens GitHub's pre-filled page, waits for a new GitHub token on the clipboard, then saves and applies it", () => {
  const s = setup();
  const seq = join(s.dir, "clipboard.json");
  // The old token is on the clipboard at the start and is passed over, as is other text copied meanwhile.
  writeFileSync(seq, JSON.stringify([GH_OLD, GH_OLD, "some notes", GH_NEW]));
  const extra = { FAKE_CLIPBOARD_SEQ: seq, GEMSFORGE_TOKEN_POLL_MS: "5" };
  const r = s.cli(["new", "github/actions release", "--to", "gh:GemsForge/aura-logbook-api:RELEASE_TOKEN", "--permission", "contents=write", "--permission", "pull_requests=read", "--expires", "90"], { extra });
  assert.equal(r.code, 0, r.err);
  const open = s.calls().find((c) => c.tool === "open");
  const url = new URL(open.args[0]);
  assert.equal(`${url.origin}${url.pathname}`, "https://github.com/settings/personal-access-tokens/new");
  assert.deepEqual(Object.fromEntries(url.searchParams), { name: "github/actions release", description: "Saved in the Keychain as github/actions release", target_name: "GemsForge", expires_in: "90", contents: "write", pull_requests: "read" });
  assert.match(r.out, /^Opened GitHub's new token page, pre-filled for github\/actions release: https:\/\/github\.com\/settings\/personal-access-tokens\/new\?/);
  assert.match(r.out, /under Repository access pick Only select repositories and choose aura-logbook-api \(under GemsForge\); check the permissions, click Generate token \(and again in the summary dialog\), then Copy token\./);
  assert.match(r.out, /Saved github\/actions release in the Keychain[^\n]*\nCleared the clipboard\.\nSet GitHub secret RELEASE_TOKEN in GemsForge\/aura-logbook-api\./);
  assert.equal(s.keychain()["gemsforge-github|actions release"], GH_NEW);
  assert.equal(s.calls().find((c) => c.tool === "gh").stdin, GH_NEW);
  assert.equal(readFileSync(`${s.env.FAKE_KEYCHAIN}.clipboard`, "utf8"), "");
  noneShown(s, [GH_NEW, GH_OLD], r.out, r.err);
});

test("new times out without saving, prints the link with --no-open, and refuses what GitHub won't take", () => {
  const s = setup();
  const seq = join(s.dir, "clipboard.json");
  writeFileSync(seq, JSON.stringify([GH_OLD]));
  const extra = { FAKE_CLIPBOARD_SEQ: seq, GEMSFORGE_TOKEN_POLL_MS: "5" };
  const r = s.cli(["new", "github/x", "--no-open", "--owner", "someone", "--expires", "none", "--wait", "0.002"], { extra });
  assert.equal(r.code, 1);
  assert.match(r.out, /^Open GitHub's new token page, pre-filled for github\/x: \S*target_name=someone&expires_in=none\n/);
  assert.match(r.out, /choose the repositories the token must reach; add the permissions it needs, click Generate token/);
  assert.match(r.err, /No new GitHub token reached the clipboard in 0\.002 minutes; nothing was saved/);
  assert.equal(s.calls().filter((c) => c.tool === "open").length, 0);
  assert.deepEqual(s.keychain(), {});
  noneShown(s, [GH_OLD], r.out, r.err);

  assert.match(s.cli(["new", "github/x", "--wait", "0.002"], { extra: { ...extra, FAKE_FAIL: "open" } }).out, /^Open GitHub's new token page/);
  const errs = [
    [["new", "resend/x"], /new is for GitHub, which has no API to create tokens\. For resend or cloudflare use create --to/],
    [["new", "github/x", "--from-clipboard"], /new reads the token from the clipboard itself/],
    [["new", "github/x", "--permission", "contents"], /GitHub --permission is <permission>=read, write or admin/],
    [["new", "github/x", "--permission", "contents=read", "--permission", "contents=write"], /gives contents twice/],
    [["new", "github/x", "--expires", "400"], /1 to 366 days/],
    [["new", "github/x", "--expires", "2001-01-01"], /1 to 366 days/],
    [["new", "github/x", "--expires", "2027-02-30"], /1 to 366 days/],
    [["new", "github/x", "--permission", "target_name=read"], /GitHub --permission is/],
    [["new", "github/x", "--permission", "expires_in=admin"], /GitHub --permission is/],
    [["new", "github/x", "--owner", "-bad"], /--owner is a GitHub user or organization name/],
    [["new", "github/x", "--wait", "0"], /--wait is the minutes/],
    [["save", "github/x", "--from-clipboard", "--owner", "o"], /--owner goes with new/],
    [["save", "github/x", "--from-clipboard", "--expires", "30"], /--expires goes with create or new/],
    [["apply", "github/x", "--to", "lookup", "--no-open"], /--no-open goes with new/],
  ];
  for (const [argv, message] of errs) {
    const e = s.cli(argv, { extra });
    assert.equal(e.code, 1, argv.join(" "));
    assert.match(e.err, message, argv.join(" "));
  }
  const opens = () => s.calls().filter((c) => c.tool === "open").length;
  assert.equal(opens(), 1, "only the run with a failing open tried to open the page");
  writeFileSync(s.env.FAKE_KEYCHAIN, JSON.stringify({ "gemsforge-github|x": GH_OLD }));
  assert.match(s.cli(["new", "github/x"], { extra }).err, /already saved; use rotate/);
  assert.equal(opens(), 1, "nothing opens for a token that's already saved");
  const before = s.calls().length;
  assert.match(s.cli(["new", "github/x", "--to", "gh:GemsForge/*:S"], { extra }).err, /already saved; use rotate/);
  assert.ok(!s.calls().slice(before).some((c) => c.tool === "gh"), "no owner-wide lookup for a refused new");
});

test("new names the repositories the token must reach, not the one that stores the secret (#295)", () => {
  const s = setup();
  const seq = join(s.dir, "clipboard.json");
  const extra = { FAKE_CLIPBOARD_SEQ: seq, GEMSFORGE_TOKEN_POLL_MS: "5" };
  const hint = (argv) => {
    writeFileSync(seq, JSON.stringify([""]));
    const r = s.cli(["new", "github/x", "--no-open", "--wait", "0.002", ...argv], { extra });
    assert.equal(r.code, 1, r.err);
    return { line: /^In the page: .*$/m.exec(r.out)?.[0] ?? "", url: new URL(/https:\S+/.exec(r.out)[0]) };
  };
  // The 21 Dec 2026 run: owner GemsForge-LLC, stored in GemsForge/platform, reaching two of GemsForge-LLC's repositories.
  const llc = hint(["--owner", "GemsForge-LLC", "--repo", "apps-script", "--repo", "tax-client-platform", "--repo", "Apps-Script", "--to", "gh:GemsForge/platform:RULES_ROLLOUT_TOKEN_GEMSFORGE_LLC"]);
  assert.match(llc.line, /choose apps-script, tax-client-platform \(under GemsForge-LLC\); /);
  assert.doesNotMatch(llc.line, /(choose |, )platform[;,]/);
  assert.equal(llc.url.searchParams.get("target_name"), "GemsForge-LLC");
  // Without --repo, a gh: target under another owner isn't named.
  const other = hint(["--owner", "GemsForge-LLC", "--to", "gh:GemsForge/platform:S"]);
  assert.match(other.line, /choose the repositories the token must reach; /);
  assert.doesNotMatch(other.line, /choose platform/);
  // Without --repo, a gh: target under the token's owner is named, whatever the case of the owner.
  writeFileSync(seq, JSON.stringify([""]));
  const mixed = s.cli(["new", "github/x", "--no-open", "--wait", "0.002", "--owner", "gemsforge-llc", "--to", "gh:GemsForge-LLC/apps-script:S", "--to", "gh:GemsForge/platform:S"], { extra });
  assert.match(mixed.out, /choose apps-script \(under gemsforge-llc\); /);
  // The warning names only the other owner, not the token's own in another case.
  assert.match(mixed.out, /one token per owner if it must reach GemsForge too\./);
  // A bare --repo takes the token's owner from the gh: target, and the hint says which owner that is.
  assert.match(hint(["--repo", "apps-script", "--to", "gh:GemsForge/platform:S"]).line, /choose apps-script \(under GemsForge\); /);
  // owner/name sets the owner when --owner isn't given, and names only the repository.
  const qualified = hint(["--repo", "GemsForge-LLC/apps-script", "--to", "gh:GemsForge/platform:S"]);
  assert.match(qualified.line, /choose apps-script \(under GemsForge-LLC\); /);
  assert.equal(qualified.url.searchParams.get("target_name"), "GemsForge-LLC");
  assert.ok(![...qualified.url.searchParams.keys()].includes("repo"), "repositories can't be pre-filled, so none go in the URL");
  assert.equal(s.keychain()["gemsforge-github|x"], undefined);

  for (const [argv, message] of [
    [["new", "github/x", "--owner", "GemsForge-LLC", "--repo", "GemsForge/platform"], /--repo GemsForge\/platform isn't under GemsForge-LLC, the token's owner/],
    [["new", "github/x", "--repo", "GemsForge-LLC/a", "--repo", "GemsForge/b"], /--repo GemsForge\/b isn't under GemsForge-LLC/],
    [["new", "github/x", "--repo", "a/b/c"], /--repo is a repository the token must reach/],
    [["new", "github/x", "--repo", ".."], /--repo is a repository the token must reach/],
    [["new", "github/x", "--repo", "has space"], /--repo is a repository the token must reach/],
    [["new", "github/x", "--classic", "--scope", "repo", "--repo", "a"], /--repo goes with fine-grained tokens/],
    [["save", "github/x", "--from-clipboard", "--repo", "a"], /--repo goes with new/],
    [["new", "github/x", "--repo"], /--repo needs a value/],
  ]) {
    const e = s.cli(argv, { extra });
    assert.equal(e.code, 1, argv.join(" "));
    assert.match(e.err, message, argv.join(" "));
  }
  assert.equal(s.calls().filter((c) => c.tool === "open").length, 0, "a refused --repo opens nothing");
  assert.deepEqual(s.keychain(), {});
});

test("new --classic opens the classic page with scopes and the note, and refuses fine-grained options", () => {
  const s = setup();
  const seq = join(s.dir, "clipboard.json");
  writeFileSync(seq, JSON.stringify(["", GH_OLD]));
  const extra = { FAKE_CLIPBOARD_SEQ: seq, GEMSFORGE_TOKEN_POLL_MS: "5" };
  const r = s.cli(["new", "github/projects sync", "--classic", "--scope", "repo", "--scope", "project", "--to", "gh:GemsForge/platform:PROJECTS_TOKEN", "--no-open"], { extra });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /^Open GitHub's new classic token page, pre-filled for github\/projects sync: https:\/\/github\.com\/settings\/tokens\/new\?scopes=repo%2Cproject&description=github%2Fprojects\+sync\n/);
  assert.match(r.out, /check the scopes \(repo, project\), pick the expiry, click Generate token, then Copy\./);
  assert.match(r.out, /Set GitHub secret PROJECTS_TOKEN in GemsForge\/platform\./);
  assert.equal(classicTokenUrl({ scopes: ["repo"], description: "a b" }), "https://github.com/settings/tokens/new?scopes=repo&description=a+b");
  noneShown(s, [GH_OLD], r.out, r.err);
  for (const [argv, message] of [
    [["new", "github/x", "--classic"], /--classic needs at least one --scope/],
    [["new", "github/x", "--classic", "--scope", "repo", "--permission", "contents=read"], /--permission goes with fine-grained tokens/],
    [["new", "github/x", "--classic", "--scope", "repo", "--expires", "30"], /--expires goes with fine-grained tokens/],
    [["new", "github/x", "--classic", "--scope", "Repo!"], /--scope is a classic token scope/],
    [["new", "github/x", "--scope", "repo"], /--scope goes with --classic/],
    [["save", "github/x", "--from-clipboard", "--classic"], /--classic goes with new/],
  ]) assert.match(s.cli(argv, { extra }).err, message, argv.join(" "));
});

test("gh:<owner>/*:<SECRET> applies to every repository that already has the secret, and rotate --reapply finds them all", () => {
  const s = setup();
  const repos = JSON.stringify({ "GemsForge/platform": ["PROJECTS_TOKEN"], "GemsForge/ui": ["OTHER", "PROJECTS_TOKEN"], "GemsForge/empty": [], "GemsForge/locked": null, "Other/x": ["PROJECTS_TOKEN"] });
  const extra = { FAKE_GH_REPOS: repos };
  const r = s.cli(["save", "github/projects sync", "--from-clipboard", "--to", "gh:GemsForge/*:PROJECTS_TOKEN"], { extra });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /^gh:GemsForge\/\*:PROJECTS_TOKEN is 2 repositories: GemsForge\/platform, GemsForge\/ui\.\nCouldn't read the secrets of GemsForge\/locked; add them with gh:<owner\/repo>:PROJECTS_TOKEN if they need it\.\n/);
  const sets = s.calls().filter((c) => c.tool === "gh" && c.args[0] === "secret" && c.args[1] === "set");
  assert.deepEqual(sets.map((c) => c.args[4]), ["GemsForge/platform", "GemsForge/ui"]);
  assert.ok(sets.every((c) => c.stdin === VALUE));
  assert.deepEqual(s.calls().find((c) => c.tool === "gh").args, ["repo", "list", "GemsForge", "--no-archived", "--limit", "1000", "--json", "nameWithOwner"]);
  const entry = JSON.parse(readFileSync(join(s.home, ".gemsforge/tokens.json"), "utf8")).tokens["github/projects sync"];
  assert.deepEqual(entry.applied, ["gh:GemsForge/platform:PROJECTS_TOKEN", "gh:GemsForge/ui:PROJECTS_TOKEN"]);
  const rotated = s.cli(["rotate", "github/projects sync", "--from-clipboard", "--reapply"], { extra });
  assert.equal(rotated.code, 0, rotated.err);
  assert.match(rotated.out, /Set GitHub secret PROJECTS_TOKEN in GemsForge\/platform\.\nSet GitHub secret PROJECTS_TOKEN in GemsForge\/ui\./);
  neverShown(s, r.out, r.err, rotated.out);
  assert.match(s.cli(["save", "github/other", "--from-clipboard", "--to", "gh:GemsForge/*:NOPE"], { extra }).err, /No repository of GemsForge has a NOPE secret yet/);
  assert.equal(s.keychain()["gemsforge-github|other"], undefined);
  assert.deepEqual(parseTarget("gh:GemsForge/*:PROJECTS_TOKEN"), { kind: "gh-all", owner: "GemsForge", secret: "PROJECTS_TOKEN" });
  assert.throws(() => parseTarget("gh:GemsForge/*:X@production"), TokenError);
});

test("new counts expiry days by calendar date, and takes only personal access tokens from the clipboard", () => {
  const t = parseName("github/x");
  const base = { permission: [], scope: [] };
  const at = new Date(2026, 11, 21, 9, 0);
  assert.equal(githubOptions(t, { ...base, expires: "2026-12-22" }, [], at).expires, 1);
  assert.equal(githubOptions(t, { ...base, expires: "2027-12-22" }, [], at).expires, 366);
  assert.throws(() => githubOptions(t, { ...base, expires: "2027-12-23" }, [], at), /1 to 366 days/);
  assert.throws(() => githubOptions(t, { ...base, expires: "2026-12-21" }, [], at), /1 to 366 days/);
  assert.ok(GITHUB_TOKEN.test(GH_NEW) && GITHUB_TOKEN.test(GH_OLD));
  for (const other of ["gho_TESTold0123456789abcdefghijklmnopqrstuv", "ghs_TESTold0123456789abcdefghijklmnopqrstuv", "ghp_short"]) assert.ok(!GITHUB_TOKEN.test(other), other);
});

test("gh:<owner>/*: under create is looked up only after the owner's yes, and new notes targets under other owners", async () => {
  const s = setup();
  writeFileSync(s.env.FAKE_KEYCHAIN, JSON.stringify({ "gemsforge-resend|admin": ADMIN }));
  const api = await fakeApi(() => [200, { id: "key_7", token: NEW }]);
  const extra = { GEMSFORGE_TOKEN_RESEND_API: api.url, FAKE_GH_REPOS: JSON.stringify({ "GemsForge/a": ["RESEND_API_KEY"] }) };
  try {
    const argv = ["create", "resend/shared", "--using", "resend/admin", "--to", "gh:GemsForge/*:RESEND_API_KEY"];
    assert.match((await inProcess(s, argv, { extra })).err, /Ask the owner/);
    assert.equal(s.calls().filter((c) => c.tool === "gh").length, 0, "no gh call before the yes");
    const r = await inProcess(s, [...argv, "--yes"], { extra });
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, /Set GitHub secret RESEND_API_KEY in GemsForge\/a\./);
  } finally {
    await api.close();
  }
  const seq = join(s.dir, "clipboard.json");
  writeFileSync(seq, JSON.stringify([""]));
  const n = s.cli(["new", "github/two", "--no-open", "--wait", "0.002", "--to", "gh:GemsForge/a:X", "--to", "gh:Other/b:X"], { extra: { FAKE_CLIPBOARD_SEQ: seq, GEMSFORGE_TOKEN_POLL_MS: "5" } });
  assert.match(n.out, /A fine-grained token reaches one owner's repositories \(GemsForge\); the secrets still go to every target\. Use --classic or one token per owner if it must reach Other too\./);
});

// ---- review findings (#312) --------------------------------------------------------------------------------------

const realpath = (path) => execFileSync("realpath", [path], { encoding: "utf8" }).trim();
const appliedOf = (s, name) => JSON.parse(readFileSync(join(s.home, ".gemsforge/tokens.json"), "utf8")).tokens[name].applied;

test("a Worker applied from its folder is recorded with it, so reapply from elsewhere reaches the same Worker (#312)", () => {
  const s = setup();
  for (const d of ["a", "b"]) mkdirSync(join(s.dir, d));
  const a = realpath(join(s.dir, "a"));
  s.cli(["save", "cloudflare/x", "--from-clipboard"]);
  assert.equal(s.cli(["apply", "cloudflare/x", "--to", "wrangler:KEY"], { cwd: join(s.dir, "a") }).code, 0);
  assert.deepEqual(appliedOf(s, "cloudflare/x"), [`wrangler:KEY:${a}`]);
  const r = s.cli(["rotate", "cloudflare/x", "--from-clipboard", "--reapply"], { cwd: join(s.dir, "b") });
  assert.equal(r.code, 0, r.err);
  assert.equal(s.calls().filter((c) => c.tool === "wrangler").at(-1).cwd, a);
  // An entry from before the folder was recorded is refused, then replaced by applying again.
  const index = join(s.home, ".gemsforge/tokens.json");
  writeFileSync(index, readFileSync(index, "utf8").replace(`wrangler:KEY:${a}`, "wrangler:KEY"));
  const before = s.calls().filter((c) => c.tool === "wrangler").length;
  const old = s.cli(["rotate", "cloudflare/x", "--from-clipboard", "--reapply"], { cwd: join(s.dir, "b") });
  assert.equal(old.code, 1);
  assert.match(old.out, /its folder wasn't recorded; run apply "cloudflare\/x" --to wrangler:KEY:<folder>/);
  assert.equal(s.calls().filter((c) => c.tool === "wrangler").length, before);
  s.cli(["apply", "cloudflare/x", "--to", `wrangler:KEY:${a}`]);
  assert.deepEqual(appliedOf(s, "cloudflare/x"), [`wrangler:KEY:${a}`]);
  neverShown(s, r.out, old.out, old.err);
});

test("apply records each target as it succeeds, so a later failure doesn't lose it (#312)", () => {
  const s = setup();
  s.cli(["save", "github/x", "--from-clipboard"]);
  const r = s.cli(["apply", "github/x", "--to", "gh:o/r:KEY", "--to", `wrangler:KEY:${s.dir}`], { extra: { FAKE_FAIL: "wrangler" } });
  assert.equal(r.code, 1);
  assert.deepEqual(appliedOf(s, "github/x"), ["gh:o/r:KEY"]);
});

test("env: refuses a repository git won't read, such as one with another owner (#312)", () => {
  const s = setup();
  const repo = join(s.dir, "repo");
  execFileSync("git", ["init", "-q", repo]);
  writeFileSync(join(repo, ".env"), "KEY=old\n");
  execFileSync("git", ["-C", repo, "add", ".env"]);
  s.cli(["save", "github/x", "--from-clipboard"]);
  // GitHub's Linux runners trust every folder in the system git config, so that file is left out.
  const r = s.cli(["apply", "github/x", "--to", `env:${join(repo, ".env")}:KEY`], { extra: { GIT_TEST_ASSUME_DIFFERENT_OWNER: "1", GIT_CONFIG_NOSYSTEM: "1" } });
  assert.equal(r.code, 1);
  assert.match(r.err, /whether the file is ignored can't be checked/);
  assert.equal(readFileSync(join(repo, ".env"), "utf8"), "KEY=old\n");
});

test("a Worker's own Wrangler is used before the one on PATH (#312)", () => {
  const s = setup();
  const bin = join(s.dir, "worker/node_modules/.bin");
  mkdirSync(bin, { recursive: true });
  // The one on PATH is the fake that fails here, so only the local one can succeed.
  writeFileSync(join(bin, "wrangler"), "#!/bin/sh\ncat > /dev/null\n", { mode: 0o755 });
  s.cli(["save", "cloudflare/x", "--from-clipboard"]);
  const r = s.cli(["apply", "cloudflare/x", "--to", `wrangler:KEY:${join(s.dir, "worker")}`], { extra: { FAKE_FAIL: "wrangler" } });
  assert.equal(r.code, 0, r.err);
  assert.equal(s.calls().filter((c) => c.tool === "wrangler").length, 0);
});

test("a .env value over several lines is not replaced, and quoted one-line values still are (#312)", () => {
  const s = setup();
  const file = join(s.dir, ".env");
  for (const q of ['"', "'", "`"]) {
    const text = `A=1\nKEY=${q}line1\nline2\nline3${q}\nB=2\n`;
    writeFileSync(file, text);
    assert.throws(() => writeEnvLine(file, "KEY", VALUE), (e) => e instanceof TokenError && /over several lines/.test(e.message) && !e.message.includes("line1"));
    assert.equal(readFileSync(file, "utf8"), text);
  }
  for (const one of ['"old"', "'old' # note", '"a\\"b"', "old", ""]) {
    writeFileSync(file, `KEY=${one}\nB=2\n`);
    assert.equal(writeEnvLine(file, "KEY", VALUE), "replaced", one);
    assert.equal(readFileSync(file, "utf8"), `KEY=${VALUE}\nB=2\n`);
  }
});
