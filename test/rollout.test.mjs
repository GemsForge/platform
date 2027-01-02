import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { apply } from "../scripts/install.mjs";
import { branchName, failureDetail, githubHost, planOwners, prBody, readTargets, rolloutAll, rolloutRepo, title, tokenFor } from "../scripts/rollout.mjs";

/** A fake GitHub: each checkout is a fresh folder, optionally pre-installed so it is current. */
function fakeHost({ open = [], current = false, fail, ignored = false, milestone = 8 } = {}) {
  const failPush = fail === "push";
  const failLabel = fail === "label";
  const calls = [];
  return {
    calls,
    baseBranch: () => "staging",
    openRolloutPrs: () => open,
    checkout: () => {
      if (fail === "checkout") throw new Error("clone refused\nmore detail");
      const dir = mkdtempSync(join(tmpdir(), "gf-rollout-test-"));
      writeFileSync(join(dir, "CLAUDE.md"), "See AGENTS.md.\n");
      if (current) apply(dir);
      return dir;
    },
    createIssue: (repo, t, body) => (calls.push(["issue", t, body]), 41),
    setIssueTitle: (repo, n, t) => calls.push(["title", n, t]),
    addLabels: (repo, n, labels) => (failLabel ? (() => { throw new Error("label not found"); })() : calls.push(["label", n, labels])),
    milestoneNumber: (repo, name) => {
      if (fail === "milestones") throw new Error("milestones unreadable");
      return name === "Platform & tooling" ? milestone : null;
    },
    setMilestone: (repo, n, m) => {
      if (fail === "milestone") throw new Error("milestone refused");
      calls.push(["milestone", n, m]);
    },
    hasChanges: () => !ignored,
    closeIssue: (repo, n, comment) => calls.push(["close", n, comment]),
    commitAndPush: (dir, branch, message) => (failPush ? (() => { const e = new Error("Command failed: git commit"); e.stderr = "error: gpg failed to sign the data\nsecond line"; throw e; })() : calls.push(["push", branch, message, readFileSync(join(dir, "CLAUDE.md"), "utf8")])),
    createPr: (repo, pr) => (calls.push(["pr", pr]), "https://github.com/GemsForge/x/pull/42"),
    cleanup: () => calls.push(["cleanup"]),
  };
}

test("every target is an owner/repo name, listed once", () => {
  const targets = readTargets();
  assert.ok(targets.includes("GemsForge/aura-logbook-api"));
  assert.ok(!targets.includes("GemsForge/platform"));
  assert.ok(targets.includes("GemsForge-LLC/apps-script"));
  assert.ok(targets.includes("GemsForge-LLC/tax-client-platform"));
});

