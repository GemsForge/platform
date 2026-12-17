#!/usr/bin/env node
/**
 * Release `staging` to production in GemsForge repositories (story #122).
 *
 * The Owner Dashboard's "Release to production" button dispatches
 * `.github/workflows/release-to-production.yml` with the exact `staging` commits the owner saw
 * (`owner/repo@<40-char sha>`, comma or space separated). The workflow's plan job runs
 * `node scripts/release.mjs plan "<releases>"` to validate them; one job per repository then runs
 * `node scripts/release.mjs run owner/repo@sha`.
 *
 * For one repository the run:
 * 1. stops if `staging` moved since the owner looked, or nothing is ahead of production;
 * 2. stops if `staging`'s own checks failed or are still running;
 * 3. reuses an open release PR (fast-forwarding its branch when needed), or opens the release story,
 *    the `chore/<KEY>-<issue>-release-<YYYY-MM-DD>` branch and the PR (decisions 0009 and 0014);
 * 4. waits for the PR's checks, then merges it with a merge commit (never squash).
 * A failed check or a refused merge leaves the PR open and exits 1 with the reason.
 *
 * Tokens: `RELEASE_TOKEN_<OWNER>` (for example `RELEASE_TOKEN_GEMSFORGE_LLC`) when set, else
 * `RELEASE_TOKEN`. Each needs Contents, Pull requests and Issues write and Commit statuses and
 * Checks read on the repositories it releases. Token values are never printed.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { KEYS_SOURCE, branchRef, contentText, keyFor, parseKeys, titleRef } from "./project-keys.mjs";

const platformRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** One requested release: `owner/repo@sha`. */
const RELEASE_ITEM = /^([A-Za-z0-9-]+\/[A-Za-z0-9._-]+)@([0-9a-f]{40})$/;

/** Reads `agents/release-targets.json`: the only repositories the workflow may release. */
export function readReleaseTargets(root = platformRoot) {
  const { repositories } = JSON.parse(readFileSync(join(root, "agents/release-targets.json"), "utf8"));
  if (!Array.isArray(repositories) || repositories.length === 0) throw new Error("release-targets.json lists no repositories.");
  for (const repo of repositories) if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(repo)) throw new Error(`Not an owner/repo name: ${repo}`);
  if (new Set(repositories.map((r) => r.toLowerCase())).size !== repositories.length) throw new Error("release-targets.json lists a repository twice.");
  return repositories;
}

/**
 * Parses and validates the workflow input. Returns `[{ repo, sha }]` with each repository's name as
 * the targets file spells it. Throws on an empty list, a malformed item, a repository outside the
 * targets, or a repository listed twice.
 */
export function parseReleases(input, targets) {
  const items = String(input ?? "").split(/[\s,]+/).filter(Boolean);
  if (!items.length) throw new Error("No releases requested. Expected owner/repo@<40-character staging commit>.");
  const seen = new Set();
  return items.map((item) => {
    const match = RELEASE_ITEM.exec(item);
    if (!match) throw new Error(`Not owner/repo@<40-character commit>: ${item.slice(0, 120)}`);
    const repo = targets.find((t) => t.toLowerCase() === match[1].toLowerCase());
    if (!repo) throw new Error(`${match[1]} is not in agents/release-targets.json, so the workflow may not release it.`);
    if (seen.has(repo)) throw new Error(`${repo} is listed twice.`);
    seen.add(repo);
    return { repo, sha: match[2] };
  });
}

/** The secret name for a repository owner: `RELEASE_TOKEN_<OWNER>`, upper-case, non-alphanumerics as `_`. */
export const ownerTokenName = (owner) => `RELEASE_TOKEN_${owner.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;

/** The token for a repository, and the secret name to ask for when there is none. */
export function tokenFor(repo, env) {
  const specific = ownerTokenName(repo.split("/")[0]);
  if (env[specific]) return { token: env[specific], name: specific };
  if (env.RELEASE_TOKEN) return { token: env.RELEASE_TOKEN, name: "RELEASE_TOKEN" };
  return { token: "", name: repo.startsWith("GemsForge/") ? "RELEASE_TOKEN" : `${specific} (or RELEASE_TOKEN)` };
}

/** Today in the owner's time zone (America/New_York), as YYYY-MM-DD. */
export const releaseDate = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

/** Release branch name (decisions 0009 and 0014): `chore/PORT-41-release-<date>`, or `chore/41-release-<date>` with no key. */
export const releaseBranch = (issue, date, key = "") => `chore/${branchRef(issue, key)}-release-${date}`;
/** Matches any release branch, with or without a project key, as the shared branch policy does. */
export const RELEASE_BRANCH = /^chore\/(?:[A-Z]{4,5}-)?\d+-release-[a-z0-9][a-z0-9.-]*$/;
/** Release story and PR title, in the shared `type(scope): KEY-issue description` form (`#issue` with no key). */
export const releaseTitle = (issue, production, key = "") => `chore(ci): ${titleRef(issue, key)} release staging to ${production}`;

