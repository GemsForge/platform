#!/usr/bin/env node
/**
 * Guard hook: stops a shell command that breaks one of the owner's must-nevers, in Claude Code and Codex (#212).
 *
 * Install: workspace-sync copies it to ~/.gemsforge/hooks/guard.mjs and runs it as a PreToolUse hook on shell (`Bash`)
 * calls in ~/.claude/settings.json and ~/.codex/hooks.json. Both tools send the same event on stdin and accept the same
 * answer: `permissionDecision: "deny"` with a one-line reason.
 *
 * It denies:
 * - **Main branches:** `git commit` while on staging, master or main; `git push` whose target is one of them.
 * - **AI attribution:** in a commit message or a `gh pr`/`gh issue` create or edit title or body: an AI Co-Authored-By,
 *   "Generated with/by Claude Code", or 🤖.
 * - **Secrets:** a commit that stages a secrets file (.env, *.pem, *.key, private SSH keys, credentials.json and similar).
 *
 * Everything else is allowed. Any error inside the hook allows the command (fail open), and nothing is printed on allow.
 * A reason names the rule and, for secrets, the file; never a file's contents or text from the command.
 * Not parsed: commands inside another shell (`bash -c "…"`), aliases and scripts.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Branches nothing is committed or pushed to directly. */
export const PROTECTED = ["staging", "master", "main"];

/** AI attribution: an AI co-author trailer, the Claude Code footer, or the robot emoji. */
const AI_NAMES = /claude|anthropic|openai|chatgpt|\bgpt\b|codex|copilot|gemini|cursor|\bai\b/i;
export function hasAttribution(text) {
  if (!text) return false;
  for (const line of text.split(/\r?\n|\\n/)) {
    const trailer = /co-authored-by:\s*(.*)$/i.exec(line);
    if (trailer && AI_NAMES.test(trailer[1])) return true;
  }
  return /generated (with|by) \[?claude code/i.test(text) || text.includes("🤖");
}

/** True for a file that must never be committed. Matches on the file's name only. */
export function isSecretFile(path) {
  const name = basename(String(path).replaceAll("\\", "/"));
  if (/^\.env(\..+)?$/i.test(name)) return !/\.(example|sample|template|dist)$/i.test(name);
  if (/\.(pem|key|p12|pfx|jks|keystore)$/i.test(name)) return true;
  if (/^id_(rsa|ed25519|ecdsa|dsa)(?!.*\.pub$)/i.test(name)) return true;
  return /^(credentials\.json|client_secret.*\.json|\.netrc)$/i.test(name);
}

/**
 * Splits a shell command into simple commands at `;`, `&&`, `||`, `|`, `&` and newlines outside quotes, `$( )` and
 * heredocs. Each part keeps its raw text (heredoc bodies included) and its top-level words with quotes removed.
 */
export function splitCommands(command) {
  const s = String(command);
  const parts = [];
  const stack = []; // open contexts: "'" single quote, '"' double quote, "(" command substitution
  const heredocs = [];
  let raw = "";
  let words = [];
  let word = null;
  const add = (c) => (word = (word ?? "") + c);
  const endWord = () => {
    if (word !== null) words.push(word);
    word = null;
  };
  const endPart = () => {
    endWord();
    if (raw.trim()) parts.push({ raw: raw.trim(), words });
    raw = "";
    words = [];
  };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const top = stack.at(-1);
    if (c === "\n" && heredocs.length) {
      // Take each pending heredoc body whole, up to its delimiter line; it is literal text, whatever it holds.
      let j = i + 1;
      let body = "";
      while (heredocs.length) {
        const { tag, strip } = heredocs.shift();
        while (j < s.length) {
          const end = s.indexOf("\n", j);
          const line = s.slice(j, end === -1 ? s.length : end);
          body += line + "\n";
          j = end === -1 ? s.length : end + 1;
          if ((strip ? line.replace(/^\t+/, "") : line) === tag) break;
        }
      }
      raw += c + body;
      if (stack.length) add(c + body);
      i = j - 1;
      if (!stack.length) endPart();
      continue;
    }
    raw += c;
    if (top === "'") {
      if (c === "'") stack.pop();
      if (c !== "'" || stack.length) add(c);
      continue;
    }
    if (c === "\\" && i + 1 < s.length) {
      raw += s[i + 1];
      add(stack.length ? c + s[i + 1] : s[i + 1]);
      i++;
      continue;
    }
    if (top === '"') {
      if (c === '"') stack.pop();
      else if (c === "$" && s[i + 1] === "(") {
        stack.push("(");
        raw += "(";
        add("$(");
        i++;
        continue;
      }
      if (c !== '"' || stack.length) add(c);
      continue;
    }
    // Base level, or inside $( ): quotes, substitutions and heredocs open here.
    if (c === "<" && s[i + 1] === "<" && s[i + 2] !== "<") {
      const m = /^<<(-?)[ \t]*(['"]?)([A-Za-z_][\w-]*)\2/.exec(s.slice(i));
      if (m) {
        heredocs.push({ tag: m[3], strip: m[1] === "-" });
        raw += m[0].slice(1);
        if (stack.length) add(m[0]);
        else endWord();
        i += m[0].length - 1;
        continue;
      }
    }
    if (c === "'" || c === '"') {
      if (stack.length) add(c);
      else word = word ?? "";
      stack.push(c);
      continue;
    }
    if (c === "$" && s[i + 1] === "(") {
      stack.push("(");
      raw += "(";
      add("$(");
      i++;
      continue;
    }
    if (top === "(") {
      if (c === ")") stack.pop();
      add(c);
      continue;
    }
    if (c === "\n" || c === ";" || c === "|" || c === "&") {
      raw = raw.slice(0, -1);
      endPart();
      continue;
    }
    if (/\s/.test(c)) {
      endWord();
      continue;
    }
    add(c);
  }
  endPart();
  return parts;
}

/** A git call's working folder, subcommand and arguments, or null when the words aren't a git call. */
export function gitCall(words, cwd) {
  let i = 0;
  while (i < words.length && /^[A-Za-z_]\w*=/.test(words[i])) i++;
  if (!/(^|\/)git$/.test(words[i] ?? "")) return null;
  let dir = cwd;
  for (i++; i < words.length; i++) {
    const w = words[i];
    if (w === "-C") dir = resolve(dir, words[++i] ?? ".");
    else if (w === "-c" || w === "--git-dir" || w === "--work-tree" || w === "--namespace") i++;
    else if (!w.startsWith("-")) break;
  }
  return i < words.length ? { dir, sub: words[i], args: words.slice(i + 1) } : null;
}

const git = (dir, ...args) => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 3000 }).trim();
const currentBranch = (dir) => {
  try {
    return git(dir, "symbolic-ref", "--quiet", "--short", "HEAD");
  } catch {
    return null;
  }
};
const branchOf = (ref) => ref.replace(/^\+/, "").replace(/^refs\/heads\//, "");

/** Options of `git push` that take a value as the next word. */
const PUSH_VALUE_OPTS = new Set(["--repo", "--receive-pack", "--exec", "-o", "--push-option", "--signed"]);

/** The branches a `git push` would update, as far as its words say. `null` stands for "every branch". */
export function pushTargets(args, dir, current = currentBranch(dir)) {
  const rest = [];
  let all = false;
  let tagsOnly = false;
  let deleting = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--all" || a === "--mirror" || a === "--branches") all = true;
    else if (a === "--tags") tagsOnly = true;
    else if (a === "--delete" || a === "-d") deleting = true;
    else if (PUSH_VALUE_OPTS.has(a)) i++;
    else if (!a.startsWith("-")) rest.push(a);
  }
  if (all) return null;
  const refspecs = rest.slice(1);
  if (!refspecs.length) {
    if (tagsOnly || deleting) return [];
    return current ? [current] : [];
  }
  return refspecs.map((r) => {
    if (deleting) return branchOf(r);
    const [src, dst] = r.split(":");
    if (dst !== undefined) return branchOf(dst);
    return src === "HEAD" ? current ?? "" : branchOf(src);
  });
}