test("a repository behind the rules gets a story and a PR into staging", () => {
  const host = fakeHost();
  const result = rolloutRepo("GemsForge/x", { version: "v1.2.3", host });
  assert.equal(result.status, "opened");
  const push = host.calls.find((c) => c[0] === "push");
  assert.equal(push[1], "chore/41-install-agent-rules-v1-2-3");
  assert.equal(push[2], "chore(agents): #41 install shared agent rules v1.2.3");
  assert.equal(push[3], "@AGENTS.md\n");
  const { pr } = { pr: host.calls.find((c) => c[0] === "pr")[1] };
  assert.equal(pr.base, "staging");
  assert.match(pr.body, /^Closes #41\n/);
  assert.match(host.calls.find((c) => c[0] === "issue")[2], /## Plan/);
  assert.ok(host.calls.some((c) => c[0] === "cleanup"));
});

test("a current repository and an already-open PR are skipped, so reruns open nothing", () => {
  const current = fakeHost({ current: true });
  assert.equal(rolloutRepo("GemsForge/x", { version: "v1.2.3", host: current }).status, "current");
  assert.ok(!current.calls.some((c) => c[0] === "issue"));
  const open = fakeHost({ open: [{ number: 7, title: title(7, "v1.2.3"), url: "u" }] });
  assert.equal(rolloutRepo("GemsForge/x", { version: "v1.2.3", host: open }).status, "already open");
  assert.equal(open.calls.length, 0);
});

test("an older rollout PR is named as superseded, and a dry run writes nothing", () => {
  const host = fakeHost({ open: [{ number: 7, title: title(7, "v1.0.0"), url: "u" }] });
  rolloutRepo("GemsForge/x", { version: "v1.2.3", host });
  assert.match(host.calls.find((c) => c[0] === "pr")[1].body, /Supersedes #7/);
  const dry = fakeHost();
  assert.equal(rolloutRepo("GemsForge/x", { version: "v1.2.3", host: dry, dryRun: true }).status, "would open");
  assert.ok(!dry.calls.some((c) => ["issue", "push", "pr"].includes(c[0])));
});

test("a failure is reported in one row and doesn't throw", () => {
  const result = rolloutRepo("GemsForge/x", { version: "v1.2.3", host: fakeHost({ fail: "checkout" }) });
  assert.deepEqual(result, { repo: "GemsForge/x", status: "failed", detail: "clone refused more detail" });
});

test("branch and title follow the shared naming rules", () => {
  assert.match(branchName(12, "v0.10.0"), /^chore\/12-[a-z0-9-]+$/);
  assert.match(title(12, "v0.10.0"), /^chore\(agents\): #12 [a-z]/);
});

test("a failure shows the tool's own error and closes the story it created", () => {
  const host = fakeHost({ fail: "push" });
  const result = rolloutRepo("GemsForge/x", { version: "v1.2.3", host });
  assert.equal(result.status, "failed");
  assert.equal(result.detail, "error: gpg failed to sign the data second line");
  const close = host.calls.find((c) => c[0] === "close");
  assert.equal(close[1], 41);
  assert.match(close[2], /could not open its PR/);
  assert.equal(failureDetail(new Error("plain")), "plain");
});

test("a repository whose only differences are git-ignored is current and gets no story", () => {
  const host = fakeHost({ ignored: true });
  const result = rolloutRepo("GemsForge/x", { version: "v1.2.3", host });
  assert.equal(result.status, "current");
  assert.match(result.detail, /git-ignored/);
  assert.ok(!host.calls.some((c) => c[0] === "issue"));
  const stdoutOnly = Object.assign(new Error("Command failed: git commit"), { stderr: "", stdout: "nothing to commit, working tree clean\n" });
  assert.equal(failureDetail(stdoutOnly), "nothing to commit, working tree clean");
});

test("a rollout PR body ends with the Rules used line the shared block asks for", () => {
  const body = prBody(7, "v1.2.3", ["AGENTS.md"], []);
  assert.match(body, /\nRules used: block v1\.2\.3 · role none · skills none · agent rollout workflow\n$/);
});

test("with a project key at v1, the rollout story, branch, commit and PR carry it (decision 0014)", () => {
  assert.equal(branchName(12, "v0.10.0", "AURA"), "chore/AURA-12-install-agent-rules-v0-10-0");
  assert.equal(title(12, "v0.10.0", "AURA"), "chore(agents): AURA-12 install shared agent rules v0.10.0");
  const host = { ...fakeHost(), projectKeys: () => ({ "GemsForge/x": "XTST" }) };
  const result = rolloutRepo("GemsForge/x", { version: "v1.2.3", host });
  assert.equal(result.status, "opened");
  const push = host.calls.find((c) => c[0] === "push");
  assert.equal(push[1], "chore/XTST-41-install-agent-rules-v1-2-3");
  assert.equal(push[2], "chore(agents): XTST-41 install shared agent rules v1.2.3");
  assert.equal(host.calls.find((c) => c[0] === "title")[2], "chore(agents): XTST-41 install shared agent rules v1.2.3");
  assert.match(host.calls.find((c) => c[0] === "pr")[1].body, /^Closes #41\n/);
});

test("the install story and PR both get the labels and the repository's own milestone (#116, #117)", () => {
  const host = fakeHost();
  const result = rolloutRepo("GemsForge/x", { version: "v1.2.3", host });
  assert.equal(result.detail, "https://github.com/GemsForge/x/pull/42");
  assert.deepEqual(host.calls.filter((c) => c[0] === "label"), [["label", 41, ["chore"]], ["label", 41, ["infrastructure"]], ["label", 42, ["chore"]], ["label", 42, ["infrastructure"]]]);
  assert.deepEqual(host.calls.filter((c) => c[0] === "milestone"), [["milestone", 41, 8], ["milestone", 42, 8]]);
  const dry = fakeHost();
  rolloutRepo("GemsForge/x", { version: "v1.2.3", host: dry, dryRun: true });
  assert.ok(!dry.calls.some((c) => ["label", "milestone"].includes(c[0])));
});

test("a repository without the milestone still gets its PR, and its summary row says so (#117)", () => {
  const host = fakeHost({ milestone: null });
  const result = rolloutRepo("GemsForge/x", { version: "v1.2.3", host });
  assert.equal(result.status, "opened");
  assert.match(result.detail, /pull\/42; no open "Platform & tooling" milestone/);
  assert.ok(!host.calls.some((c) => c[0] === "milestone"));
});

test("a label or milestone failure never stops the rollout or the other metadata (#116, #117)", () => {
  const label = fakeHost({ fail: "label" });
  assert.equal(rolloutRepo("GemsForge/x", { version: "v1.2.3", host: label }).status, "opened");
  assert.equal(label.calls.filter((c) => c[0] === "milestone").length, 2);
  const set = fakeHost({ fail: "milestone" });
  assert.equal(rolloutRepo("GemsForge/x", { version: "v1.2.3", host: set }).status, "opened");
  assert.equal(set.calls.filter((c) => c[0] === "label").length, 4);
  const read = rolloutRepo("GemsForge/x", { version: "v1.2.3", host: fakeHost({ fail: "milestones" }) });
  assert.equal(read.status, "opened");
  assert.match(read.detail, /could not read milestones \(milestones unreadable\)/);
});

test("the real host implements every call the rollout makes", () => {
  const real = githubHost("token");
  for (const name of Object.keys(fakeHost()).filter((k) => k !== "calls")) assert.equal(typeof real[name], "function", name);
});

test("each owner gets its own token, and GemsForge-LLC never borrows the GemsForge one (#266)", () => {
  const env = { RULES_ROLLOUT_TOKEN: "gf-token", RULES_ROLLOUT_TOKEN_GEMSFORGE_LLC: "llc-token" };
  assert.deepEqual(tokenFor("GemsForge", env), { token: "gf-token", name: "RULES_ROLLOUT_TOKEN" });
  assert.deepEqual(tokenFor("GemsForge-LLC", env), { token: "llc-token", name: "RULES_ROLLOUT_TOKEN_GEMSFORGE_LLC" });
  assert.deepEqual(tokenFor("GemsForge-LLC", { RULES_ROLLOUT_TOKEN: "gf-token" }), { token: "", name: "RULES_ROLLOUT_TOKEN_GEMSFORGE_LLC" });
  assert.deepEqual(tokenFor("GemsForge-LLC", { GH_TOKEN: "local" }), { token: "", name: "RULES_ROLLOUT_TOKEN_GEMSFORGE_LLC" });
  assert.deepEqual(tokenFor("GemsForge", { GH_TOKEN: "local" }), { token: "local", name: "GH_TOKEN" });
  assert.deepEqual(tokenFor("GemsForge", {}), { token: "", name: "RULES_ROLLOUT_TOKEN" });
  assert.deepEqual(tokenFor("GemsForge", { RULES_ROLLOUT_TOKEN: "", RULES_ROLLOUT_TOKEN_GEMSFORGE: "own" }).token, "own");
  const plan = planOwners(["GemsForge/a", "GemsForge-LLC/b", "GemsForge/c"], env);
  assert.deepEqual(plan.map((o) => [o.owner, o.repos, o.token]), [["GemsForge", ["GemsForge/a", "GemsForge/c"], "gf-token"], ["GemsForge-LLC", ["GemsForge-LLC/b"], "llc-token"]]);
});

test("rolloutAll uses each owner's token for its repositories, in target order (#266)", () => {
  const used = [];
  const hostFor = (token) => {
    const host = fakeHost();
    return { ...host, createPr: (repo, pr) => (used.push([repo, token]), "https://github.com/GemsForge/x/pull/42") };
  };
  const env = { RULES_ROLLOUT_TOKEN: "gf-token", RULES_ROLLOUT_TOKEN_GEMSFORGE_LLC: "llc-token" };
  const results = rolloutAll(["GemsForge/a", "GemsForge-LLC/b", "GemsForge/c"], { version: "v1.2.3", env, hostFor, warn: () => {} });
  assert.deepEqual(results.map((r) => [r.repo, r.status]), [["GemsForge/a", "opened"], ["GemsForge-LLC/b", "opened"], ["GemsForge/c", "opened"]]);
  assert.deepEqual(used, [["GemsForge/a", "gf-token"], ["GemsForge/c", "gf-token"], ["GemsForge-LLC/b", "llc-token"]]);
});

test("an owner with no token is skipped and reported while the others still roll out (#266)", () => {
  const warnings = [];
  const tokens = [];
  const hostFor = (token) => (tokens.push(token), fakeHost());
  const results = rolloutAll(["GemsForge/a", "GemsForge-LLC/apps-script", "GemsForge-LLC/tax-client-platform"], {
    version: "v1.2.3",
    env: { RULES_ROLLOUT_TOKEN: "gf-token" },
    hostFor,
    warn: (line) => warnings.push(line),
  });
  assert.deepEqual(results.map((r) => r.status), ["opened", "skipped", "skipped"]);
  assert.match(results[1].detail, /no RULES_ROLLOUT_TOKEN_GEMSFORGE_LLC secret/);
  assert.deepEqual(tokens, ["gf-token"]);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /^::warning::No RULES_ROLLOUT_TOKEN_GEMSFORGE_LLC secret.*GemsForge-LLC\/apps-script, GemsForge-LLC\/tax-client-platform/);
  assert.ok(!results.some((r) => r.status === "failed"));
});
