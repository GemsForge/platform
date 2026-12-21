#!/usr/bin/env node
// Stand-in for security, pbpaste, pbcopy, open, gh and wrangler in test/keychain-tokens.test.mjs.
// Logs every call's arguments and stdin to $FAKE_LOG, one JSON line each, so tests can check no value is ever an argument.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";

const tool = basename(process.argv[1]);
const args = process.argv.slice(2);
const stdin = ["security", "pbpaste", "open"].includes(tool) && args[0] !== "-i" ? "" : (() => { try { return readFileSync(0, "utf8"); } catch { return ""; } })();
appendFileSync(process.env.FAKE_LOG, `${JSON.stringify({ tool, args, stdin, cwd: process.cwd() })}\n`);
const store = process.env.FAKE_KEYCHAIN;
const items = existsSync(store) ? JSON.parse(readFileSync(store, "utf8")) : {};
const opt = (list, flag) => list[list.indexOf(flag) + 1];

if (tool === "security") {
  if (args[0] === "-i") {
    // Like security -i: one line of at most 4095 bytes, split into words with double- or single-quoted strings.
    const line = Buffer.from(stdin).subarray(0, 4095).toString().split("\n")[0];
    const words = [...line.trim().matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3]);
    if (words[0] !== "add-generic-password") process.exit(1);
    items[`${opt(words, "-s")}|${opt(words, "-a")}`] = opt(words, "-w");
    writeFileSync(store, JSON.stringify(items));
    process.stdout.write("security> ");
    process.exit(0);
  }
  if (args[0] === "find-generic-password") {
    const value = items[`${opt(args, "-s")}|${opt(args, "-a")}`];
    if (value === undefined) process.exit(44);
    if (args.includes("-w")) process.stdout.write(`${value}\n`);
    else process.stdout.write(`keychain: "login.keychain-db"\n`);
    process.exit(0);
  }
  if (args[0] === "delete-generic-password") {
    const key = `${opt(args, "-s")}|${opt(args, "-a")}`;
    if (!(key in items)) process.exit(44);
    delete items[key];
    writeFileSync(store, JSON.stringify(items));
    process.exit(0);
  }
  process.exit(1);
}
if (tool === "pbpaste") {
  // FAKE_CLIPBOARD_SEQ names a JSON list: each read takes the next item, and the last one stays, like a clipboard the
  // owner copies to while the helper waits.
  const seq = process.env.FAKE_CLIPBOARD_SEQ;
  if (seq && existsSync(seq)) {
    const list = JSON.parse(readFileSync(seq, "utf8"));
    process.stdout.write(list[0] ?? "");
    if (list.length > 1) writeFileSync(seq, JSON.stringify(list.slice(1)));
  } else process.stdout.write(process.env.FAKE_CLIPBOARD ?? "");
}
if (tool === "open" && process.env.FAKE_FAIL === "open") process.exit(1);
if (tool === "pbcopy") {
  if (process.env.FAKE_FAIL === "pbcopy") process.exit(1);
  writeFileSync(`${store}.clipboard`, stdin);
}
if (tool === "gh" && ["repo list", "secret list"].includes(args.slice(0, 2).join(" "))) {
  // FAKE_GH_REPOS: {"owner/repo": ["SECRET_NAME", ...]}, or null for a repository whose secrets can't be read.
  const repos = JSON.parse(process.env.FAKE_GH_REPOS ?? "{}");
  if (args[0] === "repo") {
    process.stdout.write(JSON.stringify(Object.keys(repos).filter((r) => r.startsWith(`${args[2]}/`)).map((nameWithOwner) => ({ nameWithOwner }))));
    process.exit(0);
  }
  const names = repos[opt(args, "--repo")];
  if (!Array.isArray(names)) process.exit(1);
  process.stdout.write(JSON.stringify(names.map((name) => ({ name, updatedAt: "2026-12-01T00:00:00Z" }))));
  process.exit(0);
}
if (tool === "gh" || tool === "wrangler") {
  if (process.env.FAKE_FAIL === tool) {
    process.stderr.write(`${tool}: rejected value ${stdin}\n`);
    process.exit(1);
  }
  process.stdout.write(`${tool} got ${stdin}\n`);
}
