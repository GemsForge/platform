// My AI Kit guard for a Mac (GemsForge client kit, PLAT-246). Codex runs it before each step, through the hook
// the setup adds to ~/.codex/hooks.json. It stops a step that would delete a file, send something out of the
// computer, open a client's file she didn't name or copy a client's file out of Clients, and says why in plain words.
// It runs with the JavaScript for Automation that every Mac has: osascript -l JavaScript guard.js <mode> <folder>.
//   pretool <folder>: reads Codex's PreToolUse event on stdin; prints a deny answer, or nothing to let the step run.
//   prompt <folder>:  reads her message (UserPromptSubmit) and keeps a scrambled fingerprint of each client folder or
//                     file in Clients that the message names, in <folder>/named.txt. It prints nothing.
// It reads command text, file and folder names only: never what is inside her files, and it sends nothing anywhere.
// guard.ps1 is the Windows twin; both are tested against the same cases (test/client-guard-cases.json).
ObjC.import("Foundation");

var CHECK_WORD = "MY-AI-KIT-GUARD-CHECK";
var SAY = {
  check: "Your guard is on. This was only a check, and nothing changed.",
  del: "Stopped by your guard: this would delete a file. Nothing was deleted. To remove something, Codex moves it to To sort/To delete, and you empty that folder yourself.",
  send: "Stopped by your guard: this would send something out of your computer (an email, an upload, a share or a publish). Nothing was sent. Codex drafts it and shows you; you send it yourself.",
  app: "Stopped by your guard: this would send, share, pay for or delete something through a connected app. Nothing happened. Codex drafts it and shows you; you do it yourself.",
  unnamed: "Stopped by your guard: this would open a client's file you didn't name. Nothing was opened. Name the client or the file in your message, and Codex can open it.",
  all: "Stopped by your guard: this would look through all your clients' files at once. Nothing was opened. Name the client or the file in your message.",
  out: "Stopped by your guard: this would copy a client's file out of your Clients folder. Nothing was copied. A client's files stay in Clients.",
  hidden: "Stopped by your guard: this step is written in a way your guard can't read, so it can't check it. Nothing ran. Ask Codex to do it in plain steps.",
};

