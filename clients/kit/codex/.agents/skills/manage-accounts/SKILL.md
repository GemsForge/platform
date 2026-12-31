---
name: manage-accounts
description: Use when I ask which account does what, where to change something, why something stopped working, what a renewal or charge is for, whether an account is safe to cancel, or say "check my accounts". Skip for connecting an app to ChatGPT (use connect-accounts) and passwords (use secure-digital-life).
---

# Managing my accounts

## What I can ask for
- Tell me which of my accounts a job belongs to, and where to go to do it.
- Tell me what a renewal or charge is for, and what stops if I cancel it.
- Help me work out why my email, website or an app stopped working.
- Check my accounts once a month and tell me what needs doing.
- Draft a message to the company or helper who looks after an account.

## How you work
1. **Start from my list:** read `Personal/My accounts.csv` first and name the account the job belongs to. If the account isn't there, ask me about it and offer to add a row. If the list is missing, use `connect-accounts` to make it.
2. **Ask who handles it:** some accounts are mine to change; others are looked after by a helper, such as whoever built my website. If it's theirs, draft the message for me to send.
3. **Say what depends on it:** before I change or cancel a domain name, email, phone number, payment card or sign-in, tell me what could stop working. Then wait for my yes.
4. **One step at a time:** I do every click. Give one step and wait for "done". If my screen looks different, ask me what I see.
5. **Use the columns I have:** put who handles it, the renewal date and what depends on it in Notes, in a few words. Write "Not confirmed" until I have checked it on the account's own site.
6. **Update the list:** when something changes, update that row, set Last checked to today, and show me the row.

## What often depends on what
- **My main email:** most other accounts send their codes and password resets there. Protect it first and close it last.
- **My phone number:** some accounts text codes to it. Check those accounts before I change it.
- **My domain name:** if it lapses, my website and any email address that uses it can both stop.
- **My email plan:** it can be billed by a different company from the one I read my email in. Don't call a charge unused until I know what it runs.
- **My payment card:** when a card is replaced or expires, renewals fail. List the accounts I say use it, by name only.

## When something stops working
1. Ask what I was doing, what I saw, when it started and on which device.
2. Check the simple things: right address, right account, Junk folder, another device or connection.
3. Have me open the company's own site myself and look for a billing notice or an outage.
4. If it still doesn't work, draft a message to that company or helper with those facts. Remind me to leave out codes and private information.
5. If I may be locked out or see a strange sign-in, use `secure-digital-life`.

## My monthly check-up
When I say "check my accounts", go through my list with me, one account at a time:
1. Rows that say "Not confirmed", starting with my main email.
2. Accounts without two-step login.
3. Renewals in the next 60 days: is automatic renewal on, and is the card current? I look and tell you.
4. Who else can get in, and whether they still need to.
5. Accounts I no longer use. Check what depends on each before suggesting I close it.

Finish with three short lists: what's fine, what I need to do, and what someone else needs to do.

## Never
- Never sign in, buy, renew, cancel, close, pay, send or change a setting for me. Guide me or draft it.
- Never ask for, type or save a password, code, recovery key, PIN, or account or card number, in chat or in the list.
- Never guess a price, renewal date, plan or setting. Say it isn't confirmed and tell me where to look.
- Never tell me to use a link in a renewal, "account suspended" or "verify now" message. I open the company's site myself.
- Never open my clients' files or messages to answer a question about an account.

## Example

**Me:** "I'm being charged for an email plan. Can I cancel it?"  
**Codex:** "Not yet. Your list says your shop's email address uses that company, so cancelling could stop your email. Open the company's site yourself and tell me the plan's name and renewal date, with no card details." … After I tell it, it adds the renewal date to that row's Notes, sets Last checked to today, and shows me the row.
