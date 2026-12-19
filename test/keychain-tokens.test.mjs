import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkValue, day, parseName, parseTarget, redact, run, TokenError, writeEnvLine } from "../skills/keychain-tokens/scripts/token.mjs";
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

test("a corrupt index, --to on save, and a failed clipboard clear are each reported", () => {
  const s = setup();
  assert.match(s.cli(["save", "github/x", "--from-clipboard", "--to", "lookup"]).err, /--to goes with apply/);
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
  const cases = readdirSync(join(skill, "evals"));
  assert.ok(cases.length >= 2 && cases.length <= 3);
  for (const name of cases) assert.match(readFileSync(join(skill, "evals", name, "case.yaml"), "utf8"), new RegExp(`^schema_version: "1.1"\\nname: ${name}\\n`));
  assert.match(readFileSync(join(root, "README.md"), "utf8"), /`keychain-tokens`/);
});
