#!/usr/bin/env node
/**
 * Roll the shared agent rules out to every repository in agents/rollout-targets.json.
 *
 * Usage: node scripts/rollout.mjs [--dry-run] [--only owner/repo]
 * Needs the gh and git commands and one token per repository owner, each with Contents, Issues and
 * Pull requests write on that owner's targets: a fine-grained token covers one owner (story #266).
 * GemsForge uses RULES_ROLLOUT_TOKEN (GH_TOKEN on a local run); any other owner uses
 * RULES_ROLLOUT_TOKEN_<OWNER>, for example RULES_ROLLOUT_TOKEN_GEMSFORGE_LLC. An owner with no token has
 * its repositories reported as skipped; the others still roll out.
 *
 * For each repository it clones the `staging` branch (the default branch where there is none), runs
 * scripts/install.mjs, and when files change opens a story and a PR into that branch. The PR then
 * follows the usual Reviewer and Builder flow; this script never merges. A repository that is already
 * current, or that already has an open PR for this version, is skipped, so a second run opens nothing.
 * A failure in one repository is reported and the others still run; the exit code is 1 if any failed.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { apply, readBlock } from "./install.mjs";
import { KEYS_SOURCE, branchRef, contentText, keyFor, parseKeys, titleRef } from "./project-keys.mjs";

const platformRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** The owner's git identity; GemsForge commits carry no AI attribution (shared block). */
export const COMMITTER = { name: "Gem Code", email: "114959173+GemsForge@users.noreply.github.com" };

/** Reads the target list. Throws when it is missing, empty or holds something that isn't owner/repo. */
export function readTargets(root = platformRoot) {
  const { repositories } = JSON.parse(readFileSync(join(root, "agents/rollout-targets.json"), "utf8"));
  if (!Array.isArray(repositories) || repositories.length === 0) throw new Error("rollout-targets.json lists no repositories.");
  for (const repo of repositories) {
    if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(repo)) throw new Error(`Not an owner/repo name: ${repo}`);
  }
  if (new Set(repositories).size !== repositories.length) throw new Error("rollout-targets.json lists a repository twice.");
  return repositories;
}

/** The owner whose token keeps the original secret name. */
export const DEFAULT_OWNER = "GemsForge";

/** The secret for the default owner's repositories. */
export const TOKEN_SECRET = "RULES_ROLLOUT_TOKEN";

/** The secret for one owner: `RULES_ROLLOUT_TOKEN_<OWNER>`, upper-case, non-alphanumerics as `_` (as `RELEASE_TOKEN_<OWNER>` in release.mjs). */
export const ownerTokenName = (owner) => `${TOKEN_SECRET}_${String(owner).toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;

/**
 * The token for one owner's repositories, as { token, name }: `RULES_ROLLOUT_TOKEN_<OWNER>` when set.
 * GemsForge then takes `RULES_ROLLOUT_TOKEN`, then `GH_TOKEN` (a local run). Other owners never borrow
 * GemsForge's token: it can't write to them, so every row would fail. With none, token is "" and name
 * is the secret to add. Example: `tokenFor("GemsForge-LLC", {})` → `{ token: "", name: "RULES_ROLLOUT_TOKEN_GEMSFORGE_LLC" }`.
 */
export function tokenFor(owner, env = {}) {
  const specific = ownerTokenName(owner);
  if (env[specific]) return { token: env[specific], name: specific };
  if (String(owner).toLowerCase() !== DEFAULT_OWNER.toLowerCase()) return { token: "", name: specific };
  if (env[TOKEN_SECRET]) return { token: env[TOKEN_SECRET], name: TOKEN_SECRET };
  if (env.GH_TOKEN) return { token: env.GH_TOKEN, name: "GH_TOKEN" };
  return { token: "", name: TOKEN_SECRET };
}

/** Groups targets by owner, in list order, each with its token: [{ owner, repos, token, name }]. */
export function planOwners(targets, env = {}) {
  const owners = new Map();
  for (const repo of targets) {
    const owner = repo.split("/")[0];
    const key = owner.toLowerCase();
    if (!owners.has(key)) owners.set(key, { owner, repos: [], ...tokenFor(owner, env) });
    owners.get(key).repos.push(repo);
  }
  return [...owners.values()];
}

/** The text every rollout PR and story title carries for a version; also how duplicates are found. */
export const marker = (version) => `install shared agent rules ${version}`;

/** Story and PR title, in the shared `type(scope): KEY-issue description` form (`#issue` with no key, decision 0014). */
export const title = (issue, version, key = "") => `chore(agents): ${titleRef(issue, key)} ${marker(version)}`;