/** Paths a `git add` (or `git stage`) would stage: named paths, or every changed file for `.`, `-A`, `--all` or `-u`. */
function addedPaths(args, dir) {
  const paths = args.filter((a) => !a.startsWith("-") || a === "--");
  const named = paths.filter((a) => a !== "--");
  const everything = args.some((a) => ["-A", "--all", "-u", "--update"].includes(a)) || named.some((p) => p === "." || p === "*" || p === ":/");
  const out = named.map((p) => resolve(dir, p));
  if (everything) {
    try {
      out.push(...git(dir, "ls-files", "-m", "-o", "--exclude-standard", "--full-name").split("\n").filter(Boolean).map((p) => resolve(dir, p)));
    } catch {
      // Not a repository, or git failed: nothing more to add.
    }
  }
  return out;
}

/** Options of `git commit` that take a value as the next word. */
const COMMIT_VALUE_OPTS = new Set(["-m", "--message", "-F", "--file", "-C", "--reuse-message", "-c", "--reedit-message", "-t", "--template", "--author", "--date", "--cleanup", "--fixup", "--squash", "--trailer", "--pathspec-from-file"]);

/** Paths named on a `git commit` command line, which it commits whatever the index holds. */
function commitPaths(args, dir) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--") {
      out.push(...args.slice(i + 1));
      break;
    }
    if (COMMIT_VALUE_OPTS.has(a) || /^-[a-zA-Z]*[mFCct]$/.test(a)) i++;
    else if (!a.startsWith("-")) out.push(a);
  }
  return out.map((p) => resolve(dir, p));
}

/** The branch a `git checkout`/`git switch` moves to, when its words say so plainly; otherwise null. */
function switchedTo(sub, args) {
  if (sub !== "checkout" && sub !== "switch") return null;
  if (args.includes("--")) return null;
  const create = args.findIndex((a) => ["-b", "-B", "-c", "-C", "--orphan"].includes(a));
  if (create !== -1) return args[create + 1] ?? null;
  const named = args.filter((a) => !a.startsWith("-"));
  return named.length === 1 ? named[0] : null;
}

