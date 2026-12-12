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
| `scripts/install.mjs` | The installer |
| `scripts/check-scannability.mjs` | Checks Markdown against `standards/scannability.md` (`node scripts/check-scannability.mjs <file.md>`) |
| `standards/` | Definition of done, testing, accessibility, security, Git and release, Cloudflare site lifecycle, tech stack profile, AI workspace, scannability |
| `decisions/` | Cross-project decision records |

## How a repository uses it

From a platform checkout (Node 20+, no dependencies):

```sh
node scripts/install.mjs ~/GitRepositories/<repo> --dry-run   # show what would change
node scripts/install.mjs ~/GitRepositories/<repo>             # write it
```

The installer writes the shared block into `AGENTS.md` (text outside the markers is kept), the roles into `.github/agents/`, the skills into `.claude/skills/` (Claude Code) and `.agents/skills/` (Codex), `attribution` off in `.claude/settings.json` (other keys kept), a `CLAUDE.md` that imports `AGENTS.md` (`@AGENTS.md`), and the `design/` skeleton when they're missing. A second run changes nothing. It never commits, pushes or changes repository settings: review the diff and open a PR on a story branch into `staging`.

Managed files say "Managed by GemsForge/platform". Put local facts in the `AGENTS.md` project section instead of editing them.

To change a shared rule, open a PR here, never in a product repository.

## How changes reach other repositories

Nothing here is read live. Merging a change in this repository changes no other repository and no running automation until it is carried there. Each path below has its own step:

| What changed | Where the live copy is | How the change gets there |
|---|---|---|
| Shared block, roles, skills (`agents/`, `skills/`) | Each repository's `AGENTS.md`, `.github/agents/`, `.claude/skills/` and `.agents/skills/`. Coding agents read these local copies, never this repository | Run `scripts/install.mjs` against each repository and merge the PR it produces there. Until then that repository keeps the old copy |
| Policy workflows (branch, label, commit, issue sync) | [GemsForge/.github](https://github.com/GemsForge/.github), not here. Each repository's caller workflows run them from the moving `@v1` tag | Release in GemsForge/.github and move `v1` to the new release. Callers pick it up on their next run with no change in the repository |
| Automations (`agents/automations/`) | The Scrum Master and the work recap hold only a short loader prompt that reads their files here from `staging` on every run | Merging into `staging` is enough; the next run reads it. Only a change to the loader text itself is applied to the scheduled task (see each automation's "The scheduled task's prompt" section) |
| Account skills (`gemsforge-email`, `gemsforge-studio` and the other business skills) | Saved in the owner's Claude account, not in any repository | Propose the change as a skill update for the owner to save |

The `AGENTS.md` line "Source of truth: GemsForge/platform" tells an agent where updates come from; it does not make the agent check for them. So a change is done only when it has reached its live copy: say which copies were updated, and which were not, in the PR or the delivery report.

## Related engine repositories

- [GemsForge/.github](https://github.com/GemsForge/.github): reusable workflows that enforce branch, label and commit policy.
- [GemsForge/ui](https://github.com/GemsForge/ui): tokens, themes and components.
- [GemsForge/repo-template](https://github.com/GemsForge/repo-template): the starting point for new repositories.

## Repository conventions

Branches `<type>/<issue>-<description>`; commit subjects and PR titles `type(scope): #issue imperative description`. The workflows in `.github/workflows/` are callers for GemsForge/.github; don't edit them here.
