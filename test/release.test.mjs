import assert from "node:assert/strict";
import { test } from "node:test";
import { RELEASE_BRANCH, checkState, parseReleases, readProjectKeys, readReleaseTargets, releaseBranch, releaseDate, releasePrBody, releaseRepo, releaseTitle, storyOf, tokenFor, withStagingSha } from "../scripts/release.mjs";

const SHA = "a".repeat(40);
const OTHER = "b".repeat(40);
const targets = ["GemsForge/professional-portfolio", "GemsForge-LLC/tax-client-platform"];

test("release targets are owner/repo names, listed once, with platform and the LLC repository", () => {
  const list = readReleaseTargets();
  assert.ok(list.includes("GemsForge/platform"));
  assert.ok(list.includes("GemsForge-LLC/tax-client-platform"));
});

test("parseReleases accepts owner/repo@sha items and spells repositories as the targets do", () => {
  assert.deepEqual(parseReleases(`gemsforge/professional-portfolio@${SHA}, GemsForge-LLC/tax-client-platform@${OTHER}`, targets), [
    { repo: "GemsForge/professional-portfolio", sha: SHA },
    { repo: "GemsForge-LLC/tax-client-platform", sha: OTHER },
  ]);
});

test("parseReleases refuses empty, malformed, unknown and repeated items", () => {
  assert.throws(() => parseReleases("", targets), /No releases/);
  assert.throws(() => parseReleases("GemsForge/professional-portfolio@abc", targets), /40-character/);
  assert.throws(() => parseReleases(`GemsForge/other@${SHA}`, targets), /not in agents\/release-targets.json/);
  assert.throws(() => parseReleases(`GemsForge/professional-portfolio@${SHA} GemsForge/professional-portfolio@${OTHER}`, targets), /twice/);
  assert.throws(() => parseReleases(`GemsForge/professional-portfolio@${SHA};rm -rf /`, targets), /40-character/);
});

test("tokenFor prefers the owner's token and names the missing secret", () => {
  assert.equal(tokenFor("GemsForge-LLC/x", { RELEASE_TOKEN: "t1", RELEASE_TOKEN_GEMSFORGE_LLC: "t2" }).token, "t2");
  assert.equal(tokenFor("GemsForge/x", { RELEASE_TOKEN: "t1" }).name, "RELEASE_TOKEN");
  assert.equal(tokenFor("GemsForge/x", {}).name, "RELEASE_TOKEN");
  assert.match(tokenFor("GemsForge-LLC/x", {}).name, /RELEASE_TOKEN_GEMSFORGE_LLC/);
});

test("release branch and date follow decision 0009 in the owner's time zone", () => {
  assert.equal(releaseDate(new Date("2026-12-15T03:00:00Z")), "2026-12-14");
  assert.equal(releaseBranch(41, "2026-12-14"), "chore/41-release-2026-12-14");
});

test("storyOf reads merge and squash commits and skips release merges", () => {
  assert.deepEqual(storyOf("Merge pull request #12 from GemsForge/feat/11-x\n\nfeat(ui): #11 add x"), { number: 12, title: "feat(ui): #11 add x" });
  assert.deepEqual(storyOf("feat(ui): #11 add x (#12)"), { number: 12, title: "feat(ui): #11 add x" });
  assert.equal(storyOf("Merge pull request #13 from GemsForge/chore/9-release-2026-12-01"), null);
  assert.equal(storyOf("Merge branch 'staging'"), null);
});