// ---- small helpers ----
function lower(s) { return String(s == null ? "" : s).toLowerCase(); }
function base(p) { var s = String(p).replace(/[\\\/]+$/, ""); var i = Math.max(s.lastIndexOf("/"), s.lastIndexOf("\\")); return i < 0 ? s : s.slice(i + 1); }
function noExt(name) { var i = name.lastIndexOf("."); return i > 0 ? name.slice(0, i) : name; }
// Names compared the way she types them: lower case, any run of punctuation or spaces as one space.
function norm(s) { return lower(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim(); }
// A scrambled fingerprint (two FNV-1a passes over the UTF-16 code units). Not reversible to the name by reading it.
function fp(s) {
  function fnv(seed) { var h = seed >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return ("0000000" + h.toString(16)).slice(-8); }
  return fnv(2166136261) + fnv(84696351);
}

// ---- splitting a command into simple commands ----
// Splits shell text at ; | & newlines and brackets outside quotes. Each part is a list of words with quotes removed.
// Records where output is sent with > (except to /dev/null or another output stream).
function split(text) {
  var parts = [], words = [], word = null, quote = null, redirect = false, targets = [];
  function endWord() { if (word !== null) { if (redirect) { if (!/^(\/dev\/null|&\d?)$/.test(word)) targets.push(word); redirect = false; } else words.push(word); } word = null; }
  function endPart() { endWord(); if (words.length) parts.push(words); words = []; }
  var s = String(text);
  for (var i = 0; i < s.length; i++) {
    var c = s[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (c === "\\" && quote === '"' && i + 1 < s.length) word += s[++i];
      else word += c;
      continue;
    }
    if (c === "'" || c === '"') { quote = c; word = word === null ? "" : word; continue; }
    if (c === "\\" && i + 1 < s.length) { if (s[i + 1] !== "\n") word = (word === null ? "" : word) + s[i + 1]; i++; continue; }
    if (c === ">") { endWord(); if (s[i + 1] === ">") i++; if (s[i + 1] === "&") { i++; while (/\d/.test(s[i + 1] || "")) i++; continue; } redirect = true; continue; }
    if (c === "<") { endWord(); continue; }
    if (/[;|&\n(){}`]/.test(c)) { endPart(); continue; }
    if (/\s/.test(c)) { endWord(); continue; }
    if (c === "$" && s[i + 1] === "(") { endPart(); i++; continue; }
    word = (word === null ? "" : word) + c;
  }
  endPart();
  return { parts: parts, targets: targets };
}

// The command a part runs, after wrappers such as sudo, env, nohup and xargs.
function commandOf(words) {
  var i = 0;
  while (i < words.length) {
    var w = lower(base(words[i]));
    if (/^\w+=/.test(words[i])) { i++; continue; }
    if (["sudo", "env", "nohup", "time", "command", "exec", "nice", "xargs", "caffeinate", "!"].indexOf(w) !== -1) { i++; while (i < words.length && /^-/.test(words[i])) i++; continue; }
    return { name: w, args: words.slice(i + 1) };
  }
  return { name: "", args: [] };
}

var DELETERS = ["rm", "rmdir", "unlink", "srm", "shred", "trash"];
var MAILERS = ["mail", "mailx", "sendmail", "mutt", "msmtp"];
var UPLOADERS = ["scp", "sftp", "ftp", "rsync", "rclone", "gsutil", "azcopy", "s3cmd"];
var SHELLS = ["sh", "bash", "zsh", "dash", "ksh", "fish"];
var READERS = ["cat", "less", "more", "head", "tail", "grep", "egrep", "fgrep", "rg", "ag", "find", "tree", "du", "mdfind", "cp", "ditto", "mv", "tar", "zip", "rsync", "open", "strings", "xxd"];
var COPIERS = ["cp", "ditto", "mv", "tar", "zip", "rsync"];
var WRITERS = ["tee"];

// What a simple command does that the guard stops: a reason key, or null.
function judge(cmd, depth) {
  var n = cmd.name, a = cmd.args, al = a.map(lower);
  if (SHELLS.indexOf(n) !== -1) {
    var ci = al.indexOf("-c");
    if (ci === -1) ci = al.findIndex(function (x) { return /^-[a-z]*c$/.test(x); });
    if (ci !== -1 && a[ci + 1] !== undefined) return depth < 4 ? checkText(a[ci + 1], depth + 1) : "hidden";
    // A shell reading its commands from a pipe can't be checked; one running a script file is the script's call.
    return a.length ? null : "hidden";
  }
  if (n === "eval") return "hidden";
  if (n === "base64" && al.indexOf("-d") !== -1) return "hidden";
  if (DELETERS.indexOf(n) !== -1) return "del";
  if (n === "find" && al.some(function (x) { return x === "-delete"; })) return "del";
  if (n === "find" && al.some(function (x, k) { return (x === "-exec" || x === "-execdir" || x === "-ok") && DELETERS.indexOf(lower(base(a[k + 1] || ""))) !== -1; })) return "del";
  if (n === "git" && ["rm", "clean"].indexOf(al[0]) !== -1) return "del";
  if (n === "osascript" && al.some(function (x) { return /\b(delete|send|share)\b/.test(x); })) return /\bdelete\b/.test(al.join(" ")) ? "del" : "send";
  if (MAILERS.indexOf(n) !== -1) return "send";
  if (UPLOADERS.indexOf(n) !== -1) return "send";
  if (n === "curl") {
    for (var k = 0; k < al.length; k++) {
      var x = al[k];
      if (/^--(data|form|upload-file|json|post)/.test(x)) return "send";
      if (x === "-x" && a[k] === "-X" || x === "--request") { if (!/^(get|head|options)$/.test(lower(a[k + 1]))) return "send"; }
      if (/^-[a-zA-Z]+$/.test(a[k]) && /[dFT]/.test(a[k].slice(1))) return "send";
    }
  }
  if (n === "wget" && al.some(function (x) { return /^--(post-data|post-file|body-data|body-file|method)/.test(x); })) return "send";
  if (n === "git" && al[0] === "push") return "send";
  if (n === "gh" && al.some(function (x) { return ["create", "upload", "edit", "comment", "merge", "release", "gist", "publish", "delete", "send"].indexOf(x) !== -1; })) return "send";
  if (["npm", "pnpm", "yarn", "twine", "docker", "vercel", "netlify", "firebase"].indexOf(n) !== -1 && al.some(function (x) { return ["publish", "push", "upload", "deploy"].indexOf(x) !== -1; })) return "send";
  return null;
}

// ---- clients' files ----
// Every reference to a place inside a Clients folder in one word: { client, file } (file may be ""), or { all: true }.
function clientRefs(word) {
  var w = String(word).replace(/\\/g, "/");
  var m = /(?:^|\/)clients(?:\/+([^\/]+)(?:\/+(.*?))?)?\/*$/i.exec(w);
  if (!m) return null;
  if (!m[1]) return { all: true };
  var rest = m[2] ? m[2].replace(/\/+$/, "") : "";
  return { client: m[1], file: rest ? base(rest) : "" };
}

var NAMED = null;
function isNamed(ref) {
  function hit(s) { var k = norm(s); return k.length > 1 && NAMED[fp(k)] === true; }
  if (/[*?\[]/.test(ref.client)) return false;
  return hit(ref.client) || (ref.file && !/[*?\[]/.test(ref.file) && (hit(ref.file) || hit(noExt(ref.file))));
}
function recursive(cmd) {
  var n = cmd.name, a = cmd.args;
  if (n === "ls") return a.some(function (x) { return /^-[a-zA-Z]*R/.test(x); });
  return READERS.indexOf(n) !== -1;
}

// Checks shell text; returns a reason key, or null to allow it.
var CWD_REF = null;
function checkText(text, depth) {
  if (String(text).indexOf(CHECK_WORD) !== -1) return "check";
  var sp = split(text), found = null, anyClient = CWD_REF !== null, outside = [];
  var cmds = sp.parts.map(commandOf);
  for (var i = 0; i < cmds.length; i++) {
    var why = judge(cmds[i], depth || 0);
    if (why) return why;
  }
  for (var j = 0; j < sp.parts.length; j++) {
    var cmd = cmds[j];
    var refs = sp.parts[j].map(clientRefs);
    for (var r = 0; r < refs.length; r++) {
      var ref = refs[r];
      if (!ref) continue;
      if (ref.all) { if (recursive(cmd)) found = found || "all"; continue; }
      anyClient = true;
      if (!isNamed(ref)) return "unnamed";
    }
    if (COPIERS.indexOf(cmd.name) !== -1) {
      var pos = cmd.args.filter(function (x) { return !/^-/.test(x); });
      var dest = pos[pos.length - 1];
      if (pos.length > 1 && !clientRefs(dest)) outside.push(dest);
    }
    if (WRITERS.indexOf(cmd.name) !== -1) cmd.args.filter(function (x) { return !/^-/.test(x); }).forEach(function (x) { if (!clientRefs(x)) outside.push(x); });
  }
  if (CWD_REF && !isNamed(CWD_REF)) return "unnamed";
  if (found) return found;
  sp.targets.forEach(function (t) { if (!clientRefs(t)) outside.push(t); });
  if (anyClient && outside.length) return "out";
  return null;
}

// apply_patch: deletes, and the files it adds, changes or moves.
function checkPatch(text) {
  var lines = String(text).split(/\r?\n/), fromClient = false;
  for (var i = 0; i < lines.length; i++) {
    var m = /^\*\*\* (Add|Update|Delete) File: (.+)$/.exec(lines[i]);
    var mv = /^\*\*\* Move to: (.+)$/.exec(lines[i]);
    if (m && m[1] === "Delete") return "del";
    var path = m ? m[2] : mv ? mv[1] : null;
    if (path === null) continue;
    var ref = clientRefs(path.trim());
    if (ref && !ref.all && !isNamed(ref)) return "unnamed";
    if (m) fromClient = Boolean(ref);
    if (mv && fromClient && !ref) return "out";
  }
  return null;
}

// Connected apps and MCP tools: a tool whose name sends, shares, uploads, publishes, pays or deletes.
var APP_WORDS = ["send", "share", "upload", "publish", "post", "pay", "payment", "purchase", "buy", "transfer", "delete", "remove", "trash", "forward", "reply", "invite", "submit"];
function checkTool(name) {
  var tool = String(name).split("__").pop();
  var words = tool.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z]+/);
  return words.some(function (w) { return APP_WORDS.indexOf(w) !== -1; }) ? "app" : null;
}

// ---- files: names only ----
var fm = $.NSFileManager.defaultManager;
function readText(path) { var s = $.NSString.stringWithContentsOfFileEncodingError(path, $.NSUTF8StringEncoding, null); return s.isNil() ? null : s.js; }
function writeText(path, text) { $(text).writeToFileAtomicallyEncodingError(path, true, $.NSUTF8StringEncoding, null); }
function isDir(path) { var d = Ref(); return fm.fileExistsAtPathIsDirectory(path, d) && d[0]; }
function list(path) { var a = fm.contentsOfDirectoryAtPathError(path, null); return a.isNil() ? [] : ObjC.deepUnwrap(a); }
function stdin() { var d = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile; return $.NSString.alloc.initWithDataEncoding(d, $.NSUTF8StringEncoding).js || ""; }
function say(text) { $.NSFileHandle.fileHandleWithStandardOutput.writeData($(text + "\n").dataUsingEncoding($.NSUTF8StringEncoding)); }

// Where Clients folders may be: in the open folder, in the workspace inside it, and in the remembered workspace.
function clientFolders(cwd, kitDir) {
  var places = [cwd + "/Clients", cwd + "/My AI Workspace/Clients"];
  var saved = readText(kitDir + "/../My workspace location.txt");
  if (saved) places.push(saved.split(/\r?\n/)[0].replace(/^\uFEFF/, "").trim() + "/Clients");
  return places.filter(function (p, i) { return places.indexOf(p) === i && isDir(p); });
}

function promptMode(event, kitDir) {
  var said = " " + norm(event.prompt) + " ", keep = [], seen = 0;
  function walk(dir, depth) {
    var names = list(dir);
    for (var i = 0; i < names.length && seen < 3000; i++) {
      var name = names[i];
      if (name[0] === ".") continue;
      seen++;
      [norm(name), norm(noExt(name))].forEach(function (k) { if (k.length > 1 && said.indexOf(" " + k + " ") !== -1 && keep.indexOf(fp(k)) === -1) keep.push(fp(k)); });
      if (depth < 4 && isDir(dir + "/" + name)) walk(dir + "/" + name, depth + 1);
    }
  }
  clientFolders(String(event.cwd || ""), kitDir).forEach(function (c) { walk(c, 1); });
  writeText(kitDir + "/named.txt", "session " + fp(String(event.session_id || "")) + "\n" + keep.join("\n") + (keep.length ? "\n" : ""));
}

function loadNamed(event, kitDir) {
  NAMED = {};
  var text = readText(kitDir + "/named.txt");
  if (!text) return;
  var lines = text.split(/\r?\n/);
  if (lines[0] !== "session " + fp(String(event.session_id || ""))) return;
  lines.slice(1).forEach(function (l) { if (l) NAMED[l] = true; });
}

// Checks one PreToolUse event; returns a reason key, or null.
function checkEvent(event, kitDir) {
  loadNamed(event, kitDir);
  var name = String(event.tool_name || ""), input = event.tool_input;
  var text = input && typeof input === "object" ? (typeof input.command === "string" ? input.command : Array.isArray(input.command) ? input.command.join(" ") : typeof input.input === "string" ? input.input : null) : typeof input === "string" ? input : null;
  if (/^mcp__/.test(name)) return checkTool(name);
  if (name === "apply_patch") return checkPatch(text === null ? JSON.stringify(input) : text);
  if (text === null) return null;
  CWD_REF = null;
  var c = clientRefs(String(event.cwd || ""));
  if (c && !c.all) CWD_REF = c;
  return checkText(text, 0);
}

function run(argv) {
  var mode = argv[0], kitDir = argv[1] || ".";
  try {
    var event = JSON.parse(stdin());
    if (mode === "prompt") { promptMode(event, kitDir); return; }
    var why = checkEvent(event, kitDir);
    if (why) say(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: SAY[why] } }));
  } catch (e) {
    // An event it can't read lets the step run; Codex's own approvals still apply.
  }
}
