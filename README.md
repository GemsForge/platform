# GemsForge platform

The playbook for every GemsForge repository: how work is done, by people and by any AI agent. Decided in [decisions/0001](decisions/0001-dev-engine-ownership.md).

| Folder | What it holds |
|---|---|
| `agents/AGENTS-block.md` | The shared block every repository's `AGENTS.md` carries between `gemsforge:agents-block` markers |
| `agents/roles/` | The two agent roles: Builder and Reviewer (the third role is the owner; `decisions/0004`) |
| `agents/automations/` | Shared automations: the Scrum Master and the work recap |
| `skills/` | Provider-neutral skills: `design-brief`, `refine-story`, `setup-repo-board`, `verify-ui` (screenshots, axe and a demo video), `visuals` (brand diagrams and visual assets), `workspace-doctor` (read-only audit of a computer by slot), `new-skill` (turns a repeated task into a skill), `promote-database` (database changes DEV → FIT → PROD with a rehearsal, backup and preview), `apps-script-release` (script releases for any Google file through git and clasp, test copy first), `session-wrap` (end-of-session recap, personal computer only), `keychain-tokens` (saves, creates, applies, runs with and deletes API tokens through the macOS Keychain without showing them), `promo` (feature promo graphics; the source of the desktop upload) |
| `templates/design/` | The design brief template and design prompt |
| `templates/project/` | `STACK.md`, the tech stack profile a project fills before building |
| `clients/kit/` | The client AI kit (#144): a client's own Codex rules, 10 job skills, a filing system for a personal, business or both workspace, the Windows and Mac setup scripts and installers, and its guide. Client-safe: no GemsForge-internal rules, no client details. Copied for a client, never installed by `install.mjs` |
| `clients/plugin/` | The client plugin, "My AI Kit extras" (#245): skills a client adds in Codex after the kit, starting with `make-a-template`, and her guide to adding and updating it. Its marketplace file is `.agents/plugins/marketplace.json` at the top of this repository. Client-safe like the kit; a skill lives in the kit or here, never both |
| `scripts/install.mjs` | The installer |
| `scripts/workspace-sync.mjs` | Installs the skills at user level on a computer, by machine profile (#200); `--schedule hourly` runs it every hour on a Mac (#298) |
| `scripts/workspace-sync-schedule.mjs` | The hourly job: writes and loads the launchd plist, pulls `staging` and syncs on each run, and logs one line (#298) |
| `profiles/` | Machine profiles: which skill layers each computer gets (`personal`, `work`) |
| `scripts/hooks/guard.mjs` | The guard hook: stops a commit or push to `staging`, `master` or `main`, AI attribution in commits and PRs, committing secrets files, and deleting the home folder, Drive, tool folders or a repository as a whole, in Claude Code and Codex. workspace-sync installs it on every computer |
| `scripts/hooks/rules-used.mjs` | The Claude Code hook that logs the role files, skills and standards an agent loads, and prints the `Rules used:` line (`decisions/0010`) |
| `scripts/check-scannability.mjs` | Checks Markdown against `standards/scannability.md` (`node scripts/check-scannability.mjs <file.md>`) |
| `standards/` | Definition of done, testing, accessibility, security, Git and release, Cloudflare site lifecycle, tech stack profile, AI workspace, scannability, project notebook, and the [schema dictionary](standards/schemas/README.md) for named outputs such as a recap |
| `decisions/` | Cross-project decision records |

## How a repository uses it

From a platform checkout (Node 20+, no dependencies):

```sh
node scripts/install.mjs ~/GitRepositories/<repo> --dry-run   # show what would change
node scripts/install.mjs ~/GitRepositories/<repo>             # write it
```

**What the installer writes:**
- **Shared block:** into `AGENTS.md`; text outside the markers is kept.
- **Roles and skills:** roles into `.github/agents/`, skills into `.claude/skills/` (Claude Code) and `.agents/skills/` (Codex).
- **Claude Code settings:** `attribution` off and the "Rules used" `PostToolUse` hook in `.claude/settings.json` (other keys and hooks kept), with the hook script in `.claude/hooks/rules-used.mjs` (`decisions/0010`).
- **Codex hooks:** the same hook for Codex in `.codex/hooks.json`, on shell calls with `--agent Codex` (#138). Codex runs it only after the owner trusts the repository's hooks (run `codex` in the repository's folder, or use `/hooks`). The command carries the script's SHA-256, so a changed script isn't run until the owner approves the hook again (#152).
- **Pointers and skeleton:** a `CLAUDE.md` that imports `AGENTS.md` (`@AGENTS.md`), and the `design/` skeleton when they're missing.

**Safe to rerun:** a second run changes nothing. It never commits, pushes or changes repository settings: review the diff and open a PR on a story branch into `staging`.

Managed files say "Managed by GemsForge/platform". Put local facts in the `AGENTS.md` project section instead of editing them.

To change a shared rule, open a PR here, never in a product repository.

## How a computer gets the skills

**What it does:** `scripts/workspace-sync.mjs` installs the skills into `~/.claude/skills` (Claude Code) and `~/.agents/skills` (Codex) on this computer, so both tools read one copy (#200, slot 11 in `standards/ai-workspace.md`).

```sh
node scripts/workspace-sync.mjs --profile personal           # first run: list what's missing or out of date
node scripts/workspace-sync.mjs --profile personal --write   # install, and save the profile in ~/.gemsforge/machine.json
node scripts/workspace-sync.mjs                              # later runs read the saved profile
```

**Layers:**

| Layer | What it holds | `personal` | `work` |
|---|---|---|---|
| `core` | The workspace tools themselves | Yes | Yes |
| `general` | Brand-free skills | Yes | Yes |
| `engine` | GemsForge repository workflow (`refine-story`, `verify-ui`, …) | Yes | No |
| `brand` | `gemsforge-*` skills and anything personal | Yes | No |

- **Where a skill says its layer:** `metadata: layer: <name>` in its `SKILL.md` front matter. No layer means `brand`, so a new skill stays off the work computer until it says otherwise.
- **Safe by default:** a dry run unless `--write`. A same-named skill you made yourself is reported as `yours` and left alone unless `--force`. `--prune` removes only managed copies the profile no longer includes.
- **Machine-only skills:** put them in `~/.gemsforge/local-skills/<name>/`. They install on that computer only and never enter a repository.

- **Removed skills:** a managed copy whose source is gone shows as `retired`; `--prune` removes it.
- **Skills a plugin already ships:** a skill whose front matter names its plugin copy (`metadata: plugin: gemsforge/email`) shows as `via plugin` for a tool that loads that plugin, and isn't written there. An older copy beside the plugin is a `duplicate of plugin`; `--prune` removes it.
- **Desktop app plugins:** they count for `~/.claude/skills` too, so a terminal `claude` that doesn't load the app's plugins won't have those skills.
- **GemsForge plugin skills (#222, [decision 0017](decisions/0017-plugin-single-source.md)):** the AI Workspace Kit plugin (`ai-workspace-kit`, called `gemsforge` until 21 Dec 2026, #306, and `gemsforge-ai-kit` until 22 Dec 2026, #320) is the single source for Claude and Codex. A tool with the plugin enabled keeps its copy (`via plugin`); an older synced copy is a `duplicate of plugin`, which `--prune` removes. A Codex without the plugin gets the `PLUGIN_SKILLS` (all `brand`) copied from a gemsforge-plugin checkout into `~/.agents/skills`.
- **Plugin checkout:** `~/.gemsforge/gemsforge-plugin`, or `--plugin-root <folder>` once (checked, then saved in `~/.gemsforge/machine.json`). With no checkout, those skills are reported and their copies kept; the work profile prunes them. A skill folder holding a link is skipped.
- **Guard hook:** every profile gets `scripts/hooks/guard.mjs` as `~/.gemsforge/hooks/guard.mjs`, run before shell calls by `~/.claude/settings.json` and `~/.codex/hooks.json`. Your other settings and hooks are kept. Codex runs it only while it matches the copy sync installed, and may ask you to approve the hook once.
- **Boundary:** sync also adds the agent data boundary from `standards/security.md`: Claude Code ask rules for secret files and the guard on email and Drive sharing tools; in Codex a `gemsforge` sandbox profile and a publishing rules file. It replaces `sandbox_mode = "workspace-write"` in `~/.codex/config.toml` and says so. Any other mode, or none, is left alone and reported.
- **Your own addresses:** pass `--self-email you@example.com,…` (plain addresses; a typo stops sync and keeps the saved list) (or answer the question on `--write` in a terminal) so email only to you sends without asking. They're kept in `~/.gemsforge/machine.json`.

**Example:** on a new work laptop, `node scripts/workspace-sync.mjs --profile work` lists only `core` and `general` skills, such as the workspace tools from #201 and #202, and counts the rest as left out. No `gemsforge-*` skill appears. Adding `--write` installs the listed ones into both folders.

### Hourly sync on a Mac

**What it does:** `--schedule hourly` makes a macOS launchd job run workspace-sync by itself every hour (#298), so a skill or guard hook change merged into `staging` reaches this Mac without anyone running sync by hand.

```sh
node scripts/workspace-sync.mjs --schedule hourly   # write the job and load it (it also runs once now)
node scripts/workspace-sync.mjs --unschedule        # stop it and remove the job
launchctl print gui/$(id -u)/com.gemsforge.workspace-sync   # is it loaded?
tail ~/.gemsforge/logs/workspace-sync.log                 # one line per run
```

- **Before it:** save a profile first (`--profile personal --write`). The job uses the platform clone saved as `platform` in `~/.gemsforge/machine.json` when you schedule it (sync saves the folder it ran from), and keeps using that clone even if a later hand-run sync from another folder saves a different one.
- **The job:** `~/Library/LaunchAgents/com.gemsforge.workspace-sync.plist`, with `StartInterval` 3600 and `RunAtLoad`. Scheduling again replaces it. launchd's own output, such as a crash, goes to `~/Library/Logs/gemsforge-workspace-sync.log`.
- **Each run:** pulls `staging` into that clone, fast-forward only, then runs the pulled script's `--write` with the saved profile. It never prunes, resets, stashes or forces.
- **Left alone:** a clone with local changes (untracked files count), on another branch, or whose pull can't fast-forward or can't reach GitHub changes nothing; the log says which. Commit, move or discard the change yourself, and the next run catches up.
- **The Mac must be awake:** launchd skips the hours it sleeps through and runs once when it wakes. A Mac that's off gets the change at the next run after start-up.
- **Guard hook changes:** when a run installs a changed guard hook, Codex asks you to approve the hook once, the next time it starts. The log line says so.

**Each hourly run:**

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Comfortaa, Verdana, sans-serif","fontSize":"15px","background":"#ffffff","textColor":"#1f2a22","primaryColor":"#f4f4f2","primaryTextColor":"#1f2a22","primaryBorderColor":"#365e3c","secondaryColor":"#ffffff","secondaryTextColor":"#1f2a22","secondaryBorderColor":"#5f6b66","tertiaryColor":"#ffffff","tertiaryTextColor":"#1f2a22","tertiaryBorderColor":"#5f6b66","lineColor":"#365e3c","clusterBkg":"#ffffff","clusterBorder":"#5f6b66","titleColor":"#1f2a22","edgeLabelBackground":"#ffffff","nodeTextColor":"#1f2a22","cScale0":"#365e3c","cScaleLabel0":"#ffffff","cScale1":"#e3ede4","cScaleLabel1":"#1f2a22","cScale2":"#f4f4f2","cScaleLabel2":"#1f2a22","cScale3":"#e3ede4","cScaleLabel3":"#1f2a22","cScale4":"#f4f4f2","cScaleLabel4":"#1f2a22","cScale5":"#e3ede4","cScaleLabel5":"#1f2a22","cScale6":"#f4f4f2","cScaleLabel6":"#1f2a22","cScale7":"#e3ede4","cScaleLabel7":"#1f2a22","cScale8":"#f4f4f2","cScaleLabel8":"#1f2a22","cScale9":"#e3ede4","cScaleLabel9":"#1f2a22","cScale10":"#f4f4f2","cScaleLabel10":"#1f2a22","cScale11":"#e3ede4","cScaleLabel11":"#1f2a22","cScalePeer0":"#365e3c","cScalePeer1":"#365e3c","cScalePeer2":"#365e3c","cScalePeer3":"#365e3c","cScalePeer4":"#365e3c","cScalePeer5":"#365e3c","cScalePeer6":"#365e3c","cScalePeer7":"#365e3c","cScalePeer8":"#365e3c","cScalePeer9":"#365e3c","cScalePeer10":"#365e3c","cScalePeer11":"#365e3c","cScaleInv0":"#365e3c","cScaleInv1":"#365e3c","cScaleInv2":"#365e3c","cScaleInv3":"#365e3c","cScaleInv4":"#365e3c","cScaleInv5":"#365e3c","cScaleInv6":"#365e3c","cScaleInv7":"#365e3c","cScaleInv8":"#365e3c","cScaleInv9":"#365e3c","cScaleInv10":"#365e3c","cScaleInv11":"#365e3c"},"flowchart":{"curve":"linear","padding":14,"nodeSpacing":36,"rankSpacing":44,"htmlLabels":true,"wrappingWidth":300,"useMaxWidth":false},"themeCSS":".cluster-label, .cluster-label span, .titleText, .section text, b, strong { font-family: Georgia, 'Times New Roman', serif; } .cluster-label span { font-weight: 700; } .edgeLabel { color: #5f6b66; } .eventWrapper { filter: none; }","timeline":{"useMaxWidth":false,"padding":8}}}%%
flowchart TB
  A["<b>launchd starts the job</b><br/>every hour, and at load"]:::key --> B{"<b>Clone clean and on staging?</b>"}
  B -- no --> L["<b>Log the reason</b><br/>nothing changed"]
  B -- yes --> C{"<b>Pull fast-forwards?</b>"}
  C -- no --> L
  C -- yes --> D["<b>Run the pulled sync</b><br/>--write, saved profile"]
  D --> E["<b>Log what changed</b><br/>or current"]:::done
  classDef key fill:#365e3c,stroke:#365e3c,color:#ffffff,font-weight:bold
  classDef done fill:#e3ede4,stroke:#365e3c,color:#1f2a22
```

**Caption:** a run that can't pull cleanly changes nothing and logs why; the next hour tries again.

**Example:** after a skill PR merges, the log on a synthetic Mac reads:

```text
2026-12-21T09:00:04.512Z 5912b45..b421bd3 updated keychain-tokens, guard script (Codex asks once to approve the changed guard hook)
2026-12-21T10:00:03.877Z b421bd3 current
2026-12-21T11:00:02.104Z b421bd3 skipped: ~/.gemsforge/platform has 1 local change; nothing changed
```

### Automatic rollout

**What it does:** `scripts/rollout.mjs` (run by `.github/workflows/rollout-agent-rules.yml`) does the install above for every repository in `agents/rollout-targets.json`. It skips a repository that is already current or already has an open PR for this version, and lists each result in the run summary.

**Story metadata:** each install story and PR gets the `chore` and `infrastructure` labels and the repository's own open `Platform & tooling` milestone (#117). A repository without that milestone still gets its PR; its summary row says none was set.

**Tokens:** a fine-grained token covers one owner, so each owner has its own Actions secret: a token with Contents, Issues and Pull requests write on that owner's target repositories.

| Owner | Secret |
|---|---|
| GemsForge | `RULES_ROLLOUT_TOKEN` |
| GemsForge-LLC (apps-script, tax-client-platform) | `RULES_ROLLOUT_TOKEN_GEMSFORGE_LLC` |

- **Missing secret:** that owner's repositories show as `skipped` in the run summary, naming the secret to add; the other owners still roll out. With no secret at all, the run stops and changes nothing.
- **New owner:** add `RULES_ROLLOUT_TOKEN_<OWNER>` (upper-case, other characters as `_`) as a secret and pass it in `.github/workflows/rollout-agent-rules.yml`.
- **New repository:** add it to the target list through a PR, and give its owner's token access to it.
- **Example:** with only `RULES_ROLLOUT_TOKEN` set, GemsForge/ui gets its install PR and GemsForge-LLC/apps-script shows `skipped` with `no RULES_ROLLOUT_TOKEN_GEMSFORGE_LLC secret`.

## How changes reach other repositories

Nothing here is read live. Merging a change in this repository changes no other repository and no running automation until it is carried there. Each path below has its own step:

| What changed | Where the live copy is | How the change gets there |
|---|---|---|
| Shared block, roles, skills (`agents/`, `skills/`) | Each repository's `AGENTS.md`, `.github/agents/`, `.claude/skills/`, `.agents/skills/` and `.claude/hooks/`. Coding agents read these local copies, never this repository | Automatic: when a merge into `staging` changes the version in `agents/AGENTS-block.md`, the "Roll out shared agent rules" workflow runs `scripts/rollout.mjs`, which opens a story and an install PR in every repository in `agents/rollout-targets.json`. Those PRs merge through the usual Reviewer and Builder flow; until then a repository keeps the old copy. So **bump the block version** with any shared change that should roll out |
| Policy workflows (branch, label, commit, issue sync) | [GemsForge/.github](https://github.com/GemsForge/.github), not here. Each repository's caller workflows run them from the moving `@v1` tag | Release in GemsForge/.github and move `v1` to the new release. Callers pick it up on their next run with no change in the repository |
| Automations (`agents/automations/`) | The Scrum Master and the work recap hold only a short loader prompt that reads their files here from `staging` on every run | Merging into `staging` is enough; the next run reads it. Only a change to the loader text itself is applied to the scheduled task (see each automation's "The scheduled task's prompt" section) |
| Business skills (`studio`, `email` and the others in AI Workspace Kit) | The owner's Claude account and Codex, installed from [GemsForge/gemsforge-plugin](https://github.com/GemsForge/gemsforge-plugin) | Merge there; a computer picks it up when the plugin updates |

The `AGENTS.md` line "Source of truth: GemsForge/platform" tells an agent where updates come from; it does not make the agent check for them. So a change is done only when it has reached its live copy: say which copies were updated, and which were not, in the PR or the delivery report.

## Related engine repositories

- [GemsForge/.github](https://github.com/GemsForge/.github): reusable workflows that enforce branch, label and commit policy.
- [GemsForge/ui](https://github.com/GemsForge/ui): tokens, themes and components.
- [GemsForge/repo-template](https://github.com/GemsForge/repo-template): the starting point for new repositories.

## Repository conventions

Branches `<type>/<KEY>-<issue>-<description>`; commit subjects and PR titles `type(scope): KEY-issue imperative description`. See [project keys](standards/project-keys.md) for the transition window and examples. The workflows in `.github/workflows/` are callers for GemsForge/.github; don't edit them here.
