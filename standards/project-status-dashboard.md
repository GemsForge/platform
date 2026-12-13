# Project status dashboard standard

**The short answer:** Use one dashboard layout for every project. Configure its sources, not its structure. Keep business-wide cards on Studio Overview.

## 1. Areas in order

**Rules: order, sources, and warnings**

| Area | Pass when it shows | Source and how it is checked | Warn when |
| --- | --- | --- | --- |
| 1. Header | Logo, one-line short answer, scope, and snapshot time in ET | Project config and latest successful snapshot | Data is stale or only partly refreshed |
| 2. Results at a glance | Waiting on you, open PRs, merged in the last 7 days, and open stories; merged per day by repo on a common scale with a table view; area, status, next step table | Configured GitHub repositories, project board, and owner-action rules | A source or page is incomplete; never show a partial total as complete |
| 3. UI library completeness | Stories done, components built, packages published, products using them, and what's left | Issue board, component catalog, package registry, and consumer evidence; UI library only | Publication, consumption, or remaining scope is unverified |
| 4. Stale work | Open stories idle 14+ days by repo, grouped as “looks finished” or “not started” | Last meaningful activity, linked PRs, and board state; show the evidence for the grouping | Issue evidence conflicts or status cannot be verified |
| 5. Needs you | Owner-only actions with what to do and why | Explicit decision requests, release reviews, and owner-only blockers | Action has a deadline or blocks delivery |
| 6. Release lanes | Staging, release PR, and master per repo | GitHub refs and PRs, checks, and deployment evidence; only where both branches exist | Checks fail, staging and candidate differ, or deployment is unverified |
| 7. In progress | Active stories and their next step | Configured board and linked branch or PR | A blocker or stale status needs attention |
| 8. Recently finished | Work completed in the last 2 days | Closed stories and merged PRs, linked and deduplicated | Merge, deploy, or acceptance is unclear; label them separately |
| 9. Where it runs | Each site or API, last deploy, errors in 24 h, and up/down | Configured Cloudflare projects, telemetry, and health checks | Down, errors, stale telemetry, or unknown health |
| 10. Planned next | Future stories in the recorded backlog order | Configured backlog or project board | A dependency or decision makes an item not ready |
| 11. Footer | Label key, data sources, and how to refresh | Project config and dashboard refresh instructions | A source is unavailable or the last successful refresh is stale |

## 2. Project essentials and Overview

**Rules: project-specific essentials**

| Value | Meaning and calculation | Source and refresh | Owner check |
| --- | --- | --- | --- |
| Goals | Progress on the complete issue-only milestone; next step; Stalled after 14 days without meaningful movement | Notion goal and GitHub milestones on their source refreshes | Show missing progress as unknown; never write back partial or stale figures |
| Hours | Project hours this week (Monday start, ET) and last 30 days; label estimates | Time Log rows scoped to the configured label on the Google refresh | Keep estimated and hand-logged time distinct; no implied zero for a missing source |
| Site health | Last deploy, up/down, and errors over 24 hours per project site | Cloudflare and the corresponding health check on refresh | Distinguish unknown or stale from down |
| Tasks due | Overdue and due this week, with a linked list | Configured Notion tasks and issue sources on refresh; count before capping the visible list | Check counts against all source pages |
| Recap status | Latest relevant recap, summary, date and days since sent | Configured sent-recap source on refresh | Don't treat internal or test mail as client correspondence |

**Overview only:** Calendar, recent Drive files, recent Notion pages, leads, all-site health, and work folders stay on Studio Overview. Preserve the business activity chart. Show one summary row per project and aggregate all owner-only actions here.

## 3. Configuration and visual rules

**Rules: implementation checks**

| Rule | Pass when | How it's checked |
| --- | --- | --- |
| Shared layout | Projects reuse card components and area order; routes can be bookmarked | Add a project using config only; verify URLs and mobile tab scrolling |
| Config | Each project specifies GitHub repos, Cloudflare projects, Notion goal page and task database, Time Log label, and optional-section flags | Validate scope and only read configured sources |
| Source states | Missing source hides its card; configured but unreadable data warns; zero requires a complete successful read | Exercise absent, failed, empty, and partial responses |
| Branding | Use GemsForge tokens, Georgia headings, Verdana body, a white logo tile, and sparing bold; statuses, times and numbers use the dashboard kit in the `gemsforge-visuals` skill (`references/dashboards.md`, #105) | Compare desktop and phone in light and dark; body is not Comfortaa; every status has an icon, a word and a key |
| Contrast | Both themes meet contrast requirements; yellow Needs you cards keep dark text on light yellow | Run axe and check real text contrast in both themes |
| Labels | Use Current, In progress, and Future only as work-lane labels | Check legends and headings; Stalled is a warning, not a lane |

**Source-to-card flow**

```mermaid
%%{init: {"theme":"base","themeVariables":{"primaryColor":"#e3ede4","primaryTextColor":"#1f2a22","primaryBorderColor":"#365e3c","lineColor":"#365e3c"}}}%%
flowchart LR
  A[Project config] --> B[Read configured sources]
  B --> C{Complete and current?}
  C -->|Yes| D[Shared project cards]
  C -->|No| E[Warn on unavailable data]
  D --> F[Overview summaries and owner actions]
```

**Caption:** Read only configured sources. Hide unconfigured cards; warn on configured sources that cannot be read reliably.

## 4. Example

**Example:** Aura Logbook uses the shared layout and its own GitHub repository. Other source bindings below are optional and left unset until verified; no IDs or names are assumed for them.

```yaml
id: aura-logbook
name: Aura Logbook
githubRepos:
  - GemsForge/aura-logbook-api
cloudflareProjects: []
notionGoalPage: null
notionTaskDatabase: null
timeLogLabel: null
optionalSections:
  uiLibraryCompleteness: false
  releaseLanes: true
```

**Passing case:** Aura shows release lanes using its branching setup. An unbound Time Log card is hidden; a successfully loaded list of zero open PRs can show 0. If a page of GitHub results fails, the totals are flagged, not reduced to the records that happened to load.

## 5. Decisions and next steps

- **Decided, December 13, 2026:** Keep a single status structure and vary the data by project. See the [owner's dashboard standard story](https://github.com/GemsForge/platform/issues/101).
- **Next steps:** Apply the standard in the [Studio project tabs story](https://github.com/GemsForge/professional-portfolio/issues/364). Check the project-only and Overview-only split before review.