/** Story branch name, `<type>/<KEY>-<issue>-<description>` (no key: `<type>/<issue>-…`), with dots in the version turned into dashes. */
export const branchName = (issue, version, key = "") => `chore/${branchRef(issue, key)}-install-agent-rules-${version.replace(/\./g, "-")}`;

/** The story body: the owner layout plus a Plan, so the story counts as planned and `Ready`. */
export function storyBody(version, base, changed) {
  return `## Story
As the owner, I want this repository on the shared agent rules ${version}, so every agent here follows the current GemsForge rules.

## Outcome
\`AGENTS.md\`, \`CLAUDE.md\`, \`.github/agents/\` and the skills match GemsForge/platform ${version}.

## Notes
Opened by the platform rollout workflow (GemsForge/platform \`scripts/rollout.mjs\`, story GemsForge/platform#52) when the shared rules changed version. Owner, 12 Dec 2026: "I don't want to have to be on GitHub web to run a script."

## Plan
### Scope
- Files the installer changed:
${changed.map((p) => `  - \`${p}\``).join("\n")}

### Non-goals
- The project section of \`AGENTS.md\` and any file the installer doesn't manage.

### Acceptance criteria
- [ ] Only installer-managed files change.
- [ ] This repository's checks pass.

### Verification
- [ ] CI on the PR.

### Risks
- A new shared rule can conflict with this repository's project section; the Reviewer checks the diff.

### Delivery checks
- [ ] PR into \`${base}\` with \`Closes\` for this story.

### Relationships
- Related: GemsForge/platform#52
`;
}

/** The PR body. */
export function prBody(issue, version, changed, superseded) {
  const lines = [`Closes #${issue}`, "", `Installs the GemsForge shared agent rules ${version} from GemsForge/platform with \`scripts/install.mjs\`. Opened by the platform rollout workflow; review and merge it like any story PR.`, "", "## Files", ...changed.map((p) => `- \`${p}\``)];
  if (superseded.length) lines.push("", `Supersedes ${superseded.map((n) => `#${n}`).join(", ")} (an older rollout).`);
  // The shared block asks every story PR body to end with this line (decisions/0010); the workflow reads no role or skill.
  lines.push("", `Rules used: block ${version} · role none · skills none · agent rollout workflow`);
  return `${lines.join("\n")}\n`;
}

/** One line explaining a failed command: its stderr or stdout when it has any (git prints some errors on stdout), else the error message. Never the command line. */
export function failureDetail(error) {
  const output = String(error?.stderr ?? "").trim() || String(error?.stdout ?? "").trim();
  const text = output || String(error?.message ?? error);
  return text.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 2).join(" ").slice(0, 300);
}

/** Labels for install stories and PRs: the type label the label policy requires (#116) and the scope label (#117). */
export const LABELS = ["chore", "infrastructure"];

/** The milestone install stories and PRs use, by title because its number differs per repository (owner decision, 18 Dec 2026, GemsForge/aura-logbook-api#568). */
export const MILESTONE = "Platform & tooling";

/**
 * Sets LABELS and the repository's MILESTONE on an install story or PR (#116, #117).
 * `milestone` is the number in that repository, or null to leave it unset.
 * Best effort: each call that fails logs a warning and never stops the rollout or the other calls.
 */
export function setMetadata(host, repo, number, milestone) {
  const attempt = (what, call) => {
    try {
      call();
    } catch (error) {
      console.warn(`::warning::${repo}#${number}: could not set the ${what} (${failureDetail(error)})`);
    }
  };
  for (const label of LABELS) attempt(`${label} label`, () => host.addLabels(repo, number, [label]));
  if (milestone !== null) attempt("milestone", () => host.setMilestone(repo, number, milestone));
}

/** Looks up MILESTONE in `repo`, as { number, note }. With none, or when it can't be read, number is null and note says so for the run summary. */
export function findMilestone(host, repo) {
  try {
    const number = host.milestoneNumber(repo, MILESTONE);
    return number ? { number, note: "" } : { number: null, note: `; no open "${MILESTONE}" milestone, so none was set` };
  } catch (error) {
    return { number: null, note: `; milestone not set, could not read milestones (${failureDetail(error)})` };
  }
}

/**
 * Rolls the rules out to one repository through `host`, which does the GitHub and git work
 * (see githubHost). Returns { repo, status, detail } where status is
 * "opened", "would open", "current", "already open" or "failed".
 */