test("the PR body pins the staging commit and closes the story", () => {
  const body = releasePrBody({ issue: 41, production: "main", sha: SHA, stories: [{ number: 12, title: "feat: x" }], ahead: 3, runUrl: "https://example.test/run/1" });
  assert.match(body, /^Closes #41/);
  assert.match(body, new RegExp(`^Staging SHA: ${SHA}$`, "m"));
  assert.match(body, /#12 feat: x/);
  assert.equal(withStagingSha(body, OTHER).match(/Staging SHA: (\w+)/)[1], OTHER);
  assert.match(withStagingSha("Closes #1", OTHER), new RegExp(`Staging SHA: ${OTHER}`));
});

test("checkState sums check runs and statuses, and can keep only newer checks", () => {
  assert.equal(checkState([], []).state, "none");
  assert.equal(checkState([{ name: "ci", status: "completed", conclusion: "success" }, { name: "x", status: "completed", conclusion: "skipped" }]).state, "passed");
  assert.deepEqual(checkState([{ name: "ci", status: "completed", conclusion: "failure" }]).failed, ["ci"]);
  assert.equal(checkState([{ name: "ci", status: "in_progress", conclusion: null }]).state, "pending");
  assert.equal(checkState([], [{ context: "deploy", state: "error" }]).state, "failed");
  assert.equal(checkState([{ name: "self", status: "in_progress" }], [], ["self"]).state, "none");
  const superseded = [{ name: "policy", status: "completed", conclusion: "cancelled", started_at: "2026-12-14T11:00:00Z" }, { name: "policy", status: "completed", conclusion: "success", started_at: "2026-12-14T11:01:00Z" }];
  assert.equal(checkState(superseded).state, "passed", "a cancelled run replaced by a newer one doesn't block");
  assert.equal(checkState([superseded[0]]).state, "failed", "a cancelled run with nothing newer blocks");
  const old = { name: "push", status: "completed", conclusion: "success", started_at: "2026-12-14T10:00:00Z" };
  assert.equal(checkState([old], [], [], "2026-12-14T11:00:00Z").state, "none");
});

/** A fake GitHub API for one repository. `checks` returns the check runs for each read in turn. */
function fakeApi({ stagingSha = SHA, ahead = 2, branches = ["staging", "main"], open = [], checks = [], stagingChecks, mergeFails = false, readable = true, refused = false } = {}) {
  const calls = [];
  let read = 0;
  const pass = (at) => [{ name: "policy", status: "completed", conclusion: "success", started_at: at }];
  return {
    calls,
    async get(path) {
      calls.push(["GET", path]);
      if (refused) throw Object.assign(new Error("401"), { status: 401 });
      if (!readable) throw Object.assign(new Error("404"), { status: 404 });
      if (/^repos\/[^/]+\/[^/]+$/.test(path)) return { full_name: path.slice(6) };
      const branch = /branches\/(\w+)$/.exec(path);
      if (branch) { if (!branches.includes(branch[1])) throw Object.assign(new Error("404"), { status: 404 }); return { commit: { sha: branch[1] === "staging" ? stagingSha : "c".repeat(40) } }; }
      if (path.includes("/compare/")) return { ahead_by: ahead, commits: [{ commit: { message: "feat(ui): #11 add x (#12)" } }] };
      if (path.includes("/pulls?")) return open;
      if (path.endsWith("/status")) return { statuses: [] };
      if (path.includes("/check-runs")) {
        read += 1;
        if (read === 1) return { check_runs: stagingChecks ?? pass("2026-12-14T09:00:00Z") };
        return { check_runs: checks[Math.min(read - 2, checks.length - 1)] ?? pass("2026-12-14T12:00:00Z") };
      }
      throw new Error(`unexpected GET ${path}`);
    },
    async post(path, body) {
      calls.push(["POST", path, body]);
      if (path.endsWith("/issues")) return { number: 41 };
      if (path.endsWith("/pulls")) return { number: 42, html_url: "https://example.test/pr/42", created_at: "2026-12-14T11:59:00Z" };
      return {};
    },
    async patch(path, body) { calls.push(["PATCH", path, body]); return { ...open[0], body: body.body }; },
    async put(path, body) { calls.push(["PUT", path, body]); if (mergeFails) throw new Error("HTTP 405: Required review"); return { sha: "d".repeat(40) }; },
  };
}

const options = (api) => ({ api, now: new Date("2026-12-14T12:00:00Z"), wait: async () => {}, pollMs: 0 });

test("a repository ahead of production gets a story, a release branch, a PR and a merge commit", async () => {
  const api = fakeApi();
  const result = await releaseRepo({ repo: "GemsForge/x", sha: SHA }, options(api));
  assert.equal(result.result, "released");
  const ref = api.calls.find(([m, p]) => m === "POST" && p.endsWith("/git/refs"));
  assert.deepEqual(ref[2], { ref: "refs/heads/chore/41-release-2026-12-14", sha: SHA });
  const pr = api.calls.find(([m, p]) => m === "POST" && p.endsWith("/pulls"));
  assert.equal(pr[2].title, "chore(ci): #41 release staging to main");
  assert.equal(pr[2].base, "main");
  const merge = api.calls.find(([m]) => m === "PUT");
  assert.deepEqual(merge[2], { merge_method: "merge", sha: SHA });
});

test("staging that moved after the owner looked is not released", async () => {
  const api = fakeApi({ stagingSha: OTHER });
  const result = await releaseRepo({ repo: "GemsForge/x", sha: SHA }, options(api));
  assert.equal(result.result, "blocked");
  assert.match(result.detail, /staging moved/);
  assert.ok(!api.calls.some(([m]) => m === "POST" || m === "PUT"));
});

test("nothing ahead is a no-op, and master is used when there is no main", async () => {
  const api = fakeApi({ ahead: 0, branches: ["staging", "master"] });
  const result = await releaseRepo({ repo: "GemsForge/x", sha: SHA }, options(api));
  assert.equal(result.result, "nothing");
  assert.match(result.detail, /master/);
});

test("failing staging checks block before anything is opened", async () => {
  const api = fakeApi({ stagingChecks: [{ name: "deploy", status: "completed", conclusion: "failure" }] });
  const result = await releaseRepo({ repo: "GemsForge/x", sha: SHA }, options(api));
  assert.equal(result.result, "blocked");
  assert.match(result.detail, /deploy/);
  assert.ok(!api.calls.some(([m]) => m === "POST"));
});

test("failing PR checks leave the PR open and unmerged", async () => {
  const api = fakeApi({ checks: [[{ name: "Release check", status: "completed", conclusion: "failure", started_at: "2026-12-14T12:00:30Z" }]] });
  const result = await releaseRepo({ repo: "GemsForge/x", sha: SHA }, options(api));
  assert.equal(result.result, "blocked");
  assert.equal(result.url, "https://example.test/pr/42");
  assert.ok(!api.calls.some(([m]) => m === "PUT"));
});

test("an open release PR is reused and fast-forwarded instead of opening another", async () => {
  const open = [{ number: 30, html_url: "https://example.test/pr/30", body: `Closes #29\n\nStaging SHA: ${OTHER}`, created_at: "2026-12-13T00:00:00Z", head: { ref: "chore/29-release-2026-12-13", sha: OTHER, repo: { full_name: "GemsForge/x" } } }];
  const api = fakeApi({ open });
  const result = await releaseRepo({ repo: "GemsForge/x", sha: SHA }, options(api));
  assert.equal(result.result, "released");
  assert.ok(!api.calls.some(([m, p]) => m === "POST" && p.endsWith("/issues")));
  const move = api.calls.find(([m, p]) => m === "PATCH" && p.includes("/git/refs/heads/chore/29-release-2026-12-13"));
  assert.deepEqual(move[2], { sha: SHA, force: false });
});

test("an open keyed release PR is reused and fast-forwarded", async () => {
  const ref = "chore/XTST-29-release-2026-12-13";
  const open = [{ number: 30, html_url: "https://example.test/pr/30", body: `Closes #29\n\nStaging SHA: ${OTHER}`, created_at: "2026-12-13T00:00:00Z", head: { ref, sha: OTHER, repo: { full_name: "GemsForge/x" } } }];
  const api = fakeApi({ open });
  const result = await releaseRepo({ repo: "GemsForge/x", sha: SHA }, { ...options(api), key: "XTST" });
  assert.equal(result.result, "released");
  assert.ok(!api.calls.some(([m, p]) => m === "POST" && p.endsWith("/issues")));
  assert.deepEqual(api.calls.find(([m, p]) => m === "PATCH" && p.endsWith(`/git/refs/heads/${ref}`))[2], { sha: SHA, force: false });
});

test("a refused merge is reported as blocked with the PR link", async () => {
  const api = fakeApi({ mergeFails: true });
  const result = await releaseRepo({ repo: "GemsForge/x", sha: SHA }, options(api));
  assert.equal(result.result, "blocked");
  assert.match(result.detail, /refused to merge/);
});

test("checks that never finish time out without merging", async () => {
  const api = fakeApi({ checks: [[{ name: "ci", status: "in_progress", started_at: "2026-12-14T12:00:30Z" }]] });
  const result = await releaseRepo({ repo: "GemsForge/x", sha: SHA }, { ...options(api), timeoutMs: 0 });
  assert.equal(result.result, "blocked");
  assert.match(result.detail, /didn't finish/);
});

test("#169 a blocked staging read names its one cause and the secret to fix", async () => {
  const run = (api, repo = "GemsForge/x", tokenName = "RELEASE_TOKEN") => releaseRepo({ repo, sha: SHA }, { ...options(api), tokenName });
  const missing = await run(fakeApi({ branches: ["main"] }));
  assert.equal(missing.result, "blocked");
  assert.match(missing.detail, /^No staging branch\./);
  const hidden = await run(fakeApi({ readable: false }), "GemsForge-LLC/y");
  assert.match(hidden.detail, /^The RELEASE_TOKEN token can't read GemsForge-LLC\/y/);
  assert.match(hidden.detail, /RELEASE_TOKEN_GEMSFORGE_LLC secret in GemsForge\/platform/);
  assert.doesNotMatch(hidden.detail, /No staging branch/);
  const scoped = await run(fakeApi({ readable: false }), "GemsForge-LLC/y", "RELEASE_TOKEN_GEMSFORGE_LLC");
  assert.match(scoped.detail, /Give the RELEASE_TOKEN_GEMSFORGE_LLC token access to GemsForge-LLC\/y/);
  const refused = await run(fakeApi({ refused: true }));
  assert.match(refused.detail, /^GitHub refused the RELEASE_TOKEN secret \(expired or revoked\)/);
});

test("with a project key, the release story, branch and PR carry it (decision 0014)", async () => {
  assert.equal(releaseBranch(41, "2026-12-14", "PORT"), "chore/PORT-41-release-2026-12-14");
  assert.equal(releaseTitle(41, "main", "PORT"), "chore(ci): PORT-41 release staging to main");
  assert.ok(RELEASE_BRANCH.test("chore/PORT-41-release-2026-12-14") && RELEASE_BRANCH.test("chore/41-release-2026-12-14"));
  assert.equal(storyOf("Merge pull request #43 from GemsForge/chore/PORT-41-release-2026-12-14\n\nchore(ci): PORT-41 release"), null);
  assert.deepEqual(storyOf("Merge pull request #12 from GemsForge/feat/PORT-11-x\n\nfeat(ui): PORT-11 add x"), { number: 12, title: "feat(ui): PORT-11 add x" });
  const api = fakeApi();
  const result = await releaseRepo({ repo: "GemsForge/x", sha: SHA }, { ...options(api), key: "PORT" });
  assert.equal(result.result, "released");
  assert.equal(api.calls.find(([m, p]) => m === "POST" && p.endsWith("/git/refs"))[2].ref, "refs/heads/chore/PORT-41-release-2026-12-14");
  assert.equal(api.calls.find(([m, p]) => m === "POST" && p.endsWith("/pulls"))[2].title, "chore(ci): PORT-41 release staging to main");
  assert.equal(api.calls.find(([m, p]) => m === "PATCH" && p.endsWith("/issues/41"))[2].title, "chore(ci): PORT-41 release staging to main");
});

test("project keys are read from GemsForge/.github at v1, and an unreadable file means no keys", async () => {
  const text = JSON.stringify({ keys: { "GemsForge/x": "XTST" } });
  const paths = [];
  const ok = { get: async (path) => (paths.push(path), { encoding: "base64", content: Buffer.from(text).toString("base64") }) };
  assert.deepEqual(await readProjectKeys(ok), { "GemsForge/x": "XTST" });
  assert.equal(paths[0], "repos/GemsForge/.github/contents/scripts/commit-policy.json?ref=v1");
  assert.deepEqual(await readProjectKeys({ get: async () => { throw new Error("HTTP 404"); } }), {});
});
