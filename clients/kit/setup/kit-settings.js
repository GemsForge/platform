// Codex settings for the Mac setup (PLAT-246): the guard's hooks and the workspace boundary. Setup-MyAI.sh runs it
// with the JavaScript for Automation that every Mac has, and copies the result into place itself (keeping a backup):
//   osascript -l JavaScript kit-settings.js hooks <hooks.json> <out> <guard command> <message command>
//   osascript -l JavaScript kit-settings.js profile <config.toml> <out> <workspace folder>
// It prints "ok" when <out> holds the new text, or "left alone: <reason>" when her file must not be changed.
// It reads only these two Codex settings files. Setup-MyAI.ps1 does the same on Windows.
ObjC.import("Foundation");

var KIT = "My AI Kit guard";
var PROFILE = "my-ai-kit";
var START = "# >>> My AI Kit boundary (from your GemsForge kit; the setup rewrites this part)";
var END = "# <<< My AI Kit boundary";

function readText(path) { var s = $.NSString.stringWithContentsOfFileEncodingError(path, $.NSUTF8StringEncoding, null); return s.isNil() ? null : s.js; }
function writeText(path, text) { $(text).writeToFileAtomicallyEncodingError(path, true, $.NSUTF8StringEncoding, null); }

// The kit's two hooks: the guard before each step, and the note of which clients her message names.
function kitHooks(pre, prompt) {
  return {
    PreToolUse: [{ matcher: "Bash|apply_patch|mcp__.*", hooks: [{ type: "command", command: pre, timeout: 10, statusMessage: KIT }] }],
    UserPromptSubmit: [{ hooks: [{ type: "command", command: prompt, timeout: 10, statusMessage: KIT + ": noting the clients you named" }] }],
  };
}

// Her hooks.json with the kit's hooks in place: earlier kit hooks replaced, every other hook kept.
function mergeHooks(text, pre, prompt) {
  var config = {};
  if (text !== null && text.trim()) {
    config = JSON.parse(text);
    if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error("not a settings object");
  }
  var hooks = config.hooks && typeof config.hooks === "object" && !Array.isArray(config.hooks) ? config.hooks : {};
  var out = {};
  Object.keys(hooks).forEach(function (event) {
    var groups = Array.isArray(hooks[event]) ? hooks[event] : [];
    var kept = [];
    groups.forEach(function (g) {
      var all = g && Array.isArray(g.hooks) ? g.hooks : [];
      var others = all.filter(function (h) { return !(h && typeof h.statusMessage === "string" && h.statusMessage.indexOf(KIT) === 0); });
      if (others.length === all.length) kept.push(g);
      else if (others.length) { var copy = JSON.parse(JSON.stringify(g)); copy.hooks = others; kept.push(copy); }
    });
    if (kept.length || !Array.isArray(hooks[event])) out[event] = Array.isArray(hooks[event]) ? kept : hooks[event];
  });
  var mine = kitHooks(pre, prompt);
  Object.keys(mine).forEach(function (event) { out[event] = (out[event] || []).concat(mine[event]); });
  config.hooks = out;
  return JSON.stringify(config, null, 2) + "\n";
}

// A TOML string for a path.
function tomlString(s) { return '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"'; }

// Her config.toml with the boundary: the kit's profile block (replaced or added) and default_permissions naming it.
// Returns { text } or { leave: reason }.
function mergeProfile(text, workspace) {
  var block = [
    START,
    "[permissions." + PROFILE + "]",
    'extends = ":read-only"',
    "",
    "[permissions." + PROFILE + ".filesystem]",
    '":root" = "deny"',
    '":minimal" = "read"',
    '":tmpdir" = "write"',
    '"~/.codex" = "read"',
    '"~/.agents" = "read"',
    '"~/.codex/auth.json" = "deny"',
    tomlString(workspace) + ' = "write"',
    END,
  ].join("\n");
  var body = (text || "").replace(/\r\n/g, "\n");
  var s = body.indexOf(START), e = body.indexOf(END);
  if (s !== -1 && e > s) body = body.slice(0, s).replace(/\n+$/, "\n") + body.slice(e + END.length).replace(/^\n+/, "");
  var lines = body.split("\n");
  var top = lines.findIndex(function (l) { return /^\s*\[/.test(l); });
  if (top === -1) top = lines.length;
  var head = lines.slice(0, top);
  function keyAt(key) { return head.findIndex(function (l) { return new RegExp("^\\s*" + key + "\\s*=").test(l); }); }
  if (keyAt("sandbox_mode") !== -1) return { leave: "your Codex settings choose a sandbox_mode" };
  var perms = keyAt("default_permissions");
  if (perms !== -1 && !new RegExp('=\\s*["\']' + PROFILE + '["\']').test(head[perms])) return { leave: "your Codex settings choose another default_permissions" };
  if (lines.some(function (l) { return new RegExp("^\\s*\\[\\s*permissions\\." + PROFILE + "\\b").test(l); })) return { leave: "your Codex settings have their own " + PROFILE + " profile" };
  if (perms === -1) lines.unshift('default_permissions = "' + PROFILE + '"');
  var out = lines.join("\n").replace(/\n+$/, "");
  return { text: (out ? out + "\n\n" : "") + block + "\n" };
}

function run(argv) {
  var mode = argv[0], from = argv[1], to = argv[2];
  try {
    if (mode === "hooks") { writeText(to, mergeHooks(readText(from), argv[3], argv[4])); return "ok"; }
    if (mode === "profile") {
      var r = mergeProfile(readText(from), argv[3]);
      if (r.leave) return "left alone: " + r.leave;
      writeText(to, r.text);
      return "ok";
    }
    return "left alone: unknown mode";
  } catch (e) {
    return "left alone: it isn't a settings file I can read";
  }
}