/**
 * The project keys the repositories' policy checks enforce (GemsForge/.github at `v1`), or {} when
 * they can't be read or `v1` has none yet, so titles fall back to `#issue`.
 */
export async function readProjectKeys(api) {
  const { repo, path, ref } = KEYS_SOURCE;
  return api.get(`repos/${repo}/contents/${path}?ref=${ref}`).then((answer) => parseKeys(contentText(answer)), () => ({}));
}

/**
 * The story PR a `staging` commit stands for: a merge commit ("Merge pull request #12 from
 * owner/feat/11-x", PR title on the next line) or a squash merge ("feat(ui): #11 add x (#12)").
 * Merges of a release or production branch are not stories. Null otherwise.
 */
export function storyOf(message) {
  const [headline = "", ...rest] = String(message ?? "").split("\n");
  const merge = /^Merge pull request #(\d+) from [^/\s]+\/(\S+)/.exec(headline);
  if (merge) {
    if (/^(chore\/(?:[A-Z]{4,5}-)?\d+-release-|main$|master$|staging$)/.test(merge[2])) return null;
    const title = rest.map((l) => l.trim()).find(Boolean) ?? merge[2];
    return { number: Number(merge[1]), title: title.slice(0, 160) };
  }
  const squash = /^(.+?)\s*\(#(\d+)\)$/.exec(headline);
  if (squash && !/\brelease\b/i.test(squash[1])) return { number: Number(squash[2]), title: squash[1].slice(0, 160) };
  return null;
}

/** The release story body: what ships and why, with the owner's approval named. */
export function releaseStoryBody({ repo, production, sha, stories, ahead }) {
  const list = stories.length ? stories.map((s) => `- #${s.number} ${s.title}`).join("\n") : `- ${ahead} commit(s) with no story PR named`;
  return `## Story
As the owner, I want production (\`${production}\`) to run the work already reviewed on \`staging\`.

## Outcome
\`${repo}\` \`${production}\` contains \`staging\` at \`${sha}\`, merged with a merge commit.

## What ships
${list}

## Notes
- **Owner approval:** started by the owner with the Owner Dashboard's "Release to production" button (GemsForge/platform#122). Pressing it is the owner's approval to merge this release.
- **Opened by:** the GemsForge/platform release workflow (\`scripts/release.mjs\`).
`;
}

/** The release PR body. The `Staging SHA:` line is what professional-portfolio's release check reads. */
export function releasePrBody({ issue, production, sha, stories, ahead, runUrl }) {
  const list = stories.length ? stories.map((s) => `- #${s.number} ${s.title}`).join("\n") : `- ${ahead} commit(s) with no story PR named`;
  return `Closes #${issue}

Release PR: \`staging\` at \`${sha.slice(0, 7)}\` into \`${production}\`. Merged with a merge commit by the release workflow once its checks pass.

Staging SHA: ${sha}

## What it brings to ${production}
${list}

## Approval
- **Owner:** started from the Owner Dashboard's "Release to production" button.${runUrl ? `\n- **Run:** ${runUrl}` : ""}

Rules used: block none · role none · skills none · agent release workflow
`;
}

/** Puts the `Staging SHA:` line of an existing release PR body on a new commit (or appends it). */
export function withStagingSha(body, sha) {
  const text = String(body ?? "");
  return /^\s*Staging SHA:.*$/im.test(text) ? text.replace(/^\s*Staging SHA:.*$/im, `Staging SHA: ${sha}`) : `${text.trimEnd()}\n\nStaging SHA: ${sha}\n`;
}

const OK = new Set(["success", "neutral", "skipped"]);
const BAD = new Set(["failure", "cancelled", "timed_out", "action_required", "startup_failure", "stale", "error"]);

/**
 * Sums up a commit's checks: GitHub check runs plus the legacy commit statuses.
 * Returns { state: "passed" | "failed" | "pending" | "none", failed: [names], pending: [names] }.
 * `ignore` names check runs to leave out (this workflow's own jobs when releasing platform itself).
 * `since` (ISO time) keeps only checks started at or after it: a release PR's head is the same commit
 * as `staging`, so its earlier push checks must not count as the PR's checks.
 */
export function checkState(checkRuns = [], statuses = [], ignore = [], since = "") {
  const fresh = (at) => !since || (Boolean(at) && Date.parse(at) >= Date.parse(since));
  const failed = [];
  const pending = [];
  let seen = 0;
  // A newer run of the same check replaces an older one (concurrency groups cancel superseded policy runs).
  const newest = new Map();
  for (const run of checkRuns) {
    if (ignore.includes(run.name) || !fresh(run.started_at)) continue;
    const prior = newest.get(run.name);
    if (!prior || String(run.started_at ?? "") > String(prior.started_at ?? "")) newest.set(run.name, run);
  }
  for (const run of newest.values()) {
    seen += 1;
    if (run.status !== "completed") pending.push(run.name);
    else if (BAD.has(run.conclusion)) failed.push(run.name);
    else if (!OK.has(run.conclusion)) pending.push(run.name);
  }
  // The combined status endpoint lists the newest status per context.
  for (const status of statuses) {
    if (!fresh(status.created_at)) continue;
    seen += 1;
    if (status.state === "pending") pending.push(status.context);
    else if (status.state !== "success") failed.push(status.context);
  }
  const state = failed.length ? "failed" : pending.length ? "pending" : seen ? "passed" : "none";
  return { state, failed, pending };
}

/** A small REST client for one token. `fetcher` is injectable for tests. */
export function github(token, fetcher = fetch) {
  const call = async (method, path, body) => {
    const response = await fetcher(`https://api.github.com/${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "GemsForge-release-workflow", ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(`GitHub ${method} ${path.split("?")[0]} answered HTTP ${response.status}${data?.message ? `: ${String(data.message).slice(0, 200)}` : ""}`);
      error.status = response.status;
      throw error;
    }
    return data;
  };
  return { get: (p) => call("GET", p), post: (p, b) => call("POST", p, b), patch: (p, b) => call("PATCH", p, b), put: (p, b) => call("PUT", p, b) };
}

/** Reads a commit's checks (check runs and combined status). */
async function readChecks(api, repo, sha, ignore, since = "") {
  const runs = await api.get(`repos/${repo}/commits/${sha}/check-runs?per_page=100`);
  const combined = await api.get(`repos/${repo}/commits/${sha}/status`);
  return checkState(runs?.check_runs ?? [], combined?.statuses ?? [], ignore, since);
}

/**
 * Why `staging` couldn't be read (#169), as one exact cause. GitHub answers 404 both for a missing
 * branch and for a repository the token can't see, so a 404 is followed by one read of the
 * repository itself to tell them apart. Names the secret used, and for an owner other than GemsForge
 * the `RELEASE_TOKEN_<OWNER>` secret to add; never a token value.
 */
export async function stagingProblem(api, repo, error, tokenName) {
  const owner = repo.split("/")[0];
  const specific = ownerTokenName(owner);
  if (error?.status === 401) return `GitHub refused the ${tokenName} secret (expired or revoked). Make a new token and update the secret in GemsForge/platform.`;
  const readable = error?.status === 404 ? await api.get(`repos/${repo}`).then(() => true, () => false) : false;
  if (readable) return "No staging branch. Create staging from the production branch, then press the button again.";
  if (error?.status !== 404 && error?.status !== 403) return `Couldn't read staging: ${String(error?.message ?? error).slice(0, 200)}`;
  const fix = tokenName === specific
    ? `Give the ${specific} token access to ${repo} (Contents, Pull requests and Issues: read and write; Commit statuses and Checks: read).`
    : `Add a fine-grained token with resource owner ${owner} as the ${specific} secret in GemsForge/platform (Contents, Pull requests and Issues: read and write; Commit statuses and Checks: read), or give ${tokenName} access to ${repo}.`;
  return `The ${tokenName} token can't read ${repo}, so staging couldn't be checked. ${fix}`;
}

/**
 * Releases one repository. Returns { repo, result, detail, url } where result is "released",
 * "nothing" (nothing to release) or "blocked". `wait` is injectable so tests don't sleep.
 */
export async function releaseRepo({ repo, sha }, { api, now = new Date(), runUrl = "", wait = (ms) => new Promise((r) => setTimeout(r, ms)), pollMs = 20000, timeoutMs = 30 * 60 * 1000, ignoreChecks = [], tokenName = "RELEASE_TOKEN", key = "" }) {
  const blocked = (detail, url = "") => ({ repo, result: "blocked", detail, url });
  const staging = await api.get(`repos/${repo}/branches/staging`).catch((error) => ({ error }));
  if (staging.error) return blocked(await stagingProblem(api, repo, staging.error, tokenName));
  if (staging.commit.sha !== sha) return blocked(`staging moved from ${sha.slice(0, 7)} to ${staging.commit.sha.slice(0, 7)} after you looked. Open the dashboard's release dialog again to see the new commits.`);
  let production = "";
  for (const name of ["main", "master"]) {
    if (await api.get(`repos/${repo}/branches/${name}`).catch(() => null)) { production = name; break; }
  }
  if (!production) return blocked("No main or master branch.");
  const compare = await api.get(`repos/${repo}/compare/${production}...${sha}?per_page=100`);
  if (!compare.ahead_by) return { repo, result: "nothing", detail: `${production} already has staging at ${sha.slice(0, 7)}.`, url: "" };
  const stories = (compare.commits ?? []).map((c) => storyOf(c.commit?.message)).filter(Boolean)
    .filter((s, i, all) => all.findIndex((o) => o.number === s.number) === i);

  const stagingChecks = await readChecks(api, repo, sha, ignoreChecks);
  if (stagingChecks.state === "failed") return blocked(`staging's checks failed: ${stagingChecks.failed.join(", ")}. Fix staging first.`);
  if (stagingChecks.state === "pending") return blocked(`staging's checks are still running (${stagingChecks.pending.slice(0, 3).join(", ")}). Try again when they finish.`);

  // Reuse an open release PR (one at a time per repository); fast-forward its branch to the approved commit.
  const open = (await api.get(`repos/${repo}/pulls?state=open&base=${production}&per_page=100`)) ?? [];
  // Checks that count for the PR start after it was opened or moved (a minute of slack for clock skew).
  let since = "";
  let pr = open.find((p) => RELEASE_BRANCH.test(p.head?.ref ?? "") && p.head?.repo?.full_name?.toLowerCase() === repo.toLowerCase());
  if (pr) {
    if (pr.head.sha !== sha) {
      try {
        await api.patch(`repos/${repo}/git/refs/heads/${pr.head.ref}`, { sha, force: false });
      } catch (error) {
        return blocked(`Release PR #${pr.number} couldn't be moved to staging at ${sha.slice(0, 7)} without a force push (${error.message}).`, pr.html_url);
      }
      since = new Date(now.getTime() - 60000).toISOString();
      pr = await api.patch(`repos/${repo}/pulls/${pr.number}`, { body: withStagingSha(pr.body, sha) });
    } else since = new Date(Date.parse(pr.created_at) - 60000).toISOString();
  } else {
    const issue = await api.post(`repos/${repo}/issues`, { title: `chore(ci): release staging to ${production}`, body: releaseStoryBody({ repo, production, sha, stories, ahead: compare.ahead_by }) });
    await api.patch(`repos/${repo}/issues/${issue.number}`, { title: releaseTitle(issue.number, production, key) });
    // Labels and assignee are best effort: a repository may not have every label.
    await api.post(`repos/${repo}/issues/${issue.number}/labels`, { labels: ["chore", "ci"] }).catch(() => null);
    await api.post(`repos/${repo}/issues/${issue.number}/assignees`, { assignees: ["GemsForge"] }).catch(() => null);
    since = new Date(now.getTime() - 60000).toISOString();
    const branch = releaseBranch(issue.number, releaseDate(now), key);
    await api.post(`repos/${repo}/git/refs`, { ref: `refs/heads/${branch}`, sha });
    pr = await api.post(`repos/${repo}/pulls`, { title: releaseTitle(issue.number, production, key), head: branch, base: production, body: releasePrBody({ issue: issue.number, production, sha, stories, ahead: compare.ahead_by, runUrl }) });
    await api.post(`repos/${repo}/issues/${pr.number}/labels`, { labels: ["chore", "ci"] }).catch(() => null);
    await api.post(`repos/${repo}/issues/${pr.number}/assignees`, { assignees: ["GemsForge"] }).catch(() => null);
  }

  // Wait for the PR's own checks (started since it was opened or moved). Every GemsForge repository
  // runs the shared policy on pull requests, so a PR with no checks after 5 minutes is not merged.
  // Two passing reads in a row, so a check queued a moment later than the first one still counts.
  const started = Date.now();
  let passes = 0;
  for (;;) {
    const checks = await readChecks(api, repo, sha, ignoreChecks, since);
    if (checks.state === "failed") return blocked(`Release PR #${pr.number} checks failed: ${checks.failed.join(", ")}. The PR stays open.`, pr.html_url);
    passes = checks.state === "passed" ? passes + 1 : 0;
    if (passes >= 2) break;
    const elapsed = Date.now() - started;
    if (checks.state === "none" && elapsed >= Math.min(5 * 60000, timeoutMs)) return blocked(`No checks started on release PR #${pr.number} within 5 minutes, so it wasn't merged. The PR stays open.`, pr.html_url);
    if (elapsed >= timeoutMs) return blocked(`Release PR #${pr.number} checks didn't finish in ${Math.round(timeoutMs / 60000)} minutes (${checks.pending.slice(0, 3).join(", ")}). The PR stays open; press the button again later.`, pr.html_url);
    await wait(pollMs);
  }

  try {
    const merged = await api.put(`repos/${repo}/pulls/${pr.number}/merge`, { merge_method: "merge", sha });
    return { repo, result: "released", detail: `Merged #${pr.number} into ${production} (${String(merged?.sha ?? "").slice(0, 7)}).`, url: pr.html_url };
  } catch (error) {
    return blocked(`GitHub refused to merge release PR #${pr.number}: ${error.message}. The PR stays open.`, pr.html_url);
  }
}

/** One Markdown summary row. */
const LABEL = { released: "Released", nothing: "Nothing to release", blocked: "Blocked" };
export const summaryRow = (r) => `| ${r.repo} | ${LABEL[r.result]} | ${r.detail.replace(/\|/g, "\\|")} | ${r.url ? `[PR](${r.url})` : ""} |`;

async function main(argv, env) {
  const [command, input] = argv;
  if (command === "plan") {
    const releases = parseReleases(input, readReleaseTargets());
    const matrix = releases.map(({ repo, sha }) => ({ repo, release: `${repo}@${sha}` }));
    if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `matrix=${JSON.stringify({ include: matrix })}\n`);
    console.log(`Releasing: ${releases.map((r) => `${r.repo} at ${r.sha.slice(0, 7)}`).join(", ")}`);
    return 0;
  }
  if (command === "run") {
    const [release] = parseReleases(input, readReleaseTargets());
    const { token, name } = tokenFor(release.repo, env);
    let outcome;
    if (!token) outcome = { repo: release.repo, result: "blocked", detail: `The repository secret ${name} is not set in GemsForge/platform. Add it (Settings › Secrets and variables › Actions), then press the button again.`, url: "" };
    else {
      const runUrl = env.GITHUB_RUN_ID ? `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}` : "";
      // When platform releases itself, its own release jobs are not checks on the release.
      const ignoreChecks = release.repo.toLowerCase() === String(env.GITHUB_REPOSITORY ?? "").toLowerCase() ? ["plan", release.repo] : [];
      const api = github(token);
      const key = keyFor(release.repo, await readProjectKeys(api));
      outcome = await releaseRepo(release, { api, runUrl, ignoreChecks, tokenName: name, key })
        .catch((error) => ({ repo: release.repo, result: "blocked", detail: String(error.message).slice(0, 300), url: "" }));
    }
    console.log(`${release.repo}: ${LABEL[outcome.result]}. ${outcome.detail}${outcome.url ? ` ${outcome.url}` : ""}`);
    if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `result=${outcome.result}\n`);
    if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, ["| Repository | Result | Detail | Link |", "|---|---|---|---|", summaryRow(outcome), ""].join("\n"));
    return outcome.result === "blocked" ? 1 : 0;
  }
  console.error("Usage: node scripts/release.mjs plan \"owner/repo@sha,...\" | run owner/repo@sha");
  return 2;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2), process.env).then((code) => process.exit(code), (error) => { console.error(error.message); process.exit(1); });
}
