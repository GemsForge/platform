# GemsForge platform

The playbook for every GemsForge repository: how work is done, by people and by any AI agent. Decided in [decisions/0001](decisions/0001-dev-engine-ownership.md).

| Folder | What it holds |
|---|---|
| `agents/AGENTS-block.md` | The shared block every repository's `AGENTS.md` carries between `gemsforge:agents-block` markers |
| `agents/roles/` | The two agent roles: Builder and Reviewer (the third role is the owner; `decisions/0004`) |
| `agents/automations/` | Shared automations: the Scrum Master and the work recap |
| `skills/` | Provider-neutral skills: `design-brief`, `refine-story`, `setup-repo-board`, `verify-ui` (screenshots, axe and a demo video), `gemsforge-visuals` (brand diagrams and visual assets) |
| `templates/design/` | The design brief template and design prompt |
| `templates/project/` | `STACK.md`, the tech stack profile a project fills before building |
| `clients/kit/` | The client AI kit (#144): a client's own Codex rules, 7 job skills, the Windows setup script `Setup-MyAI.ps1` and its guide. Client-safe: no GemsForge-internal rules, no client details. Copied for a client, never installed by `install.mjs` |
| `scripts/install.mjs` | The installer |
| `scripts/hooks/rules-used.mjs` | The Claude Code hook that logs the role files, skills and standards an agent loads, and prints the `Rules used:` line (`decisions/0010`) |
| `scripts/check-scannability.mjs` | Checks Markdown against `standards/scannability.md` (`node scripts/check-scannability.mjs <file.md>`) |
| `standards/` | Definition of done, testing, accessibility, security, Git and release, Cloudflare site lifecycle, tech stack profile, AI workspace, scannability, project notebook |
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

### Automatic rollout

`scripts/rollout.mjs` (run by `.github/workflows/rollout-agent-rules.yml`) does the install above for every repository in `agents/rollout-targets.json`. It skips a repository that is already current or already has an open PR for this version, and lists each result in the run summary. It needs the `RULES_ROLLOUT_TOKEN` Actions secret: a fine-grained token with Contents, Issues and Pull requests write on every target repository. A fine-grained token covers one owner, so the targets are GemsForge repositories only; GemsForge-LLC repositories such as tax-client-platform are left out until a second token is supported. Without the secret the run stops and changes nothing. To add a repository, add it to the target list through a PR.

## How changes reach other repositories

Nothing here is read live. Merging a change in this repository changes no other repository and no running automation until it is carried there. Each path below has its own step:

| What changed | Where the live copy is | How the change gets there |
|---|---|---|
| Shared block, roles, skills (`agents/`, `skills/`) | Each repository's `AGENTS.md`, `.github/agents/`, `.claude/skills/`, `.agents/skills/` and `.claude/hooks/`. Coding agents read these local copies, never this repository | Automatic: when a merge into `staging` changes the version in `agents/AGENTS-block.md`, the "Roll out shared agent rules" workflow runs `scripts/rollout.mjs`, which opens a story and an install PR in every repository in `agents/rollout-targets.json`. Those PRs merge through the usual Reviewer and Builder flow; until then a repository keeps the old copy. So **bump the block version** with any shared change that should roll out |
| Policy workflows (branch, label, commit, issue sync) | [GemsForge/.github](https://github.com/GemsForge/.github), not here. Each repository's caller workflows run them from the moving `@v1` tag | Release in GemsForge/.github and move `v1` to the new release. Callers pick it up on their next run with no change in the repository |
| Automations (`agents/automations/`) | The Scrum Master and the work recap hold only a short loader prompt that reads their files here from `staging` on every run | Merging into `staging` is enough; the next run reads it. Only a change to the loader text itself is applied to the scheduled task (see each automation's "The scheduled task's prompt" section) |
| Account skills (`gemsforge-email`, `gemsforge-studio` and the other business skills) | Saved in the owner's Claude account, not in any repository | Propose the change as a skill update for the owner to save |

The `AGENTS.md` line "Source of truth: GemsForge/platform" tells an agent where updates come from; it does not make the agent check for them. So a change is done only when it has reached its live copy: say which copies were updated, and which were not, in the PR or the delivery report.

## Related engine repositories

- [GemsForge/.github](https://github.com/GemsForge/.github): reusable workflows that enforce branch, label and commit policy.
- [GemsForge/ui](https://github.com/GemsForge/ui): tokens, themes and components.
- [GemsForge/repo-template](https://github.com/GemsForge/repo-template): the starting point for new repositories.

## Repository conventions

Branches `<type>/<KEY>-<issue>-<description>`; commit subjects and PR titles `type(scope): KEY-issue imperative description`. See [project keys](standards/project-keys.md) for the transition window and examples. The workflows in `.github/workflows/` are callers for GemsForge/.github; don't edit them here.
