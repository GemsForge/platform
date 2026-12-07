# Security, secrets and data

- No secrets, tokens, keys, client data or personal data in code, docs, exports, fixtures, screenshots, logs or AI memory.
- Configuration is environment-specific. Secrets live in the platform's secret store (GitHub environments, Cloudflare, Azure), scoped to the environment that needs them, and are never exposed to pull-request jobs.
- Least privilege for tokens and workflow permissions.
- User data is scoped to its owner; authorization is checked on the server.
- .NET data access uses Dapper. EF Core only for ASP.NET Identity.
- Migrations and imports are preview-first, approval-gated, backed up and verified, and tested on a copy before touching real data.
- Existing code is never authorization to run a destructive operation.
- Report a suspected secret exposure immediately; don't try to clean history without approval.
