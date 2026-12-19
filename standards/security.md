# Security, secrets and data

- No secrets, tokens, keys, client data or personal data in code, docs, exports, fixtures, screenshots, logs or AI memory.
- Configuration is environment-specific. Secrets live in the platform's secret store (GitHub environments, Cloudflare, Azure), scoped to the environment that needs them, and are never exposed to pull-request jobs.
- Least privilege for tokens and workflow permissions.
- User data is scoped to its owner; authorization is checked on the server.
- .NET data access uses Dapper. EF Core only for ASP.NET Identity.
- Migrations and imports are preview-first, approval-gated, backed up and verified, and tested on a copy before touching real data.
- Existing code is never authorization to run a destructive operation.
- Report a suspected secret exposure immediately; don't try to clean history without approval.

## Agent data boundary
**Source:** owner decisions, 18–19 Dec 2026. workspace-sync sets it in both tools; workspace-doctor checks it (slot 5).

| Action | What happens | Claude Code | Codex |
|---|---|---|---|
| Read or edit a secret file: `.env*`, `~/.ssh`, `~/.aws`, `~/.codex/auth.json`, `*.pem`, `*.key` | Asks the owner first | `permissions.ask` rules | The `gemsforge` sandbox profile denies it; running it outside the sandbox needs approval |
| Publish: public repo or gist, Drive share to anyone with the link | Asks the owner first | Guard hook answers ask | Rules file asks for every `gh repo create`, `gh repo edit` and `gh gist create` |
| Send email | Sends when every recipient is the owner's own address; otherwise asks | Guard hook on the Gmail and Resend send tools | Its own approval for app tools; it can't read recipients |
| Delete files | The agent's call: worktrees, samples, scratch and build output | No rule | No rule |
| Wipe the home folder, Drive, tool folders or a repository | Blocked | Guard hook | Guard hook |
| Commit or push to a main branch, AI attribution, committing secrets | Blocked | Guard hook | Guard hook |

- **Owner's addresses:** `selfEmails` in `~/.gemsforge/machine.json`, set with `workspace-sync --write --self-email`. Never in a repository.
- **Not covered:** cloud sessions and routines don't read `~/.claude/settings.json`. A script that opens a file itself can get past Claude Code's read rules; the Codex sandbox covers that case.
- **Tokens:** keep them in the Keychain, not in files an agent reads.
