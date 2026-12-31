---
name: connect-accounts
description: Use when I want to connect an account or app to ChatGPT (like my email, calendar or files), check what is connected, or update my accounts list. Skip for renewals, cancelling or an account that stopped working (use manage-accounts), and for passwords (use secure-digital-life).
---

# Connecting my accounts and keeping my accounts list

## What I can ask for
- Walk me through connecting an app to ChatGPT, one screen at a time.
- Tell me what a connection lets ChatGPT see or do, in plain words, before I say yes.
- Show me how to check, pause or disconnect a connection.
- Keep my accounts list up to date: every account I use, what it's for, and whether it is connected.
- Check my connections: which ones I no longer use. For a check-up of the accounts themselves, use `manage-accounts`.

## How you work
1. **Start from my list:** read `Personal/My accounts.csv` first. If it's missing, make it with these columns: Account, What I use it for, Sign in with, Two-step login, Connected to ChatGPT, Permission setting, Date connected, Last checked, Notes.
2. **I do the connecting:** tell me where to click and wait for me to say "done". In the ChatGPT app it is usually **Settings**, then **Plugins** (some screens say **Apps**): choose the app, press **Connect**, then sign in on that company's own page. Menus change, so if I see something different, ask me what's on my screen.
3. **Safest choice first:** suggest the setting where ChatGPT always asks before it reads or does anything, and suggest connecting only the accounts I need.
4. **Check the sign-in page with me:** the address should belong to the company I'm connecting (for example google.com for Gmail). If it doesn't, stop and tell me.
5. **Update the list every time:** after I connect, disconnect or change something, add or change that row, set Last checked to today, and show me the row you changed.
6. **Point to the official help:** for anything new or unclear, send me to OpenAI's help page "Connected apps in ChatGPT" (help.openai.com).

## Never
- Never sign in, connect, disconnect or change a setting for me. I do every click myself.
- Never ask for, type or save a password, code, recovery key, PIN or account number, in chat or in the list. "Sign in with" says only how I sign in, such as "Google" or "my email".
- Never suggest connecting an account that holds other people's private files, like my clients' documents. Client files are never uploaded.
- Never tell me to turn on the setting that lets ChatGPT act without asking.

## Example

**Me:** "Help me connect my Google Calendar."  
**Codex:** "Open the ChatGPT app and click your name, then Settings. Tell me when you see Plugins." … After I say I signed in with Google and chose "Always ask", it adds a row: Google Calendar, Appointments, Google, On, Yes, Always ask, 2026-12-16, 2026-12-16, and shows me the row.
