# Tech stack profile

Every GemsForge project describes its stack with the same categories, in the same order, before building starts. The same table then compares projects side by side, tells an AI agent what to use without asking, and shows which choices still need a decision.

A project copies [`templates/project/STACK.md`](../templates/project/STACK.md) into its own `docs/STACK.md` and fills one row per category. Each row records the choice, its version, where it is configured, and whether it is **Decided** (an owner decision), **In use** (current practice, not yet a formal decision), a **Proposal** or **Unknown**.

## How to use the categories

- Fill every row, even with "None" or "Not needed yet". A blank row reads as forgotten; "None" reads as decided.
- Start from the GemsForge default. Choose something else only with a reason, and write the reason in the row.
- Verify each row from the repository (the "Verify in" column), not from memory or old notes. A row you could not verify stays **Unknown**.
- Never put account IDs, tokens, hostnames of client systems or client data in the profile. Name resources; don't identify them.

## The categories

The twelve core categories came from the December 2026 cross-project comparison. The rest are the gaps that comparison exposed: things every project had to decide, usually late.

### Front end

| Category | Question it answers | GemsForge default | Verify in |
|---|---|---|---|
| **UI framework** | What renders the interface, in which language? | React 19 + TypeScript (strict) | `package.json` |
| **Build** | What bundles the app, and are any pages rendered ahead of time or on the server? | Vite (current major). Public pages that need search visibility are rendered on the server or at build time. | `package.json`, `vite.config.*` |
| **Design tokens and theme** *(added)* | Where do colours, type and spacing come from, and how are light and dark switched? | `@gemsforge/tokens`; GemsForge brand layer, then a product or client theme; `data-theme` with System / Light / Dark | `package.json`, theme CSS |
| **Components and styling** | Which component library, and which styling engine? | `@gemsforge/ui` (React + React Aria Components, styled by token CSS). `@gemsforge/ui-tamagui` only for Tamagui or React Native apps. Don't add MUI or shadcn to new projects. | `package.json`, component folders |
| **Supporting UI libraries** *(added)* | Icons, charts, tables, rich text, dates? | Proposal: lucide icons, Recharts for charts | `package.json` |
| **Client data** | How does the browser fetch, cache and hold server data? | Proposal: TanStack Query for server data, React state for the rest. Redux Toolkit only where a project already uses it. | `package.json`, app entry |
| **Forms and validation** | How are forms built and validated, in the browser and on the server? | react-hook-form + zod 4 (the `@gemsforge/ui` form components expect zod 4); the server validates again | `package.json` |

### Back end

| Category | Question it answers | GemsForge default | Verify in |
|---|---|---|---|
| **Server / API** | What runs the API, in which language and framework? | A Cloudflare Worker in TypeScript serves the site and its API. A separate ASP.NET Core API (Dapper) only when the product needs one. | `wrangler.jsonc`, `worker/`, `*.csproj` |
| **Database** | Where is data stored, and how are schema changes applied? | Cloudflare D1 (SQLite) with numbered SQL migrations; SQLite + Dapper for a .NET API | `wrangler.jsonc`, `migrations/` |
| **File and media storage** *(added)* | Where do uploads and images live, and who may read them? | Cloudflare R2, private by default; the database keeps the metadata | `wrangler.jsonc` |
| **Background jobs and schedules** *(added)* | What runs on a timer or after a request? | Worker cron triggers | `wrangler.jsonc` `triggers` |
| **Email and notifications** *(added)* | How does the app send email, and from which verified domain? | Resend, key stored as a Worker secret | Worker secrets list, mailer module |
| **Integrations** *(added)* | Which outside services does the app call, and where are their keys? | One row per service in the profile; keys only in secret stores | config modules, secrets list |

### Hosting and delivery

