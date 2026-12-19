/**
 * Project keys (standards/project-keys.md, decision 0014) for scripts that write story titles and
 * branch names. The machine copy of the keys is `keys` in GemsForge/.github `scripts/commit-policy.json`.
 *
 * Scripts read that file at the `v1` tag, the version every repository's policy checks run. Keys
 * are used only when `v1` has them: before `v1` moves, those checks still require `#<issue>`, so a
 * keyed title would fail them. Example: with `{ "GemsForge/professional-portfolio": "PORT" }` at
 * `v1`, issue 399 there is titled `PORT-399` and branched `chore/PORT-399-…`; without it, `#399`
 * and `chore/399-…`.
 */

/** Where the keys live, and the policy version the repositories enforce. */
export const KEYS_SOURCE = { repo: "GemsForge/.github", path: "scripts/commit-policy.json", ref: "v1" };

/** The `keys` map from commit-policy.json text, or {} when it has none or doesn't parse. */
export function parseKeys(text) {
  try {
    const keys = JSON.parse(String(text ?? "")).keys;
    if (!keys || typeof keys !== "object" || Array.isArray(keys)) return {};
    return Object.fromEntries(Object.entries(keys).filter(([repo, key]) => /^[^/\s]+\/[^/\s]+$/.test(repo) && /^[A-Z]{4,5}$/.test(String(key))));
  } catch {
    return {};
  }
}

/** A repository's key, matched case-insensitively, or "" when it has none. */
export function keyFor(repo, keys = {}) {
  const wanted = String(repo ?? "").toLowerCase();
  return Object.entries(keys).find(([name]) => name.toLowerCase() === wanted)?.[1] ?? "";
}

/** The story reference in titles and commits: `PORT-399`, or `#399` with no key. */
export const titleRef = (issue, key = "") => (key ? `${key}-${issue}` : `#${issue}`);

/** The story reference in branch names: `PORT-399`, or `399` with no key. */
export const branchRef = (issue, key = "") => (key ? `${key}-${issue}` : `${issue}`);

/** Decodes a GitHub contents API answer ({ content, encoding: "base64" }) into text. */
export const contentText = (answer) => (answer?.encoding === "base64" ? Buffer.from(String(answer.content ?? ""), "base64").toString("utf8") : String(answer?.content ?? ""));
