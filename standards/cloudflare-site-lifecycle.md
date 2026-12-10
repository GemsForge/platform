# Cloudflare site lifecycle

How a client website on Cloudflare Workers is built, checked, deployed and rolled back. It is the tax client platform's lifecycle (`docs/deployment/` in GemsForge-LLC/tax-client-platform), generalized so any client site gets it from shared workflows with no client values in its repository.

> [!IMPORTANT]
> **Code is shared; identity is data.** A site repository holds no client name, host, Worker, database, bucket, account ID or token. Each of those lives in a GitHub environment (or in the client's Cloudflare account). The same commit can then deploy any client.

## The flow

```mermaid
flowchart LR
  F["type/N-… branch"] -- "PR + Site checks" --> S["staging"]
  S -- "push: Deploy staging" --> SS["Staging site<br/>tests → migrate → deploy → smoke"]
  S -- "release PR from chore/N-release-…" --> M["master"]
  M -- "push: Deploy production<br/>(only while both gates are true)" --> P["Live site<br/>tests → migrate → deploy → smoke"]
```

| Stage | Workflow (caller → shared) | Runs | Protects |
| --- | --- | --- | --- |
| Pull request | `site-checks.yml` → `node-checks.yml` | Every PR and every push to `staging`/`master` | Nothing merges untested |
| Staging | `deploy-staging.yml` → `cloudflare-worker-deploy.yml` | Push to `staging`; **Run workflow** puts any branch on a staging environment (never a production one) | Real Cloudflare behaviour before release |
| Production | `deploy-production.yml` → `cloudflare-worker-deploy.yml` | Push to `master` (a merged release PR); **Run workflow** on `master` redeploys | Live site, behind two gates |
| On demand | `site-smoke.yml` → `cloudflare-smoke.yml` | **Run workflow** | Check any environment without deploying |

The shared workflows live in [GemsForge/.github](https://github.com/GemsForge/.github) (`@v1`). Each deploy stops at the first failure: guard → tests and checks → confirm settings → install and build → render a temporary Wrangler config → apply pending D1 migrations → deploy with Wrangler 4 → smoke-check `https://SITE_HOST`.

The guard runs before any environment is entered. It refuses a run whose environment isn't `<target>` or `<client>-<target>` (so **Run workflow** on *Deploy staging* can't reach `production` or `acme-production`), and any production run from a ref other than `master`. Tests and checks run in a separate job with no secrets, so test code never shares a job with the Cloudflare token.

The rendered config always sets `workers_dev: false` and `keep_vars: true` and drops `vars`, `routes` and `env`, so routes, custom domains, dashboard variables and encrypted Worker secrets (Turnstile, Resend, Access) are never touched by a deploy.

## Add the lifecycle to a site repository

1. The repository follows the standard branches (`staging` default, `master` production, `ALLOWED_BASE_BRANCHES=staging,master`). See `git-and-release.md`.
2. Its committed `wrangler.jsonc` is a **template**: neutral `name` and `vars`, a placeholder `database_id`, at most one D1 database, no routes. Add `.wrangler.*.generated.jsonc` to `.gitignore`.
3. From a GemsForge/.github checkout: `scripts/install-callers.sh --cloudflare-site <checkout>`.
4. Edit only the `with:` values in the four callers: `test-command`, `check-command`, `smoke-json-paths` (e.g. `/api/settings`), `smoke-denied-paths` (e.g. `/api/admin/me`) and an optional `smoke-command` for repository-specific checks. Keep the deploy and smoke callers identical.
5. Open the PR on a story branch into `staging`. Nothing deploys yet: staging waits for `CF_STAGING_DEPLOY_ENABLED`.

## Set up a client

Each client gets **two GitHub environments**: staging and production. The first client uses the names `staging` and `production` (the defaults for automatic runs). Further clients in the same repository use `<client>-staging` and `<client>-production` and are deployed with **Run workflow**, picking the environment.

### Cloudflare (per client)

1. Choose the accounts. Staging runs in the GemsForge account; production usually runs in the client's own account. Staging never binds production data.
2. Create a Worker name, a D1 database (if the site uses D1) and an R2 bucket (if it stores media) for each environment.
3. Create an API token per account with **Workers Scripts: Edit** and **D1: Edit**, limited to that one account. R2 permission is not needed; the deploy only binds the bucket.
4. On each Worker, set runtime variables and secrets in the dashboard (they survive deploys). Protect `/admin` with Cloudflare Access where the site has an admin.

### GitHub environment settings (per environment)

Settings → Environments → *name*:

| Name | Kind | Value |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | secret | The token for this environment's account |
| `CLOUDFLARE_ACCOUNT_ID` | secret | That account's ID |
| `CF_D1_DATABASE_ID` | secret | D1 database ID (only when `wrangler.jsonc` declares D1) |
| `CF_WORKER_NAME` | variable | Worker name, lowercase letters, digits and hyphens |
| `SITE_HOST` | variable | Host the smoke check may call, e.g. `acme-staging.gemsforge.com` (no `https://`) |
| `CF_D1_DATABASE_NAME` | variable | D1 database name (with D1) |
| `CF_R2_BUCKET_NAME` | variable | Optional R2 bucket; bound as `MEDIA` unless `CF_R2_BINDING` says otherwise |
| `SMOKE_FORBIDDEN_TEXT` | variable | Optional, recommended on production: a template placeholder (e.g. `Your Business Name`) the live homepage must never show |

Name environments `<target>` or `<client>-<target>` (for example `acme-staging`, `acme-production`); the guard refuses any other name. On production environments, also restrict deployment branches to `master` and add a required reviewer where the GitHub plan allows it, as a second lock behind the guard.

### Repository variables (once per repository)

Settings → Secrets and variables → Actions → Variables → *Repository variables*:

| Name | Effect |
| --- | --- |
| `CF_STAGING_DEPLOY_ENABLED` | `true` turns on staging deploys. |
| `CF_PRODUCTION_DEPLOY_ENABLED` | Both must be lowercase `true` for production to run. |
| `CF_PRODUCTION_ASSETS_READY` | |

> [!IMPORTANT]
> **The gates must be repository variables.** A job's `if:` runs before the job enters its environment, so a gate set on the environment is never seen and the job always skips.

## First deploy

1. **Staging first.** With the staging environment filled in, set `CF_STAGING_DEPLOY_ENABLED=true` and run **Deploy staging** on `staging`. All steps should be green, then run **Site smoke checks** on `staging`.
2. **Load the client's content into staging** with the repository's seed process (dry run first), and compare staging with the client's current site.
3. **Confirm the production target**: account, Worker, D1 database and bucket names, and every migration Cloudflare reports as pending (`wrangler d1 migrations list … --remote`). All pending migrations run, in order.
4. **Confirm production assets** (photos, logo, icons) are in the production bucket, then set `CF_PRODUCTION_ASSETS_READY=true`.
5. **Seed production before the first deploy**, with both gates still off, so the first deploy already shows the client's wording.
6. Set `CF_PRODUCTION_DEPLOY_ENABLED=true` and run **Deploy production** on `master`. After that, every merged release PR deploys.
7. Compare the live site with what it showed before. Moving the client's domain (cutover) is a separate, approved step.

## Check a deployment

- The run's summary names the environment, commit, site and rollback path. Every step should be green.
- **If only the smoke step failed, the new version is already live.** Check the site and roll back if needed.
- A skipped production run means the ref was not `master` or a gate is not exactly `true`. Skipped is not deployed.

## Protect the shared workflows

Every client's Cloudflare token passes through `GemsForge/.github` at `@v1` (`secrets: inherit`). In GemsForge/.github, keep a tag ruleset on `v*` that allows only admins to move or delete it, and move `v1` only after the change is merged and reviewed.

## Roll back and stop

1. Set `CF_PRODUCTION_DEPLOY_ENABLED=false` to block new runs. Cancel any run already in progress; changing a variable doesn't stop it.
2. Cloudflare → the Worker → **Deployments** → roll back to the last good version.
3. **D1 migrations are not undone.** Write migrations that only add, so older code still runs; fix forward with a new migration.
4. Fix through the normal flow (fix branch → `staging` → release PR), then turn the gate back on.

## Keep it interchangeable

Before merging, check that no client name, phone, email, address, host or photo was added to code, tests or workflow `with:` values, and that generated configs and client content folders stay out of git.

## Differences from the tax client platform

The tax platform (the reference implementation) keeps its own workflows today, with `CF_STAGING_*`/`CF_PRODUCTION_*` setting names, an always-on staging deploy, and a manual `deploy-client.yml` with backup and rehearsal modes. Moving it onto the shared workflows (renaming its environment settings to the names above) is a separate story.