| Category | Question it answers | GemsForge default | Verify in |
|---|---|---|---|
| **Web hosting** | Where does the front end run? | Cloudflare Workers with static assets (see "Pages or Workers" below) | `wrangler.jsonc`, Cloudflare dashboard |
| **API hosting** | Where does the API run, and is it always on? | Inside the same Worker. A separate API runs on an always-on host reached through Cloudflare Tunnel, never on a laptop for staging or production. | deploy docs, Cloudflare Tunnels |
| **Domains and DNS** *(added)* | Which hostnames, and who controls DNS? | Cloudflare DNS; staging at `<project>-staging.gemsforge.com`; a client's production domain in the client's account | Cloudflare dashboard |
| **Environments** *(added)* | Which environments exist, and is their data separate? | Local, staging, production ([decision 0002](../decisions/0002-staging-then-master.md)); staging never binds production data | GitHub environments, Wrangler configs |
| **CI/CD** *(added)* | What checks run on a pull request, and what deploys on merge? | Shared workflows from GemsForge/.github; [Cloudflare site lifecycle](cloudflare-site-lifecycle.md) | `.github/workflows/` |
| **Secrets and configuration** *(added)* | Where do secrets and per-environment settings live? | Worker secrets and GitHub environment secrets; nothing in the repository ([security](security.md)) | `.dev.vars.example`, environments |

### Security

| Category | Question it answers | GemsForge default | Verify in |
|---|---|---|---|
| **Authentication** | Who can sign in, and how? | Cloudflare Access for owner, admin and staging areas. App accounts only when end users must sign in, decided per project. | Worker auth module, Access applications |
| **Authorization** *(added)* | Once signed in, what may each person see or change? | Checked on the server for every request; user data scoped to its owner | API middleware, tests |
| **Bot and abuse protection** *(added)* | How are public forms protected from spam? | Cloudflare Turnstile, verified on the server | form handlers |

### Quality and operations

| Category | Question it answers | GemsForge default | Verify in |
|---|---|---|---|
| **Testing** | What proves it works, at which level? | Vitest + Testing Library; `@cloudflare/vitest-plugin` for Worker code; Playwright for smoke and end-to-end; xUnit for .NET; post-deploy smoke check ([testing](testing.md)) | `package.json`, test folders, workflows |
| **Accessibility checks** *(added)* | How is accessibility checked before release? | axe in the smoke run plus the `verify-ui` skill ([accessibility](accessibility.md)) | workflows, skill output |
| **Observability** *(added)* | How do we find out something broke in production? | Proposal: Workers Logs turned on, the post-deploy smoke check, an uptime check on the production host | `wrangler.jsonc` `observability`, workflows |
| **Backups and recovery** *(added)* | How is data restored, and has a restore been rehearsed? | Proposal: D1 point-in-time restore plus an export before every migration; a written, rehearsed restore step | runbook in `docs/` |

### Platforms and business

| Category | Question it answers | GemsForge default | Verify in |
|---|---|---|---|
| **Native / mobile / desktop** | Does it ship outside the browser? | Web first. Expo + React Native with `@gemsforge/ui-tamagui` when a native app is needed. | `app.json`, native folders |
| **Cost and plan limits** *(added)* | Which paid plans does it need, and what limit will it hit first? | Workers Free until a limit is near; server-rendered apps usually need Workers Paid (the Free plan allows 10 ms of CPU per request) | Cloudflare billing, plan docs |
| **Analytics** *(added, optional)* | Do we measure visits, and with what? | Proposal: Cloudflare Web Analytics (no cookies) | dashboard |
| **Payments** *(added, optional)* | Does it take money, and through whom? | None until a project needs it; decide per project | config, secrets list |

## Pages or Workers

Cloudflare has two ways to put a site online. Both serve static files for free from the same network.

- **Pages** was built for static sites: connect a repository, it builds and serves the files. Server code goes in a `functions/` folder ("Pages Functions").
- **Workers** run your own code on every request. A Worker can also serve static files ("static assets"), so one Worker can be the website and its API together.

Cloudflare now calls Workers its primary platform and says to start new projects with Workers. Workers also have features Pages doesn't, such as cron triggers, Durable Objects and fuller logs ([Migrate from Pages to Workers](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/)). One limit: a Worker custom domain needs the domain's DNS on Cloudflare, which is already true for GemsForge.

**GemsForge default:** new projects use a Worker with static assets. Existing Pages projects keep working and move to Workers in their own story when there's a reason to touch their hosting.
