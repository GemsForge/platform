// GemsForge client kit: the guard hook for Codex on a Mac.
//
// Codex runs it before every action ("pre") and when a message is sent ("prompt"):
//   /usr/bin/osascript -l JavaScript client-guard.js pre|prompt
// It uses only what every Mac has (JavaScript for Automation). Its twin for
// Windows is client-guard.ps1; both follow client-guard-rules.json.
//
// pre:    reads the action Codex is about to take. If a rule forbids it, it
//         answers "deny" with a plain reason, and the action doesn't run.
// prompt: notes which client folders and files in Clients the message names,
//         so "pre" lets Codex open those and no others. It keeps names only,
//         one small file per chat in ~/.codex/hooks/state.
//
// It never opens, keeps, logs or sends a file's contents, a command or a
// message. Any error lets the action go ahead (fail open) and prints nothing:
// the written rules still apply.

/* The checks. Plain JavaScript, so tests run them in Node too. */
var Guard = (function () {
  function norm(s) { return String(s == null ? "" : s).replace(/[\\/]+/g, "/"); }
  function low(s) { return norm(s).toLowerCase(); }
  function rx(p) { return new RegExp(p, "i"); }
  function esc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function deny(reason) { return { reason: reason }; }

  // The command text of a shell or patch action, or "" for any other tool.
  function commandOf(input) {
    if (!input || typeof input !== "object") return "";
    var c = input.command != null ? input.command : input.cmd != null ? input.cmd : input.patch != null ? input.patch : input.input;
    if (Array.isArray(c)) return c.join(" ");
    return typeof c === "string" ? c : "";
  }
  function isShell(name, input) {
    if (/^(bash|shell|shell_command|exec_command|local_shell|container\.exec|powershell|unified_exec)$/i.test(name)) return true;
    // Another built-in tool that runs a command (not a connector, whose names hold "__").
    return name.indexOf("__") < 0 && !isPatch(name) && commandOf(input) !== "";
  }
  function isPatch(name) { return /^(apply_patch|edit|write)$/i.test(name); }
  function actionOf(name) { var i = name.lastIndexOf("__"); return i >= 0 ? name.slice(i + 2) : name; }

  // Splits a command into words, keeping quoted parts together.
  function words(cmd) {
    var out = [], m, re = /"([^"]*)"|'([^']*)'|(>>?)|([^\s"'>;|&]+)/g;
    while ((m = re.exec(cmd))) out.push(m[1] != null ? m[1] : m[2] != null ? m[2] : m[3] || m[4]);
    return out;
  }

  // Where each mention of Clients/<entry> is, with what follows it.
  function clientRefs(cmd, entries, folder) {
    var text = low(cmd), refs = [], base = folder.toLowerCase() + "/";
    var re = new RegExp(esc(base), "g"), m;
    while ((m = re.exec(text))) {
      var rest = text.slice(m.index + base.length);
      if (/^[*?[]/.test(rest)) { refs.push({ wild: true }); continue; }
      var best = null;
      for (var i = 0; i < entries.length; i++) {
        var e = entries[i].toLowerCase();
        if (rest.slice(0, e.length) === e && /^($|[\/"'\s;|&)>])/.test(rest.slice(e.length)) && (!best || e.length > best.length)) best = entries[i];
      }
      if (best) refs.push({ entry: best, after: rest.slice(best.length).replace(/^\//, "").split(/["'\s;|&)>]/)[0] });
    }
    // The folder itself, with nothing after it.
    var self = new RegExp("(^|[\\s\"'/])" + esc(folder.toLowerCase()) + "/?($|[\"'\\s;|&)>])").test(text);
    return { refs: refs, self: self };
  }

  function named(ref, state, rules) {
    var e = ref.entry.toLowerCase();
    if (rules.clients.alwaysAllowed.some(function (a) { return a.toLowerCase() === e; })) return true;
    if ((state.clients || []).some(function (c) { return c.toLowerCase() === e; })) return true;
    var path = (e + "/" + ref.after).replace(/\/$/, "");
    return (state.files || []).some(function (f) { f = f.toLowerCase(); return path === f || (ref.after === "" ? false : path.slice(0, f.length) === f); });
  }

  // ctx: { rules, workspace, clientEntries, topEntries, state }
  function check(event, ctx) {
    var rules = ctx.rules, name = String(event.tool_name || ""), cmd = commandOf(event.tool_input);
    if (!isShell(name, event.tool_input) && !isPatch(name)) {
      var action = actionOf(name);
      for (var t = 0; t < rules.tools.length; t++) if (rx(rules.tools[t].pattern).test(action)) return deny(rules.tools[t].reason);
      cmd = JSON.stringify(event.tool_input || {});
    } else if (isPatch(name) || /^\*\*\* Begin Patch/m.test(cmd)) {
      if (new RegExp(rules.patchDelete.pattern, "im").test(cmd)) return deny(rules.patchDelete.reason);
    } else {
      for (var s = 0; s < rules.shell.length; s++) if (rx(rules.shell[s].pattern).test(cmd)) return deny(rules.shell[s].reason);
    }
    if (!ctx.workspace || !ctx.clientEntries) return null;
    return checkClients(cmd, String(event.cwd || ""), ctx, isShell(name, event.tool_input));
  }

  function checkClients(cmd, cwd, ctx, shell) {
    var rules = ctx.rules, c = rules.clients, state = ctx.state || {};
    var ws = low(ctx.workspace).replace(/\/$/, ""), clientsDir = ws + "/" + c.folder.toLowerCase();
    var here = low(cwd).replace(/\/$/, "");
    var found = clientRefs(cmd, ctx.clientEntries, c.folder);
    // Working inside one client's folder counts as naming a path there.
    var inside = null;
    if (here.slice(0, clientsDir.length + 1) === clientsDir + "/") {
      var first = here.slice(clientsDir.length + 1).split("/")[0];
      ctx.clientEntries.forEach(function (e) { if (e.toLowerCase() === first) inside = e; });
      if (inside) found.refs.push({ entry: inside, after: here.slice(clientsDir.length + 2 + first.length) });
    }
    for (var i = 0; i < found.refs.length; i++) {
      var r = found.refs[i];
      if (r.wild || !named(r, state, rules)) return deny(c.notNamed);
    }
    var copying = shell && rx(c.copyVerbs).test(cmd);
    if (copying && (found.refs.length || found.self)) {
      var entries = found.refs.map(function (r) { return r.entry.toLowerCase(); });
      if (found.self && !entries.length) return deny(c.copyOut);
      var ws_ = words(cmd), owner = entries[0];
      for (var w = 1; w < ws_.length; w++) {
        var word = low(ws_[w]);
        if (word === ">" || word === ">>" || word.charAt(0) === "-" || rx(c.copyVerbs).test(" " + ws_[w] + " ")) continue;
        var pathy = /\//.test(word) || /\.[a-z0-9]{1,5}$/.test(word) || ws_[w - 1] === ">" || ws_[w - 1] === ">>";
        if (!pathy) continue;
        var within = word.indexOf(c.folder.toLowerCase() + "/" + owner) >= 0 || (inside && inside.toLowerCase() === owner && word.charAt(0) !== "/" && !/^[a-z]:/.test(word) && word.indexOf("..") < 0 && word.indexOf("~") !== 0);
        if (!within) return deny(c.copyOut);
      }
    }
    if (shell && rx(c.searchVerbs).test(cmd) && !found.refs.length) {
      var atTop = here === ws || here === clientsDir || (ws.slice(0, here.length + 1) === here + "/" && here !== "");
      var other = words(cmd).some(function (word) {
        var lw = low(word);
        if (lw.indexOf("/") >= 0) return lw.indexOf(c.folder.toLowerCase()) < 0;
        return (ctx.topEntries || []).some(function (e) { return e.toLowerCase() === lw && lw !== c.folder.toLowerCase(); });
      });
      if ((atTop || found.self) && !other) return deny(c.search);
    }
    return null;
  }

  // Which client folders and files a message names. Names only.
  function namedIn(prompt, clientEntries, clientFiles) {
    var text = " " + low(prompt) + " ", out = { clients: [], files: [] };
    function has(n) {
      n = String(n).toLowerCase();
      if (n.length < 2) return false;
      return new RegExp("(^|[^a-z0-9])" + esc(n) + "($|[^a-z0-9])").test(text);
    }
    function stem(n) { return String(n).replace(/\.[A-Za-z0-9]{1,5}$/, ""); }
    clientEntries.forEach(function (e) {
      if (has(e) || (stem(e) !== e && stem(e).length >= 4 && has(stem(e)))) out.clients.push(e);
    });
    clientFiles.forEach(function (f) {
      var b = f.split("/").pop();
      if (has(b) || (stem(b).length >= 4 && has(stem(b)))) out.files.push(f);
    });
    return out;
  }

  function merge(state, add) {
    var s = { clients: (state && state.clients) || [], files: (state && state.files) || [] };
    add.clients.forEach(function (c) { if (s.clients.indexOf(c) < 0) s.clients.push(c); });
    add.files.forEach(function (f) { if (s.files.indexOf(f) < 0) s.files.push(f); });
    return s;
  }

  function answer(result) {
    return JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: result.reason } });
  }

  return { check: check, namedIn: namedIn, merge: merge, answer: answer, commandOf: commandOf, words: words };
})();
if (typeof module !== "undefined") module.exports = Guard;

/* The Mac side: reads Codex's event, the rules, and names only. */
function run(argv) {
  try {
    ObjC.import("Foundation");
    var fm = $.NSFileManager.defaultManager;
    var readText = function (p) {
      var s = $.NSString.stringWithContentsOfFileEncodingError(p, $.NSUTF8StringEncoding, null);
      return s.isNil() ? null : ObjC.unwrap(s);
    };
    var isDir = function (p) { var d = Ref(); return fm.fileExistsAtPathIsDirectory(p, d) && d[0]; };
    var list = function (p) {
      var a = fm.contentsOfDirectoryAtPathError(p, null);
      return a.isNil() ? [] : ObjC.deepUnwrap(a).filter(function (n) { return n.charAt(0) !== "."; });
    };
    var data = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile;
    var event = JSON.parse(ObjC.unwrap($.NSString.alloc.initWithDataEncoding(data, $.NSUTF8StringEncoding)) || "{}");
    // Tests point it at a pretend home folder.
    var testHome = $.NSProcessInfo.processInfo.environment.objectForKey("GEMSFORGE_GUARD_HOME");
    var home = testHome.isNil() ? ObjC.unwrap($.NSHomeDirectory()) : ObjC.unwrap(testHome);
    var hookDir = home + "/.codex/hooks";
    var rules = JSON.parse(readText(hookDir + "/client-guard-rules.json"));
    var mode = argv && argv[0];

    // The workspace: the place the setup remembered, else the folder above the
    // open one that holds the kit's setup guide.
    var ws = (readText(home + "/.codex/My workspace location.txt") || "").split(/\r?\n/)[0].replace(/^\uFEFF/, "").trim();
    if (!ws || !isDir(ws)) {
      ws = "";
      var p = String(event.cwd || "");
      while (p && p !== "/") {
        if (fm.fileExistsAtPath(p + "/How my AI helper is set up.md")) { ws = p; break; }
        p = p.replace(/\/[^\/]*$/, "");
      }
    }
    var clientsDir = ws ? ws + "/" + rules.clients.folder : "";
    var entries = clientsDir && isDir(clientsDir) ? list(clientsDir) : null;
    var stateFile = hookDir + "/state/" + String(event.session_id || "chat").replace(/[^A-Za-z0-9_-]/g, "") + ".json";
    var state = {};
    var saved = readText(stateFile);
    if (saved) try { state = JSON.parse(saved); } catch (e) { state = {}; }

    if (mode === "prompt") {
      if (!entries) return undefined;
      var files = [], seen = 0;
      var walk = function (rel, depth) {
        list(clientsDir + "/" + rel).forEach(function (n) {
          if (seen++ > 2000) return;
          var r = rel + "/" + n;
          if (isDir(clientsDir + "/" + r)) { if (depth < 3) walk(r, depth + 1); } else files.push(r);
        });
      };
      entries.forEach(function (e) { if (isDir(clientsDir + "/" + e)) walk(e, 1); });
      var add = Guard.namedIn(event.prompt || "", entries, files);
      if (!add.clients.length && !add.files.length) return undefined;
      fm.createDirectoryAtPathWithIntermediateDirectoriesAttributesError(hookDir + "/state", true, $(), null);
      $(JSON.stringify(Guard.merge(state, add))).writeToFileAtomicallyEncodingError(stateFile, true, $.NSUTF8StringEncoding, null);
      return undefined;
    }
    var result = Guard.check(event, { rules: rules, workspace: ws, clientEntries: entries, topEntries: ws ? list(ws) : [], state: state });
    return result ? Guard.answer(result) : undefined;
  } catch (e) {
    return undefined;
  }
}
