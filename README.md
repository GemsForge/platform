# GemsForge platform

The playbook for every GemsForge repository: how work is done, by people and by any AI agent. Decided in [decisions/0001](decisions/0001-dev-engine-ownership.md).

| Folder | What it holds |
|---|---|
| `agents/AGENTS-block.md` | The shared block every repository's `AGENTS.md` carries between `gemsforge:agents-block` markers |
| `agents/roles/` | One definition per agent role: Business Analyst, Scrum Master, GitHub Steward, Developer, UX Designer, QA Engineer |
| `agents/automations/` | Shared automations: the Scrum Master and the work recap |
| `skills/` | Provider-neutral skills: `design-brief`, `refine-story`, `setup-repo-board`, `verify-ui` |
| `templates/design/` | The design brief template and design prompt |
| `templates/project/` | `STACK.md`, the tech stack profile a project fills before building |
| `scripts/install.mjs` | The installer |
| `standards/` | Definition of done, testing, accessibility, security, Git and release, Cloudflare site lifecycle, tech stack profile |
| `decisions/` | Cross-project decision records |

## How a repository uses it

From a platform checkout (Node 20+, no dependencies):

```sh
node scripts/install.mjs ~/GitRepositories/<repo> --dry-run   # show what would change
node scripts/install.mjs ~/GitRepositories/<repo>             # write it
```

The installer writes the shared block into `AGENTS.md` (text outside the markers is kept), the roles into `.github/agents/`, the skills into `.claude/skills/`, `attribution` off in `.claude/settings.json` (other keys kept), and a `CLAUDE.md` pointer and `design/` skeleton when they're missing. A second run changes nothing. It never commits, pushes or changes repository settings: review the diff and open a PR on a story branch into `staging`.

Managed files say "Managed by GemsForge/platform". Put local facts in the `AGENTS.md` project section instead of editing them.

To change a shared rule, open a PR here, never in a product repository.

## Related engine repositories

- [GemsForge/.github](https://github.com/GemsForge/.github): reusable workflows that enforce branch, label and commit policy.
- [GemsForge/ui](https://github.com/GemsForge/ui): tokens, themes and components.
- [GemsForge/repo-template](https://github.com/GemsForge/repo-template): the starting point for new repositories.

## Repository conventions

Branches `<type>/<issue>-<description>`; commit subjects and PR titles `type(scope): #issue imperative description`. The workflows in `.github/workflows/` are callers for GemsForge/.github; don't edit them here.