export function rolloutRepo(repo, { version, host, dryRun = false }) {
  let dir;
  let issue = null;
  try {
    const base = host.baseBranch(repo);
    const open = host.openRolloutPrs(repo);
    const same = open.find((pr) => pr.title.includes(marker(version)));
    if (same) return { repo, status: "already open", detail: same.url };
    dir = host.checkout(repo, base);
    const { changed } = apply(dir, { dryRun });
    if (changed.length === 0) return { repo, status: "current", detail: base };
    // The installer may only touch files this repository git-ignores (for example `.agents/`); then there is nothing to commit.
    if (!dryRun && !host.hasChanges(dir)) return { repo, status: "current", detail: `${base}; only git-ignored files differ` };
    if (dryRun) return { repo, status: "would open", detail: `${changed.length} file(s) into ${base}` };
    // The key comes from the policy version the repository enforces; none yet means `#issue` (decision 0014).
    const key = keyFor(repo, host.projectKeys?.() ?? {});
    issue = host.createIssue(repo, `chore(agents): ${marker(version)}`, storyBody(version, base, changed));
    const milestone = findMilestone(host, repo);
    setMetadata(host, repo, issue, milestone.number);
    host.setIssueTitle(repo, issue, title(issue, version, key));
    const branch = branchName(issue, version, key);
    host.commitAndPush(dir, branch, title(issue, version, key));
    const url = host.createPr(repo, { title: title(issue, version, key), head: branch, base, body: prBody(issue, version, changed, open.map((pr) => pr.number)) });
    const prNumber = Number(String(url).match(/\/pull\/(\d+)/)?.[1]);
    if (prNumber) setMetadata(host, repo, prNumber, milestone.number);
    return { repo, status: "opened", detail: `${url}${milestone.note}` };
  } catch (error) {
    const detail = failureDetail(error);
    // Leave no stray story behind when the PR could not be opened.
    if (issue !== null) {
      try {
        host.closeIssue(repo, issue, `The rollout could not open its PR (${detail}). Closing this story; the next rollout opens a new one.`);
      } catch {
        // Best effort: the failure itself is already reported.
      }
    }
    return { repo, status: "failed", detail };
  } finally {
    if (dir) host.cleanup(dir);
  }
}

/**
 * Rolls out to every target, one owner at a time through `hostFor(token)` with that owner's token.
 * An owner with no token gets a "skipped" row per repository, naming the secret to add, and a warning.
 * Returns one result per target, in target order.
 */
export function rolloutAll(targets, { version, env = {}, hostFor, dryRun = false, warn = (line) => console.warn(line) }) {
  const results = new Map();
  for (const { owner, repos, token, name } of planOwners(targets, env)) {
    if (!token) {
      warn(`::warning::No ${name} secret, so the rollout skipped ${owner}: ${repos.join(", ")}.`);
      for (const repo of repos) results.set(repo, { repo, status: "skipped", detail: `no ${name} secret; add it to roll out here` });
      continue;
    }
    const host = hostFor(token);
    for (const repo of repos) results.set(repo, rolloutRepo(repo, { version, host, dryRun }));
  }
  return targets.map((repo) => results.get(repo));
}

