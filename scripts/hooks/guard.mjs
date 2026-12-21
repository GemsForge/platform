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
 * - **Wiping:** a delete (`rm -r`, `find … -delete` without a name or path filter, `git clean -x`/`-X` with `-d`) whose
 *   target, after resolving `~`, `$HOME`, `..` and links, is `/` or a top-level folder, a home folder, the CloudStorage or
 *   a Google Drive root, `~/.claude`, `~/.codex`, `~/.agents` or `~/.gemsforge`, a git repository's root, its `.git`
 *   folder, a folder holding repositories, or a folder above any of these. Repositories inside temporary folders, linked
 *   worktrees (`git worktree remove` too) and anything inside a repository are the agent's call.
 * - **Keychain secrets:** `security find-generic-password` or `find-internet-password` with `-w` or `-g` (they print the
 *   value), `security dump-keychain`, and interactive `security` given either, also inside `$( )`, `<( )`, backticks
 *   or `eval` (#220). The keychain-tokens helper runs `security` itself and pipes values inside its own process, so its
 *   commands still work.
 * - **Token exec leaks:** the keychain-tokens helper's `exec … -- <command>` when the command, after wrappers and
 *   runners (`env`, `sudo`, `xargs`, `timeout`, `npx`, `npm exec`, `uv run`, `find -exec`, …), is a shell or `awk`,
 *   inline code (`node -e`, `python -c`, `perl -ne`, an interpreter reading its code from stdin, …), `jq` reading
 *   `$ENV`, or an environment dump (`env` alone, `printenv`, `set`, `export`, `eval`, `source`). Those can print or
 *   scramble a token so exec's redaction misses it (#273). Running a tool or a script file (`npx wrangler deploy`,
 *   `node deploy.mjs -e production`) is allowed. It narrows the risk; it can't list every tool that reads a variable.
 *
 * It asks first (Claude Code only; Codex hooks can only deny, so in Codex these print nothing):
 * - **Publishing:** `gh repo create --public`, `gh repo edit --visibility public`, `gh gist create --public`, and a Drive
 *   `share_file` to anyone with the link (#214).
 * - **Email:** the Gmail and Resend send tools, unless every recipient (to, cc, bcc) is one of the owner's own addresses
 *   (`selfEmails` in ~/.gemsforge/machine.json); then it allows the send without a prompt. Recipients it can't read
 *   (a draft, a reply to a thread, a broadcast) ask.
 *
 * Everything else is allowed. Any error inside the hook allows the command (fail open), and nothing is printed on allow.
 * A reason names the rule and, for secrets, the file name and, for wiping, the folder; never a file's contents.
 * Commands in loop bodies, `if` branches and after `!` are checked like any other.
 * Not parsed: commands inside another shell (`bash -c "…"`), aliases, scripts, `case` branches, function bodies, `env -S`,
 * zsh `=( )`, `$'…'` quoting and commands built at run time (`eval "$(echo …)"`). Through `xargs`, a push refspec that
 * comes only from input is not known.
 */
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Branches nothing is committed or pushed to directly. */
export const PROTECTED = ["staging", "master", "main"];

/**
 * AI attribution, line by line: a Co-Authored-By trailer naming an AI, a line starting with the Claude Code footer, or a
 * line starting with the robot emoji. A mention inside a sentence is not attribution.
 */
const AI_NAMES = /claude|anthropic|openai|chatgpt|\bgpt\b|codex|copilot|gemini/i;
export function hasAttribution(text) {
  if (!text) return false;
  for (const line of String(text).split(/\r?\n|\\n/)) {
    const trailer = /^\s*co-authored-by\s*[:=]\s*(.*)$/i.exec(line);
    if (trailer && AI_NAMES.test(trailer[1])) return true;
    if (/^\s*(🤖\s*)?generated (with|by) \[?claude code/i.test(line) || /^\s*🤖/u.test(line)) return true;
  }
  return false;
}

/** True for a file that must never be committed. Matches on the file's name only. */
export function isSecretFile(path) {
  const name = basename(String(path).replaceAll("\\", "/"));
  if (/^\.env(\..+)?$/i.test(name)) return !/\.(example|sample|template|dist)$/i.test(name);
  if (/\.(pem|key|p12|pfx|jks|keystore)$/i.test(name)) return true;
  if (/^id_(rsa|ed25519|ecdsa|dsa)$/i.test(name)) return true;
  return /^(credentials\.json|client_secret.*\.json|\.netrc)$/i.test(name);
}

/**
 * Splits a shell command into simple commands at `;`, `&&`, `||`, `|`, `&` and newlines outside quotes, `$( )` and
 * heredocs. Each part keeps its raw text (heredoc bodies included) and its top-level words with quotes removed.
 * The returned list also has `substitutions`: the text of each `$( )`, `<( )`, `>( )` and backtick substitution the
 * shell would run, nested ones included (#220). Single quotes and quoted heredocs (`<<'EOF'`) hold none.
 */
export function splitCommands(command) {
  const s = String(command);
  const parts = [];
  const stack = []; // open contexts: "'" single quote, '"' double quote, "(" command substitution
  const heredocs = [];
  const substitutions = [];
  const starts = []; // where each open "(" substitution or "`" began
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
        const { tag, strip, quoted } = heredocs.shift();
        let text = "";
        while (j < s.length) {
          const end = s.indexOf("\n", j);
          const line = s.slice(j, end === -1 ? s.length : end);
          body += line + "\n";
          j = end === -1 ? s.length : end + 1;
          if ((strip ? line.replace(/^\t+/, "") : line) === tag) break;
          text += line + "\n";
        }
        // An unquoted heredoc expands $( ) and backticks, as double quotes do.
        if (!quoted) substitutions.push(...splitCommands(`"${text.replaceAll('"', '\\"')}"`).substitutions);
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
    if (c === "\\" && s[i + 1] === "\n" && top !== "'") {
      raw += "\n";
      i++;
      continue;
    }
    if (c === "\\" && i + 1 < s.length) {
      raw += s[i + 1];
      add(stack.length ? c + s[i + 1] : s[i + 1]);
      i++;
      continue;
    }
    if (top === "`") {
      if (c === "`") {
        stack.pop();
        const body = s.slice(starts.pop(), i).replace(/\\([`$\\])/g, "$1");
        substitutions.push(...splitCommands(body).substitutions, body);
      }
      add(c);
      continue;
    }
    if (c === "`") {
      stack.push("`");
      starts.push(i + 1);
      add(c);
      continue;
    }
    if (top === '"') {
      if (c === '"') stack.pop();
      else if (c === "$" && s[i + 1] === "(") {
        stack.push("(");
        starts.push(i + 2);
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
        heredocs.push({ tag: m[3], strip: m[1] === "-", quoted: Boolean(m[2]) });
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
    // $( ), and process substitution <( ) and >( ): the shell runs what's inside.
    if ((c === "$" || c === "<" || c === ">") && s[i + 1] === "(") {
      stack.push("(");
      starts.push(i + 2);
      raw += "(";
      add(`${c}(`);
      i++;
      continue;
    }
    if (top === "(" || top === "p") {
      // A bare "(" inside a substitution (a subshell) nests: "p" closes without ending the substitution.
      if (c === "(") stack.push("p");
      else if (c === ")" && stack.pop() === "(") substitutions.push(s.slice(starts.pop(), i));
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
  parts.substitutions = substitutions;
  return parts;
}

/** A git call's working folder, subcommand and arguments, or null when the words aren't a git call. */
export function gitCall(words, cwd) {
  let i = 0;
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
export function pushTargets(args, dir, current = currentBranch(dir), fromInput = false) {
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
    if (tagsOnly || deleting || fromInput) return [];
    return current ? [current] : [];
  }
  return refspecs.map((r) => {
    if (deleting) return branchOf(r);
    const [src, dst] = r.split(":");
    const side = (x) => (x === "HEAD" || x === "@" || x.includes("$") ? current ?? "" : branchOf(x));
    if (dst !== undefined) return side(dst);
    return side(src);
  });
}

/** Paths a `git add` (or `git stage`) would stage: named paths, or every changed file for `.`, `-A`, `--all` or `-u`. */
function addedPaths(args, dir) {
  const paths = args.filter((a) => !a.startsWith("-") || a === "--");
  const named = paths.filter((a) => a !== "--");
  const everything = args.some((a) => ["-A", "--all", "-u", "--update"].includes(a)) || named.some((p) => p === "." || p === "*" || p === ":/");
  const out = named.map((p) => resolve(dir, p));
  if (everything || named.length) {
    try {
      // Changed and new files, inside named folders too; --full-name paths are from the repository root.
      const top = git(dir, "rev-parse", "--show-toplevel");
      const list = git(dir, "ls-files", "-m", "-o", "--exclude-standard", "--full-name", ...(everything ? [] : ["--", ...named]));
      out.push(...list.split("\n").filter(Boolean).map((p) => resolve(top, p)));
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
function switchedTo(sub, args, dir) {
  if (sub !== "checkout" && sub !== "switch") return null;
  if (args.includes("--")) return null;
  const create = args.findIndex((a) => ["-b", "-B", "-c", "-C", "--orphan"].includes(a));
  if (create !== -1) return args[create + 1] ?? null;
  if (args.includes("-")) return UNKNOWN;
  const named = args.filter((a) => !a.startsWith("-"));
  if (named.length !== 1) return null;
  // `-`, `@{-1}` and paths don't name the branch: fall back to asking git.
  if (named[0] === "-" || named[0].startsWith("@{") || named[0] === "." || existsSync(resolve(dir, named[0]))) return UNKNOWN;
  return named[0];
}
const UNKNOWN = Symbol("unknown branch");

/** Commit options whose value is message text, and gh options per subcommand whose value is a title or body. */
const COMMIT_TEXT = { values: ["-m", "--message", "--trailer"], files: ["-F", "--file"] };
const GH_TEXT = { values: ["--title", "-t", "--body", "-b", "--subject"], files: ["--body-file", "-F"] };
const GH_WRITES = { pr: ["create", "edit", "comment", "review", "merge"], issue: ["create", "edit", "comment"] };

/**
 * The message text a command writes: values of the text options, the files named by the file options, and (for `-F -`)
 * the command's own text, which holds the heredoc. Joined clusters such as `-am "msg"` and `-m"msg"` count.
 */
function messageText(args, dir, { values, files }, raw) {
  const texts = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const eq = /^(--[\w-]+)=(.*)$/s.exec(a);
    const joined = /^-[a-zA-Z]*([mFtb])(.+)$/s.exec(a);
    let flag = a;
    let value = args[i + 1];
    if (eq) [flag, value] = [eq[1], eq[2]];
    else if (joined && !a.startsWith("--")) [flag, value] = [`-${joined[1]}`, joined[2]];
    else if (/^-[a-zA-Z]+$/.test(a)) flag = `-${a.at(-1)}`;
    const isValue = values.includes(flag);
    if (!(isValue || files.includes(flag)) || value === undefined) continue;
    if (!eq && !joined) i++;
    if (isValue) texts.push(flag === "--trailer" ? value.replace(/^([\w-]+)=/, "$1: ") : value);
    else if (value === "-") texts.push(raw);
    else {
      const path = isAbsolute(value) ? value : resolve(dir, value);
      if (existsSync(path) && statSync(path).isFile()) texts.push(readFileSync(path, "utf8"));
    }
  }
  return texts.join("\n");
}

const deny = (reason) => ({ decision: "deny", reason });
const keychainDeny = (what) => deny(`Blocked: ${what} prints a Keychain secret. Use the keychain-tokens helper (apply, or lookup for a tool's config), which never shows the value.`);

// ---- Wiping ----
const isDir = (p) => {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
};
/** A path with links resolved as far as it exists; the rest is kept as written. */
export function real(p) {
  try {
    return realpathSync.native(p); // .native gives the real letter case on macOS.
  } catch {
    const parent = dirname(p);
    return parent === p ? p : join(real(parent), basename(p));
  }
}
/** True when `a` is `b` or a folder above it. */
const covers = (a, b) => a === b || b.startsWith(a === "/" ? "/" : `${a}/`);
/** Folders in a Google Drive account root that are roots too. */
const DRIVE_TOPS = ["My Drive", "Shared drives", "Other computers"];
const TOOL_FOLDERS = [".claude", ".codex", ".agents", ".gemsforge"];

/** The places nothing deletes as a whole, for a home folder; temp roots hold repositories the agent may remove. */
export function wipeContext({ home = process.env.HOME || homedir(), temp } = {}) {
  const h = real(home);
  const temps = temp ?? [...new Set([real(tmpdir()), "/private/tmp", "/private/var/folders"])];
  // One git call per folder and command: the repository root a folder is in, or null.
  const tops = new Map();
  const top = (d) => {
    if (!tops.has(d)) {
      try {
        tops.set(d, real(git(d, "rev-parse", "--show-toplevel")));
      } catch {
        tops.set(d, null);
      }
    }
    return tops.get(d);
  };
  return { home: h, temp: temps, top };
}

/**
 * What deleting the folder `t` (absolute, links resolved) would wipe, or null when it is the agent's call.
 * `repoTop` is the main repository the command runs in, if any.
 */
export function wipes(t, { home, temp, top = () => null }, repoTop = null) {
  const segs = t.split("/").filter(Boolean);
  if (segs.length <= 1 || (segs[0] === "private" && segs.length <= 2)) return t === "/" ? "the whole disk" : "a top-level system folder";
  if (segs[0] === "Volumes" && segs.length === 2) return "a mounted drive";
  if (["Users", "home"].includes(segs[0]) && segs.length === 2) return covers(t, home) ? "the home folder" : "a home folder";
  if (covers(t, home)) return "the home folder";
  for (const n of TOOL_FOLDERS) if (covers(t, join(home, n))) return `~/${n}`;
  const cloud = join(home, "Library/CloudStorage");
  if (covers(t, cloud)) return "the CloudStorage folder";
  if (t.startsWith(`${cloud}/`)) {
    const rest = t.slice(cloud.length + 1).split("/");
    if (rest.length === 1 || (rest.length === 2 && DRIVE_TOPS.includes(rest[1]))) return "a Google Drive root";
  }
  if (covers(t, join(home, "Google Drive"))) return "the Google Drive folder";
  if (temp.some((d) => t.startsWith(`${d}/`))) return null;
  try {
    if (lstatSync(t).isSymbolicLink()) return null; // rm removes the link, not what it points to.
  } catch {
    // Missing: the checks below find nothing.
  }
  if (basename(t) === ".git" && isDir(t)) return "a .git folder";
  // Inside another repository's working tree (fixtures, vendored or cloned dependencies, build output): the agent's call.
  const outer = top(dirname(t));
  if (outer && t !== outer && t.startsWith(`${outer}/`)) return null;
  if (isDir(join(t, ".git"))) return "a git repository";
  if (repoTop && covers(t, repoTop) && !temp.some((d) => repoTop.startsWith(`${d}/`))) return "a git repository";
  if (isDir(t)) {
    try {
      const children = readdirSync(t, { withFileTypes: true }).slice(0, 1000);
      if (children.some((c) => c.isDirectory() && isDir(join(t, c.name, ".git")))) return "a folder holding git repositories";
    } catch {
      // Unreadable: nothing to say.
    }
  }
  return null;
}

/**
 * Expands ~, $HOME, $PWD, $(pwd), $(git rev-parse --show-toplevel), variables set earlier in the command and set
 * environment variables in a path word; null when it can't be known (other $( ), unset variables, ~user, or a relative
 * path after a `cd` that couldn't be followed).
 */
function expand(word, dir, home, vars = new Map(), top = () => null) {
  let w = word;
  if (w === "~" || w.startsWith("~/")) w = home + w.slice(1);
  else if (w.startsWith("~")) return null;
  if (dir) {
    w = w.replace(/\$\(\s*pwd\s*\)|`pwd`/g, dir);
    w = w.replace(/\$\(\s*git rev-parse --show-toplevel\s*\)/g, (m) => top(dir) ?? m);
  }
  w = w.replace(/\$\{?([A-Za-z_][A-Za-z0-9_]*)\}?/g, (m, v) => {
    if (v === "HOME") return home;
    if (v === "PWD") return dir ?? m;
    if (vars.has(v)) return vars.get(v) ?? m;
    return process.env[v] ?? m;
  });
  if (/[$`]/.test(w)) return null;
  return dir || isAbsolute(w) ? w : null;
}

/** `a/{b,c}` as `a/b` and `a/c` (one group at a time, a few levels deep). */
function braces(word, depth = 0) {
  const m = /^(.*?)\{([^{}]*,[^{}]*)\}(.*)$/s.exec(word);
  if (!m || depth > 3) return [word];
  return m[2].split(",").flatMap((o) => braces(`${m[1]}${o}${m[3]}`, depth + 1));
}

/**
 * The folder a delete argument would remove, links resolved: `x/*` and `x/.*` count as `x`; another pattern, or a
 * word that can't be known, gives null. A link named without a trailing slash is removed itself, not what it points to.
 */
export function deleteTarget(word, dir, home, vars, top) {
  let w = expand(word, dir, home, vars, top);
  if (w === null || w === "") return null;
  if (/\/\*\/+$/.test(w)) w = w.replace(/\/+$/, ""); // `x/*/` is every folder in x
  const parts = w.split("/");
  if (["*", ".*"].includes(parts.at(-1)) && parts.length > 1) w = parts.slice(0, -1).join("/") || "/";
  else if (["*", ".*"].includes(w)) w = ".";
  if (/[*?[\]{}]/.test(w)) return null;
  const slash = w.endsWith("/") && w !== "/";
  const path = resolve(dir ?? "/", w);
  try {
    if (!slash && lstatSync(path).isSymbolicLink()) return join(real(dirname(path)), basename(path));
  } catch {
    // Missing: resolve what exists.
  }
  return real(path);
}

/** Leading words that run the next command: sudo, env, time and the like, with their options. */
function unwrap(words) {
  let w = [...words];
  for (let guard = 0; guard < 10 && w.length; guard++) {
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0])) w = w.slice(1);
    else if (["sudo", "doas"].includes(basename(w[0]))) {
      w = w.slice(1);
      while (w[0]?.startsWith("-")) w = w.slice(["-u", "-g", "-C", "-h", "-p", "-U", "-r", "-t"].includes(w[0]) ? 2 : 1);
    } else if (["!", "if", "then", "elif", "else", "while", "until", "do", "{", "("].includes(w[0])) w = w.slice(1);
    else if (/^\(+[^(]/.test(w[0])) w = [w[0].replace(/^\(+/, ""), ...w.slice(1)];
    else if (w[0] === "command" && /^-[pvV]*[vV]/.test(w[1] ?? "")) break; // `command -v x` looks x up, never runs it
    else if (["command", "builtin", "exec", "nohup", "time", "noglob", "stdbuf"].includes(w[0])) w = w.slice(1).filter((x, i) => i > 0 || !x.startsWith("-"));
    else if (basename(w[0]) === "env") {
      w = w.slice(1);
      while (w.length && (w[0].startsWith("-") || /^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0]))) w = w.slice(["-u", "--unset", "-C", "--chdir"].includes(w[0]) ? 2 : 1);
    } else if (basename(w[0]) === "xargs") {
      w = w.slice(1);
      // Options that take the next word as a value (GNU and BSD xargs); `--opt=value` is one word.
      while (w[0]?.startsWith("-")) w = w.slice(["-I", "-J", "-L", "-R", "-S", "-n", "-P", "-s", "-E", "-d", "-a", "--max-args", "--max-procs", "--max-chars", "--max-lines", "--delimiter", "--arg-file", "--eof", "--replace"].includes(w[0]) ? 2 : 1);
    }
    else if (w[0] === "nice" || w[0] === "timeout") w = w.slice(1).filter((x, i, a) => !(a.slice(0, i + 1).every((y) => y.startsWith("-") || /^\d/.test(y))));
    else break;
  }
  return w;
}

/** find tests that narrow what it deletes; without one, `find X -delete` empties X. */
const FIND_FILTERS = /^-(i?name|i?path|i?wholename|i?regex|newer\w*|[acm](time|min)|size|empty|user|group|perm|links|inum|samefile|i?lname|uid|gid)$/;

/** The words of a delete that may wipe a folder, as { tool, args, dir }, or null. */
function deleteArgs(words, dir) {
  const w = unwrap(words);
  const tool = basename(w[0] ?? "");
  if (tool === "rm") {
    let recursive = false;
    const args = [];
    let opts = true;
    for (const a of w.slice(1)) {
      if (opts && a === "--") opts = false;
      else if (opts && a.startsWith("--")) recursive ||= a === "--recursive";
      else if (opts && /^-[a-zA-Z]+$/.test(a)) recursive ||= /[rR]/.test(a);
      else args.push(a);
    }
    return recursive ? { tool: "rm -r", args } : null;
  }
  if (tool === "find") {
    const rest = w.slice(1);
    let i = 0;
    while (/^-[HLPEXsdx]$/.test(rest[i] ?? "")) i++;
    const roots = [];
    while (i < rest.length && !/^[-(!]/.test(rest[i])) roots.push(rest[i++]);
    const exprs = rest.slice(i);
    const deletes = exprs.includes("-delete") || exprs.some((e, j) => /^-exec(dir)?$/.test(e) && basename(exprs[j + 1] ?? "") === "rm");
    if (!deletes || exprs.some((e) => FIND_FILTERS.test(e))) return null;
    return { tool: "find -delete", args: roots.length ? roots : ["."] };
  }
  return null;
}

/** For `git clean`: the folders it would empty when it also removes ignored files (-x or -X) and folders (-d). */
function cleanArgs(args) {
  const excludes = [];
  const flags = new Set();
  const paths = [];
  let opts = true;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (opts && a === "--") opts = false;
    else if (opts && (a === "-e" || a === "--exclude")) excludes.push(args[++i] ?? "");
    else if (opts && /^(-e|--exclude=)./.test(a)) excludes.push(a.replace(/^(-e|--exclude=)/, ""));
    else if (opts && a.startsWith("--")) flags.add(a);
    else if (opts && /^-[a-zA-Z]+$/.test(a)) for (const c of a.slice(1)) flags.add(c);
    else paths.push(a);
  }
  if (flags.has("n") || flags.has("--dry-run") || flags.has("i") || flags.has("--interactive")) return null;
  if (!(flags.has("f") || flags.has("--force")) || !flags.has("d") || !(flags.has("x") || flags.has("X"))) return null;
  // Keeping .env with -e is what the reason asks for.
  if (excludes.some((e) => e.includes(".env"))) return null;
  return paths.length ? paths : ["."];
}

/** The main repository (its .git is a folder) that `dir` is inside, or null. */
function mainRepo(dir, top) {
  const t = dir && top(dir);
  return t && isDir(join(t, ".git")) ? t : null;
}

/**
 * Decides on one shell command run from `cwd`. Returns { decision: "deny", reason } or null to allow.
 * Exported for tests; the hook calls it with the event's command and working folder.
 */
export function check(command, cwd = process.cwd(), options = {}) {
  let dir = cwd;
  let ctx;
  const wipeCtx = () => (ctx ??= wipeContext(options));
  let asked = null;
  const staged = [];
  // Branches this command switches to before it commits or pushes, by repository folder.
  const switched = new Map();
  const branchIn = (d) => (switched.has(d) && switched.get(d) !== UNKNOWN ? switched.get(d) : currentBranch(d));
  // Folder the next command runs in; null after a `cd` that can't be followed (relative paths are then unknown).
  let known = true;
  const vars = new Map();
  const split = splitCommands(command);
  // eval bodies already checked in this call; without it `$(eval $(eval …))` costs 2^depth.
  const evals = options.evals ?? new Set();
  if (options.nested) split.substitutions = [];
  // What a substitution runs is checked like any command: `T=$(security … -w)` hands the value to the agent too.
  // Nested substitutions are in the list too, so the recursion is one level deep at most per entry.
  for (const inner of split.substitutions) {
    const result = check(inner, cwd, { ...options, nested: true, evals });
    if (result?.decision === "deny") return result;
  }
  for (const part of split) {
    const { raw } = part;
    let first = part.words;
    // A subshell or group: `(rm -rf .)`, `{ rm -rf .; }`.
    if (first[0] === "(" || first[0] === "{") first = first.slice(1);
    else if (first[0]?.startsWith("(")) first = [first[0].slice(1), ...first.slice(1)];
    if (part.words[0]?.startsWith("(") && first.at(-1)?.endsWith(")")) first = [...first.slice(0, -1), first.at(-1).slice(0, -1)].filter((w, i, a) => w !== "" || i < a.length - 1);
    // Plain assignments (`D=$PWD`, `export D=…`) are remembered for later words.
    const assigns = (first[0] === "export" ? first.slice(1) : first).filter(Boolean);
    if (assigns.length && assigns.every((w) => /^[A-Za-z_][A-Za-z0-9_]*=/.test(w))) {
      for (const a of assigns) {
        const [, k, v] = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/s.exec(a);
        vars.set(k, expand(v, known ? dir : null, wipeCtx().home, vars, wipeCtx().top));
      }
      continue;
    }
    const words = unwrap(first);
    if (words[0] === "cd" && words.length <= 2) {
      const to = words[1] === undefined ? wipeCtx().home : expand(words[1], known ? dir : null, wipeCtx().home, vars, wipeCtx().top);
      if (to === null) known = false;
      else {
        dir = resolve(dir, to);
        known = true;
      }
      continue;
    }
    const keychain = keychainRead(words, command);
    if (keychain) return keychainDeny(keychain);
    const leak = tokenExecLeak(words);
    if (leak) return deny(`Blocked: token.mjs exec would run ${leak}, which can print or change a token so redaction misses it. Run the tool or a script file itself, such as exec --env CLOUDFLARE_API_TOKEN=<name> -- npx wrangler deploy.`);
    // `eval` runs its words as a command.
    const evalKey = `${known ? dir : cwd}\n${words.slice(1).join(" ")}`;
    if (words[0] === "eval" && words.length > 1 && !evals.has(evalKey)) {
      evals.add(evalKey);
      const inner = check(words.slice(1).join(" "), known ? dir : cwd, { ...options, nested: false, evals });
      if (inner?.decision === "deny") return inner;
    }
    const pub = publishes(words);
    if (pub) {
      asked ??= { decision: "ask", reason: `Publishing: ${pub} makes it public. The owner approves it first.` };
      continue;
    }
    const del = deleteArgs(words, dir);
    if (del) {
      const c = wipeCtx();
      const here = known ? dir : null;
      for (const a of del.args.flatMap((w) => braces(w))) {
        const t = deleteTarget(a, here, c.home, vars, c.top);
        const what = t && wipes(t, c, mainRepo(here, c.top));
        if (what) return deny(`Blocked: ${del.tool} would wipe ${what} (${t.replace(c.home, "~")}). Delete only what's inside that you mean to.`);
      }
      continue;
    }
    if (basename(words[0] ?? "") === "gh" && GH_WRITES[words[1]]?.includes(words[2])) {
      if (hasAttribution(messageText(words.slice(3), dir, GH_TEXT, raw))) {
        return deny(`Blocked: AI attribution in a gh ${words[1]} ${words[2]}. Remove the Co-Authored-By, "Generated with Claude Code" or 🤖 line.`);
      }
      continue;
    }
    const call = gitCall(words, dir);
    if (!call) continue;
    if (call.sub === "clean") {
      const c = wipeCtx();
      for (const p of cleanArgs(call.args) ?? []) {
        if (!known && call.dir === dir) continue; // after a `cd` it couldn't follow, only `git -C` says where
        const target = p === ":/" ? mainRepo(call.dir, c.top) : real(resolve(call.dir, p));
        const top = target && mainRepo(target, c.top);
        if (top && target === top && !c.temp.some((d) => top.startsWith(`${d}/`))) {
          return deny(`Blocked: git clean -x at a repository root would wipe its ignored files, .env included (${top.replace(c.home, "~")}). Clean a subfolder or leave out -x.`);
        }
      }
      continue;
    }
    if (call.sub === "add" || call.sub === "stage") staged.push(...addedPaths(call.args, call.dir));
    const to = switchedTo(call.sub, call.args, call.dir);
    if (to) switched.set(call.dir, to);
    if (call.sub === "push") {
      // Through xargs the refspecs come from input, so only a protected branch named here counts.
      const viaXargs = first.slice(0, first.length - words.length).some((x) => basename(x) === "xargs");
      const targets = pushTargets(call.args, call.dir, branchIn(call.dir), viaXargs);
      const hit = targets === null ? "every branch" : targets.find((t) => PROTECTED.includes(t));
      if (hit) return deny(`Blocked: git push to ${hit}. Push a feature branch and open a PR instead.`);
    }
    if (call.sub !== "commit") continue;
    const branch = branchIn(call.dir);
    if (PROTECTED.includes(branch)) return deny(`Blocked: git commit on ${branch}. Create a feature branch first.`);
    if (hasAttribution(messageText(call.args, call.dir, COMMIT_TEXT, raw))) {
      return deny('Blocked: AI attribution in the commit message. Remove the Co-Authored-By, "Generated with Claude Code" or 🤖 line.');
    }
    let inIndex = [];
    try {
      // Deletions (--diff-filter=d leaves them out) are how a secrets file leaves the repository: never blocked.
      const top = git(call.dir, "rev-parse", "--show-toplevel");
      inIndex = git(call.dir, "diff", "--cached", "--name-only", "--diff-filter=d").split("\n").filter(Boolean).map((p) => resolve(top, p));
      if (call.args.some((a) => a === "-a" || a === "--all" || /^-[a-zA-Z]*a[a-zA-Z]*$/.test(a))) {
        inIndex.push(...git(call.dir, "diff", "--name-only", "--diff-filter=d").split("\n").filter(Boolean).map((p) => resolve(top, p)));
      }
    } catch {
      // Not a repository, or git failed: check only what this command stages.
    }
    const named = [...staged, ...commitPaths(call.args, call.dir)].filter((p) => existsSync(p));
    const secret = [...named, ...inIndex].find(isSecretFile);
    if (secret) return deny(`Blocked: the commit would include ${basename(secret)}, a secrets file. Unstage it and add it to .gitignore.`);
  }
  return asked;
}

// ---- Boundary (#214): what asks first ----

/**
 * One recipient, strictly: a bare `local@domain`, or `Name <local@domain>` whose name has no <, >, @, comma,
 * semicolon or quote. Anything else (several addresses in one string, a quoted name, an object) is null.
 */
const EMAIL = /^[^\s@<>",;()\[\]]+@[^\s@<>",;()\[\]]+\.[^\s@<>",;()\[\]]+$/;
export function parseAddress(value) {
  if (typeof value !== "string" || /[\u0000-\u001f\u007f\u200b-\u200f\u2028\u2029\ufeff]/.test(value)) return null;
  const s = value.trim();
  if (EMAIL.test(s)) return s.toLowerCase();
  const named = /^([^<>@,;"]*)<([^<>]+)>$/.exec(s);
  return named && EMAIL.test(named[2].trim()) ? named[2].trim().toLowerCase() : null;
}

/** Reads to, cc and bcc: { ok: [addresses], bad: count it couldn't read }. Missing fields are fine. */
function recipients(input) {
  const ok = [];
  let bad = 0;
  for (const field of ["to", "cc", "bcc"]) {
    const v = input?.[field];
    if (v === undefined || v === null) continue;
    for (const item of Array.isArray(v) ? v : [v]) {
      const a = parseAddress(item);
      if (a) ok.push(a);
      else bad++;
    }
  }
  return { ok, bad };
}
/** A batch: every item must be an object with at least one readable recipient. */
function batch(input) {
  if (!Array.isArray(input.emails) || !input.emails.length) return null;
  const all = { ok: [], bad: 0 };
  for (const item of input.emails) {
    const r = item && typeof item === "object" && !Array.isArray(item) ? recipients(item) : { ok: [], bad: 1 };
    if (!r.ok.length && !r.bad) r.bad = 1;
    all.ok.push(...r.ok);
    all.bad += r.bad;
  }
  return all;
}
/** Gmail's send_message, reply and forward share their names with chat tools; only email-shaped calls count. */
const EMAIL_FIELDS = ["to", "cc", "bcc", "draftId", "messageId", "threadId"];
const emailShaped = (i) => EMAIL_FIELDS.some((f) => Object.hasOwn(i, f));

/**
 * MCP tools that send email, by the name after `mcp__<server>__`: how to read their recipients. `undefined` means not
 * an email (no opinion); `null` means the recipients can't be read from the call.
 */
export const SEND_TOOLS = {
  send_message: (i) => (!emailShaped(i) ? undefined : i.draftId ? null : recipients(i)),
  // A reply may add the thread's CC unless cc is given, so it counts only with both to and cc set.
  reply: (i) => (!emailShaped(i) ? undefined : i.replyAll || i.to === undefined || i.cc === undefined ? null : recipients(i)),
  forward: (i) => (!emailShaped(i) ? undefined : recipients(i)),
  "send-email": recipients,
  "send-batch-emails": batch,
  "send-new-inbox-email": recipients,
  "forward-inbox-thread-email": recipients,
  "reply-to-inbox-thread-email": () => null,
  "send-inbox-draft": () => null,
  "send-broadcast": () => null,
};
/** Other tools that ask first: sharing publicly, and events that can send email. */
const ASK_TOOLS = {
  share_file: (i) => (i.permissionId === "anyoneWithLink" ? "Publishing: this shares a Drive file with anyone who has the link. The owner approves it first." : null),
  "share-email": () => "Publishing: this makes a public link to an email. The owner approves it first.",
  "send-event": () => "Email: this event can start automations that email contacts. The owner approves it first.",
};
/** The hook matcher for these tools, for Claude Code settings. */
export const TOOL_MATCHER = `^mcp__.+__(${[...Object.keys(SEND_TOOLS), ...Object.keys(ASK_TOOLS)].join("|")})$`;

/** The owner's own addresses from ~/.gemsforge/machine.json `selfEmails`; empty when unset or unreadable. */
export function selfEmails(home = process.env.HOME || homedir()) {
  try {
    const m = JSON.parse(readFileSync(join(home, ".gemsforge", "machine.json"), "utf8"));
    return Array.isArray(m.selfEmails) ? m.selfEmails.map(parseAddress).filter(Boolean) : [];
  } catch {
    return [];
  }
}

/**
 * Decides on an MCP tool call. Returns { decision: "allow" | "ask", reason } or null for no opinion.
 * Email: allow only when every recipient reads cleanly as one of the owner's; ask otherwise. The reason names only
 * other recipients that read cleanly, never the owner's addresses.
 */
export function checkTool(name, input = {}, self = selfEmails()) {
  const tool = /^mcp__.+?__(.+)$/.exec(String(name))?.[1];
  if (!tool || !input || typeof input !== "object") return null;
  if (Object.hasOwn(ASK_TOOLS, tool)) {
    const reason = ASK_TOOLS[tool](input);
    return reason ? { decision: "ask", reason } : null;
  }
  if (!Object.hasOwn(SEND_TOOLS, tool)) return null;
  const read = SEND_TOOLS[tool](input);
  if (read === undefined) return null;
  if (!read || (!read.ok.length && !read.bad)) return { decision: "ask", reason: "Email: the recipients can't be read from this call, so the owner approves it first." };
  const mine = new Set(self);
  if (!mine.size) return { decision: "ask", reason: "Email: the owner's own addresses aren't set (workspace-sync --self-email), so every send is approved first." };
  const others = [...new Set(read.ok)].filter((a) => !mine.has(a));
  if (!others.length && !read.bad) return { decision: "allow", reason: "Email to the owner only." };
  const parts = [others.length && others.join(", "), read.bad && `${read.bad} recipient${read.bad === 1 ? "" : "s"} it couldn't read`].filter(Boolean);
  return { decision: "ask", reason: `Email to someone other than the owner (${parts.join("; ")}). The owner approves it first.` };
}

/** Options of `security find-*-password` that take a value: their letter ends a joined cluster such as `-sw`. */
const KEYCHAIN_VALUES = { "find-generic-password": "acCDGjls", "find-internet-password": "acCdDjlpPrst" };

/**
 * A `security` call that prints a Keychain secret (#220), as text for the reason, or null. `whole` is the full command,
 * for interactive mode (`security -i`, or no subcommand), where the subcommands arrive on stdin.
 */
export function keychainRead(words, whole = "") {
  if (basename(words[0] ?? "") !== "security") return null;
  let i = 1;
  let interactive = false;
  let help = false;
  while (i < words.length && /^-[A-Za-z]/.test(words[i])) {
    const f = words[i];
    // -i, or -p (an interactive prompt), reads subcommands from stdin; -h only prints help.
    if (/^-[hlqv]*[ip]/.test(f)) interactive = true;
    if (f.includes("h")) help = true;
    i += /^-[hilqv]*p$/.test(f) ? 2 : 1;
  }
  const sub = words[i];
  if (help && sub === undefined) return null;
  if (interactive || sub === undefined) {
    return /\b(find-(generic|internet)-password|dump-keychain)\b/.test(whole) ? "interactive security with a Keychain read" : null;
  }
  if (sub === "dump-keychain") return "security dump-keychain";
  const values = KEYCHAIN_VALUES[sub];
  if (!values) return null;
  for (let j = i + 1; j < words.length; j++) {
    const a = words[j];
    if (a === "--") break;
    if (!/^-[A-Za-z]/.test(a)) continue;
    for (let k = 1; k < a.length; k++) {
      if (a[k] === "w" || a[k] === "g") return `security ${sub} -${a[k]}`;
      if (values.includes(a[k])) {
        if (k === a.length - 1) j++; // the value is the next word
        break;
      }
    }
  }
  return null;
}

/** Shells and shell-like tools: whatever they run, from -c, a file or stdin, can print or change a token. */
const SHELLS = new Set(["sh", "bash", "zsh", "dash", "ksh", "mksh", "fish", "csh", "tcsh", "pwsh", "busybox", "awk", "gawk", "mawk", "nawk"]);
/**
 * Interpreters: the short option letters and long options that run inline code, and the letters and long options whose
 * value follows (so it isn't taken for the script). With no script file an interpreter reads code from stdin.
 */
const INTERPRETERS = {
  node: { inline: "ep", long: ["--eval", "--print"], value: "rC", longValue: ["--require", "--import", "--conditions", "--loader", "--experimental-loader", "--env-file", "--input-type", "--title", "--inspect-port", "--redirect-warnings"] },
  bun: { inline: "ep", long: ["--eval", "--print"], value: "r", longValue: ["--preload", "--env-file", "--cwd", "--tsconfig-override"] },
  tsx: { inline: "ep", long: ["--eval", "--print"], value: "r", longValue: ["--require", "--import", "--tsconfig", "--env-file"] },
  "ts-node": { inline: "ep", long: ["--eval", "--print"], value: "rP", longValue: ["--require", "--project", "--compiler"] },
  python: { inline: "c", long: [], value: "WXQ", longValue: [], module: true },
  perl: { inline: "eE", long: [], value: "IMmx", longValue: [] },
  ruby: { inline: "e", long: [], value: "IrCE", longValue: ["--encoding"] },
  php: { inline: "rR", long: [], value: "cdz", longValue: [] },
  lua: { inline: "e", long: [], value: "l", longValue: [] },
  rscript: { inline: "e", long: [], value: "", longValue: [] },
  osascript: { inline: "e", long: [], value: "l", longValue: [] },
};
/** Commands that print the environment, or run text as shell code. */
const DUMPS = new Set(["env", "printenv", "set", "declare", "typeset", "export", "eval", "source", "."]);
/** Runners that start another command, and their options whose value follows. */
const RUNNERS = {
  npx: ["-p", "--package", "--cache", "--userconfig"],
  bunx: ["-p", "--package"],
  pnpx: [],
  uvx: ["--from", "--with", "-p", "--python"],
  timeout: ["-s", "--signal", "-k", "--kill-after"],
  gtimeout: ["-s", "--signal", "-k", "--kill-after"],
  caffeinate: ["-w", "-t"],
  watch: ["-n", "--interval", "-d"],
  nice: ["-n", "--adjustment"],
  arch: [],
};
/** `<tool> <subcommand>` pairs that run the command after them. */
const SUBRUNNERS = { npm: ["exec", "x"], pnpm: ["exec", "dlx"], yarn: ["exec", "dlx"], bun: ["x", "run"], uv: ["run"], poetry: ["run"], pipx: ["run"], deno: ["run", "task"] };

/** Strips wrappers and runners in front of the command that really runs. */
function peel(words) {
  let w = [...words];
  for (let n = 0; n < 20 && w.length; n++) {
    const tool = basename(w[0]);
    let rest = null;
    if (Object.hasOwn(RUNNERS, tool)) {
      rest = w.slice(1);
      const takes = RUNNERS[tool];
      while (rest.length && rest[0].startsWith("-") && rest[0] !== "--") rest = rest.slice(takes.includes(rest[0]) ? 2 : 1);
      if (rest[0] === "--") rest = rest.slice(1);
      if (tool === "timeout" || tool === "gtimeout") rest = rest.slice(1); // the duration
    } else if (Object.hasOwn(SUBRUNNERS, tool) && SUBRUNNERS[tool].includes(w[1]) && !(tool === "deno" && w[1] === "run") && !(tool === "bun" && w[1] === "run")) {
      rest = w.slice(2);
      while (rest.length && rest[0].startsWith("-") && rest[0] !== "--") rest = rest.slice(1);
      if (rest[0] === "--") rest = rest.slice(1);
    } else if ((tool === "yarn" || tool === "pnpm") && w[1] === "node") {
      rest = w.slice(1); // `yarn node …` runs node with the rest
    } else if (tool === "script") {
      rest = w.slice(1);
      while (rest[0]?.startsWith("-")) rest = rest.slice(["-F", "-t", "-T"].includes(rest[0]) ? 2 : 1);
      rest = rest.slice(1); // the typescript file
    } else if (tool === "find") {
      const at = w.findIndex((x) => ["-exec", "-execdir", "-ok", "-okdir"].includes(x));
      if (at !== -1) rest = w.slice(at + 1);
    }
    if (rest === null) {
      // Runners are read first, so `timeout -s KILL 5 x` keeps its signal's value; then the shared wrappers.
      const u = unwrap(w);
      if (u.length === w.length && u.every((x, i) => x === w[i])) break;
      w = u;
    } else w = rest;
  }
  return w;
}

/** The inline-code option an interpreter's arguments use, "stdin" when no script file is given, or null. */
function interpreterLeak(spec, args) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "-") return "stdin";
    if (a === "--") return args[i + 1] === undefined || args[i + 1] === "-" ? "stdin" : null;
    if (!a.startsWith("-")) return null; // the script: what follows is its own arguments
    if (a.startsWith("--")) {
      const name = a.split("=")[0];
      if (spec.long.includes(name)) return name;
      if (spec.longValue.includes(name) && !a.includes("=")) i++;
      continue;
    }
    for (let k = 1; k < a.length; k++) {
      if (spec.inline.includes(a[k])) return `-${a[k]}`;
      if (spec.module && a[k] === "m") {
        const module = a.slice(k + 1) || args[i + 1];
        return ["code", "pdb", "idlelib"].includes(module) ? `-m ${module}` : null;
      }
      if (spec.value.includes(a[k])) {
        if (k === a.length - 1) i++;
        break;
      }
    }
  }
  return "stdin";
}

/**
 * What a keychain-tokens `exec … -- <command>` would run that could leak a token past its redaction (#273), as text
 * for the reason, or null. `words` is one simple command; a pipe after it gets already-redacted output.
 */
export function tokenExecLeak(words) {
  const w = unwrap(words);
  const at = w.findIndex((x, i) => basename(x) === "token.mjs" && w[i + 1] === "exec");
  if (at === -1) return null;
  const sep = w.indexOf("--", at + 2);
  if (sep === -1 || sep === w.length - 1) return null;
  const inner = w.slice(sep + 1);
  if (basename(inner[0]) === "env" && inner.some((x) => x === "-S" || x.startsWith("--split-string"))) return "env -S (a command built from a string)";
  const runs = peel(inner);
  if (!runs.length) return `${basename(inner[0])} with no command (it prints every variable)`;
  const tool = basename(runs[0]);
  const args = runs.slice(1);
  // A second exec inside the first: check what it runs.
  if (runs.some((x, i) => basename(x) === "token.mjs" && runs[i + 1] === "exec")) return tokenExecLeak(runs);
  if (DUMPS.has(tool)) return tool;
  if (["npm", "yarn", "pnpm", "bun"].includes(tool) && ["run", "run-script"].includes(args[0]) && args[1] === "env") return `${tool} run env (it prints every variable)`;
  if (SHELLS.has(tool)) return /awk$/.test(tool) ? `awk (${tool})` : `a shell (${tool})`;
  if (tool === "jq" || tool === "gojq") return args.some((a) => /\$ENV|\benv\b/.test(a)) ? `${tool} reading the environment` : null;
  if (tool === "deno") {
    const sub = args.find((a) => !a.startsWith("-"));
    if (sub === undefined || ["eval", "repl"].includes(sub)) return `deno ${sub ?? "(a REPL)"}`;
    if (sub === "run") {
      const leak = interpreterLeak({ inline: "", long: [], value: "", longValue: ["--config", "--import-map", "--env-file", "--lock", "--cert"] }, args.slice(args.indexOf("run") + 1));
      return leak === "stdin" ? "deno run reading its code from stdin" : null;
    }
    return null;
  }
  // Versioned and alternative names: node22, nodejs, python3.12, pypy3, lua5.4, luajit.
  const bare = tool.toLowerCase().replace(/[\d.]+$/, "");
  const key = { nodejs: "node", pypy: "python", luajit: "lua" }[bare] ?? bare;
  if (!Object.hasOwn(INTERPRETERS, key)) return null;
  const leak = interpreterLeak(INTERPRETERS[key], args);
  if (!leak) return null;
  return leak === "stdin" ? `${tool} reading its code from stdin` : `inline code (${tool} ${leak})`;
}

/** `gh` commands that make something public: they ask first. */
function publishes(words) {
  if (basename(words[0] ?? "") !== "gh") return null;
  const [, area, verb, ...rest] = words;
  const has = (...flags) => rest.some((a) => flags.includes(a));
  const visibility = rest.some((a, i) => a === "--visibility=public" || (a === "--visibility" && rest[i + 1] === "public"));
  if (area === "repo" && verb === "create" && has("--public")) return "gh repo create --public";
  if (area === "repo" && verb === "edit" && visibility) return "gh repo edit --visibility public";
  if (area === "gist" && verb === "create" && has("--public", "-p")) return "gh gist create --public";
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

/** Runs as a hook: reads the event, prints a deny, ask or allow answer, or nothing. Always exits 0. `--codex`: deny only. */
export async function main(stdin = process.stdin, stdout = process.stdout, codex = process.argv.includes("--codex")) {
  try {
    let input = "";
    for await (const chunk of stdin) input += chunk;
    const event = JSON.parse(input);
    const name = String(event?.tool_name ?? "");
    let result;
    if (name.startsWith("mcp__")) result = checkTool(name, event.tool_input);
    else {
      const command = commandOf(event);
      if (!command) return;
      result = check(command, event.cwd || process.cwd());
    }
    // Codex hooks can only deny: there, asking and allowing are left to Codex's own approvals.
    if (!result || (codex && result.decision !== "deny")) return;
    stdout.write(`${JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: result.decision, permissionDecisionReason: result.reason } })}\n`);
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
