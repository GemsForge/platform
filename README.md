# GemsForge platform

The playbook for every GemsForge repository: how work is done, by people and by any AI agent. Decided in [decisions/0001](decisions/0001-dev-engine-ownership.md).

| Folder | What it holds |
|---|---|
| `agents/AGENTS-block.md` | The shared block every repository's `AGENTS.md` carries between `gemsforge:agents-block` markers |
| `agents/roles/` | One definition per agent role: Business Analyst, Scrum Master, GitHub Steward, Developer, UX Designer, QA Engineer |
| `agents/automations/` | Shared automations, such as the Scrum Master |
| `standards/` | Definition of done, testing, accessibility, security, Git and release |
| `decisions/` | Cross-project decision records |

## How a repository uses it

1. Copy `agents/AGENTS-block.md` into the repository's `AGENTS.md`, between the markers, above the repository's own project section. Until the installer exists (platform #3), copy it by hand and keep the version in the start marker.
2. Copy the roles it uses into `.github/agents/`. Keep them unchanged; put local facts in the project section instead.
3. `CLAUDE.md`, if present, contains only: `See AGENTS.md.`

To change a shared rule, open a PR here, never in a product repository.

## Related engine repositories

- [GemsForge/.github](https://github.com/GemsForge/.github): reusable workflows that enforce branch, label and commit policy.
- [GemsForge/ui](https://github.com/GemsForge/ui): tokens, themes and components.
- [GemsForge/repo-template](https://github.com/GemsForge/repo-template): the starting point for new repositories.

## Repository conventions

Branches `<type>/<issue>-<description>`; commit subjects and PR titles `type(scope): #issue imperative description`. The workflows in `.github/workflows/` are callers for GemsForge/.github; don't edit them here.