/** The real host: gh for the GitHub API, git for the clone and push, both with `token` (one owner's). */
export function githubHost(token) {
  // git pushes through gh's credential helper, which reads GH_TOKEN, so the clone and push use this token too.
  const env = { ...process.env, GH_TOKEN: token };
  const gh = (...args) => execFileSync("gh", args, { env, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();
  const ghJson = (...args) => JSON.parse(gh(...args));
  const git = (cwd, ...args) => execFileSync("git", args, { cwd, env, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();
  let keys;
  return {
    /** Project keys at GemsForge/.github `v1` (read once per run); {} when unreadable or absent. */
    projectKeys() {
      if (keys) return keys;
      try {
        keys = parseKeys(contentText(ghJson("api", `repos/${KEYS_SOURCE.repo}/contents/${KEYS_SOURCE.path}?ref=${KEYS_SOURCE.ref}`)));
      } catch {
        keys = {};
      }
      return keys;
    },
    baseBranch(repo) {
      try {
        gh("api", `repos/${repo}/branches/staging`, "--jq", ".name");
        return "staging";
      } catch {
        return gh("api", `repos/${repo}`, "--jq", ".default_branch");
      }
    },
    openRolloutPrs(repo) {
      return ghJson("api", `repos/${repo}/pulls?state=open&per_page=100`, "--jq", '[.[] | select(.title | contains("install shared agent rules")) | {number, title, url: .html_url}]');
    },
    checkout(repo, base) {
      const dir = mkdtempSync(join(tmpdir(), "gf-rollout-"));
      git(dir, "clone", "--quiet", "--depth", "1", "--branch", base, `https://github.com/${repo}.git`, ".");
      return dir;
    },
    createIssue(repo, issueTitle, body) {
      const number = Number(gh("api", `repos/${repo}/issues`, "-f", `title=${issueTitle}`, "-f", `body=${body}`, "--jq", ".number"));
      try {
        gh("api", "-X", "POST", `repos/${repo}/issues/${number}/assignees`, "-f", "assignees[]=GemsForge", "--silent");
      } catch {
        // Best effort: the story is still valid without an assignee.
      }
      return number;
    },
    addLabels(repo, number, labels) {
      gh("api", "-X", "POST", `repos/${repo}/issues/${number}/labels`, ...labels.flatMap((l) => ["-f", `labels[]=${l}`]), "--silent");
    },
    /** The number of the open milestone with this exact title, or null. */
    milestoneNumber(repo, milestoneTitle) {
      return ghJson("api", `repos/${repo}/milestones?state=open&per_page=100`).find((m) => m.title === milestoneTitle)?.number ?? null;
    },
    /** Issues and PRs share this endpoint. */
    setMilestone(repo, number, milestone) {
      gh("api", "-X", "PATCH", `repos/${repo}/issues/${number}`, "-F", `milestone=${milestone}`, "--silent");
    },
    setIssueTitle(repo, issue, issueTitle) {
      gh("api", "-X", "PATCH", `repos/${repo}/issues/${issue}`, "-f", `title=${issueTitle}`, "--silent");
    },
    hasChanges(dir) {
      git(dir, "add", "-A");
      return git(dir, "status", "--porcelain") !== "";
    },
    commitAndPush(dir, branch, message) {
      git(dir, "checkout", "--quiet", "-b", branch);
      git(dir, "add", "-A");
      git(dir, "-c", `user.name=${COMMITTER.name}`, "-c", `user.email=${COMMITTER.email}`, "commit", "--quiet", "-m", message);
      git(dir, "push", "--quiet", "origin", branch);
    },
    closeIssue(repo, issue, comment) {
      gh("api", `repos/${repo}/issues/${issue}/comments`, "-f", `body=${comment}`, "--silent");
      gh("api", "-X", "PATCH", `repos/${repo}/issues/${issue}`, "-f", "state=closed", "-f", "state_reason=not_planned", "--silent");
    },
    createPr(repo, { title: prTitle, head, base, body }) {
      return gh("api", `repos/${repo}/pulls`, "-f", `title=${prTitle}`, "-f", `head=${head}`, "-f", `base=${base}`, "-f", `body=${body}`, "--jq", ".html_url");
    },
    cleanup(dir) {
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** One summary line per repository, as Markdown. */
export const summary = (version, results) =>
  [`### Shared agent rules ${version}`, "", "| Repository | Result | Detail |", "|---|---|---|", ...results.map((r) => `| ${r.repo} | ${r.status} | ${r.detail} |`)].join("\n");

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
  const all = readTargets();
  if (only && !all.includes(only)) {
    console.error(`${only} is not in agents/rollout-targets.json (names are case-sensitive). Nothing was changed.`);
    process.exit(2);
  }
  const targets = all.filter((repo) => !only || repo === only);
  // Judged over every target, so `--only` on an owner without a token reports it as skipped, as a full run does.
  const anyToken = planOwners(all, process.env).find((o) => o.token)?.token;
  if (!anyToken) {
    console.error(`No rollout token is set. In GitHub Actions, save RULES_ROLLOUT_TOKEN for GemsForge and RULES_ROLLOUT_TOKEN_<OWNER> for other owners (see README). Nothing was changed.`);
    process.exit(2);
  }
  // Points git at gh's credential helper; each git call then authenticates with its own GH_TOKEN.
  execFileSync("gh", ["auth", "setup-git"], { env: { ...process.env, GH_TOKEN: anyToken }, stdio: "inherit" });
  const { version } = readBlock(platformRoot);
  const results = rolloutAll(targets, { version, env: process.env, hostFor: githubHost, dryRun });
  const text = summary(version, results);
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  process.exit(results.some((r) => r.status === "failed") ? 1 : 0);
}
