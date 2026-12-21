---
name: keychain-tokens
description: Save, create, apply, run with and delete API tokens through the macOS Keychain (GitHub secrets, Cloudflare Workers, a git-ignored .env, a command's environment, new Resend and Cloudflare keys) without ever seeing or printing the value. Use whenever the owner has made, copied or pasted a token, asks to save, store, set, rotate, apply, create, revoke or delete one, a command needs a token, or a task needs a token that sits in a file.
metadata:
  layer: core
---

# Keychain tokens

- **What it does:** stores each API token in the macOS login Keychain under a clear name, then puts it where it's used (#216). It also creates keys at Resend and Cloudflare, runs commands with tokens, and deletes them (#269).
- **How the value moves:** from the clipboard, a file or a hidden prompt into the Keychain; from there to `gh`, `wrangler` or a git-ignored `.env`, on stdin.
- **What the agent sees:** names, dates and targets only.
- **Never:** read, print, echo or paste a token's value, with `cat`, `grep`, `security … -w` or a script of your own. Not into chat, a commit, an issue or a log. The guard hook blocks `security … -w`, `-g` and `dump-keychain` in your shell calls (#220); the helper runs `security` itself.
- **Token files:** don't open one to look; give its path to the helper.
- **Terminal questions:** never answer the helper's hidden prompt or its yes/no questions yourself; they're for the owner.
- **`--yes`:** only `create` and `delete` take it. Pass it only after the owner said yes in chat to that exact command: the token name, and for `create` the provider, permissions and admin token. A yes for one token never covers another.
- **If a value shows up anyway:** don't repeat it, and tell the owner to rotate that token.

## Name every token
**Format:** `<service>/<purpose>`, such as `cloudflare/workers deploy`, `github/actions release` or `resend/inbox agent`.

| Part | Rule | Stored as |
|---|---|---|
| **Service** | The provider, lower case: `cloudflare`, `github`, `resend`, `openai` | Keychain service `gemsforge-<service>` |
| **Purpose** | What this token is for, in a few words | Keychain account `<purpose>` |

**Example:** the notebook token is `notebooks/notebook MCP bridge`: service `gemsforge-notebooks`, account `notebook MCP bridge`.

## Steps
```mermaid
flowchart LR
  A["Name it"] --> B["Save or create"] --> C["Apply or exec"] --> D["List"]
  B -. "new value" .-> E["Rotate"] --> C
  D -. "no longer needed" .-> F["Delete"]
```

**Caption:** the value moves only between the Keychain and where it's used; the agent sees names, dates and targets.

**Helper:** `scripts/token.mjs` in this skill's folder, for example `~/.claude/skills/keychain-tokens/scripts/token.mjs` or `~/.agents/skills/keychain-tokens/scripts/token.mjs`.

1. **Pick the name** with the owner if the service or purpose isn't clear.
2. **Save it:**
   - **Just copied:** ask the owner to copy the token, then run `node token.mjs save "<name>" --from-clipboard`. It clears the clipboard afterwards; add `--keep-clipboard` to leave it.
   - **In a file:** `node token.mjs save "<name>" --from-file <path>`, with `--key VAR` for one line of a `.env`. The helper keeps the file; once `list` shows the token, delete it if the owner asked, or ask first. A link is kept, since the token is in the file it points to.
   - **From another tool:** pipe it, as in `op read … | node token.mjs save "<name>" --stdin`.
   - **Owner at a terminal:** with no source, the helper shows a hidden prompt.
3. **Apply it** with one or more `--to`:
   - **GitHub:** `gh:<owner/repo>:<SECRET>[@<environment>]`, a repository or environment secret through `gh secret set`.
   - **Cloudflare:** `wrangler:<SECRET>[@<env>][:<folder>]`, a Worker secret through `wrangler secret put`, run in the folder.
   - **Local file:** `env:<path>:<VAR>`, one line in `.env`, `.env.<name>` or `.dev.vars`, only if git ignores it or it's outside a repository. Links are refused, and the file is left owner-only.
   - **Run time:** `lookup` prints the `security find-generic-password … -w` command a tool or script runs at run time. Put that command in the tool's config, not its output.
4. **Check:** `node token.mjs list` shows each token's service, account, dates, whether the Keychain has it and where it was applied.
5. **Rotate:** `node token.mjs rotate "<name>" --from-clipboard` (or any source), then `--reapply` to update everywhere it was applied.
6. **Already in the Keychain:** `node token.mjs track "<name>"` adds an existing item to the list without reading it.
7. **Run with tokens:** `node token.mjs exec --env VAR=<name> [--env VAR=<name> …] -- <command> [args]` runs the command with each token as an environment variable, so nothing is written to `.env`. Its output comes back line by line with every value shown as `[redacted]`, and its exit code is kept. **Example:** `node token.mjs exec --env CLOUDFLARE_API_TOKEN="cloudflare/workers deploy" -- npx wrangler deploy`. Never use it to print, encode or copy a value somewhere else: the guard hook blocks `exec` running a shell, inline code (`node -e`, `python -c`) or an environment dump (`env`, `printenv`) (#273). Run the tool or a script file itself.
8. **Create a new key at the provider:** needs an admin token for that provider saved here first (`--using`). Ask the owner, show them the exact command, and run it with `--yes` only on their yes. The new key goes straight into the Keychain; the list records its provider key ID, never its value.
   - **Resend:** `node token.mjs create "resend/<purpose>" --using "resend/<admin>" [--permission sending_access|full_access] [--domain <domain ID>]`. The admin key needs `full_access`; the new key is `sending_access` unless you say otherwise.
   - **Cloudflare:** `node token.mjs create "cloudflare/<purpose>" --using "cloudflare/<admin>" --account <account ID> --permission "Workers Scripts Write" [--permission …] [--zone <zone ID>] [--expires 2027-06-30]`. Makes an account-owned token; the admin token needs **Account API Tokens Write**. Permission names are as the dashboard shows them; zone permissions cover all the account's zones unless `--zone` is given.
9. **Delete:** `node token.mjs delete "<name>"` removes it from the Keychain and the list, after the owner's yes (`--yes`). It names the GitHub, Wrangler or `.env` places that still hold the token. Add `--revoke` to revoke a key that `create` made at its provider first; if revoking fails, nothing is deleted.

## What create covers
| Provider | `create` | Otherwise |
|---|---|---|
| **Resend** | Yes: API keys | – |
| **Cloudflare** | Yes: account-owned API tokens with account or zone permissions | User-owned tokens, R2-bucket or user permissions: make them in the dashboard, then `save --from-clipboard` |
| **GitHub** | No: GitHub has no API to create personal access tokens | Make one at github.com/settings/tokens, then `save --from-clipboard` |
| **Others** (OpenAI and the rest) | Not yet | Make the key in the provider's dashboard, then `save --from-clipboard` |

## Good to know
- **Secret files:** the boundary asks before an agent opens `.env`, `*.pem` and similar files (#214). The helper reads a file you name so that you don't have to.
- **macOS prompts:** the first time `security` reads an item another app made, macOS may ask the owner to allow it. That's the owner's call.
- **Codex:** its sandbox can block the Keychain and the network; then `save`, `apply`, `exec`, `create` and `delete` need the owner's approval to run outside it.
- **Rotating a created key:** `rotate` stores a new value; the old provider key stays active until it's revoked in the dashboard.
- **Values it can't take:** spaces, quotes, backslashes or non-ASCII characters, or more than 3000 characters. Store those with Keychain Access, then `track`.
- **Other systems:** macOS only for now.