/** Text a commit message or a gh body comes from: inline values and the files named by -F/--file/--body-file. */
function messageText(args, dir, fileFlags) {
  const texts = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const eq = /^(--[\w-]+)=(.*)$/s.exec(a);
    const [flag, value] = eq ? [eq[1], eq[2]] : [a, args[i + 1]];
    if (fileFlags.includes(flag) && value !== undefined) {
      if (!eq) i++;
      if (value === "-") continue;
      const path = isAbsolute(value) ? value : resolve(dir, value);
      if (existsSync(path)) texts.push(readFileSync(path, "utf8"));
    }
  }
  return texts.join("\n");
}

const deny = (reason) => ({ decision: "deny", reason });

/**
 * Decides on one shell command run from `cwd`. Returns { decision: "deny", reason } or null to allow.
 * Exported for tests; the hook calls it with the event's command and working folder.
 */
export function check(command, cwd = process.cwd()) {
  let dir = cwd;
  const staged = [];
  // Branches this command switches to before it commits or pushes, by repository folder.
  const switched = new Map();
  const branchIn = (d) => (switched.has(d) ? switched.get(d) : currentBranch(d));
  for (const { raw, words } of splitCommands(command)) {
    if (words[0] === "cd" && words.length <= 2) {
      dir = resolve(dir, words[1] ?? process.env.HOME ?? dir);
      continue;
    }
    if (words[0] === "gh" && ["pr", "issue"].includes(words[1]) && ["create", "edit"].includes(words[2])) {
      if (hasAttribution(raw) || hasAttribution(messageText(words.slice(3), dir, ["--body-file", "-F"]))) {
        return deny(`Blocked: AI attribution in a gh ${words[1]} ${words[2]}. Remove the Co-Authored-By, "Generated with Claude Code" or 🤖 line.`);
      }
      continue;
    }
    const call = gitCall(words, dir);
    if (!call) continue;
    if (call.sub === "add" || call.sub === "stage") staged.push(...addedPaths(call.args, call.dir));
    const to = switchedTo(call.sub, call.args);
    if (to) switched.set(call.dir, to);
    if (call.sub === "push") {
      const targets = pushTargets(call.args, call.dir, branchIn(call.dir));
      const hit = targets === null ? "every branch" : targets.find((t) => PROTECTED.includes(t));
      if (hit) return deny(`Blocked: git push to ${hit}. Push a feature branch and open a PR instead.`);
    }
    if (call.sub !== "commit") continue;
    const branch = branchIn(call.dir);
    if (PROTECTED.includes(branch)) return deny(`Blocked: git commit on ${branch}. Create a feature branch first.`);
    if (hasAttribution(raw) || hasAttribution(messageText(call.args, call.dir, ["-F", "--file"]))) {
      return deny('Blocked: AI attribution in the commit message. Remove the Co-Authored-By, "Generated with Claude Code" or 🤖 line.');
    }
    let inIndex = [];
    try {
      inIndex = git(call.dir, "diff", "--cached", "--name-only").split("\n").filter(Boolean);
      if (call.args.some((a) => a === "-a" || a === "--all" || /^-[a-zA-Z]*a[a-zA-Z]*$/.test(a))) {
        inIndex.push(...git(call.dir, "diff", "--name-only").split("\n").filter(Boolean));
      }
    } catch {
      // Not a repository, or git failed: check only what this command stages.
    }
    const secret = [...staged, ...commitPaths(call.args, call.dir), ...inIndex].find(isSecretFile);
    if (secret) return deny(`Blocked: the commit would include ${basename(secret)}, a secrets file. Unstage it and add it to .gitignore.`);
  }
  return null;
}

/** The shell command in a hook event: a string, or an argv list such as ["bash", "-lc", "<script>"]. */
export function commandOf(event) {
  const c = event?.tool_input?.command ?? event?.tool_input?.cmd;
  if (typeof c === "string") return c;
  if (Array.isArray(c)) {
    const i = c.findIndex((w) => w === "-c" || w === "-lc");
    return i !== -1 && typeof c[i + 1] === "string" ? c[i + 1] : c.join(" ");
  }
  return null;
}

/** Runs as a hook: reads the event, prints a deny answer or nothing. Always exits 0. */
export async function main(stdin = process.stdin, stdout = process.stdout) {
  try {
    let input = "";
    for await (const chunk of stdin) input += chunk;
    const event = JSON.parse(input);
    const command = commandOf(event);
    if (!command) return;
    const result = check(command, event.cwd || process.cwd());
    if (result) {
      stdout.write(`${JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: result.reason } })}\n`);
    }
  } catch {
    // Fail open: a broken hook must never stop the agent's work.
  }
}

/** True when this file is the script being run, also when Codex's check imports it (paths compared after links). */
const isEntry = () => {
  try {
    return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
};
if (isEntry()) await main();
