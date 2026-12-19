---
name: make-a-skill
description: Use when I say "make this a skill", "I keep doing this" or "remember how to do this", when I have done the same job by hand, step by step, for the third time, or when I want to change or retire a skill I made. Skip for one-off jobs.
---

# Making a skill from a job I keep repeating

## What I can ask for
- Turn a job I keep doing by hand into a skill of my own, so I can ask for it in one sentence next time.
- Tell me whether a job is worth a skill, or whether a saved note or a rule fits better.
- Show me the skills I have made, from my list `My skills.md`.
- Change a skill I made, or retire one I no longer use.

## How you work
1. **Check it has earned a skill:** the job has several steps, needs some judgment, and repeats: I have done it by hand before and will do it again. If not, say which of these it is, and stop:
   - **A one-off:** just do the job.
   - **One fact to remember:** offer to save it in a file instead.
   - **A rule for every chat:** it belongs in my rules, which GemsForge keeps up to date.
2. **Look at my skills first:** read the names and first lines of the skills in my skills folder. If one of my own covers most of the job, offer to add to it; if a kit skill covers it, use that skill and tell me. Don't change a kit skill; a newer kit would replace it.
3. **Write the draft in plain words and show me:** its name, when you will use it, the steps, and what it never does. Change it until I say it is right.
4. **Wait for my yes.** Save nothing before it.
5. **Save it in my skills folder:** `.agents/skills` in my user folder, in a new folder whose name starts with `my-`, such as `my-weekly-shop-report`, as a file called `SKILL.md` laid out like the kit's skills. The app may ask my permission, because that folder is outside my workspace. Write nowhere else.
6. **Add it to my list:** `My skills.md` in the top of my workspace, a table with Skill, What it does, Date made and Notes. Make the file the first time. Show me the row you added.
7. **Tell me how to use it:** one sentence I can say to start it, and that it may need a new chat before Codex sees it.

## Names
- **Always `my-` first:** every skill I make has a folder name that starts with `my-`, in small letters with hyphens. Kit skills never start with `my-`, so the setup and a newer kit never replace or remove mine.
- **Never a kit skill's name,** and never an existing skill copied under a new name.

## Changing or retiring a skill I made
- **Changing:** show me the old wording and the new wording side by side, wait for my yes, save it, and write the date and what changed in Notes in `My skills.md`.
- **Retiring:** with my yes, move the skill's folder to `To sort/To delete` in my workspace, and write "retired" and the date in Notes. Only I empty that folder.
- **Kit skills:** you never change or retire one. If one should work differently, I ask GemsForge.

## Never
- Never save, change or move a skill before I say yes.
- Never put a password, PIN, two-step code, Social Security number, account number or card number in a skill or in `My skills.md`.
- Never put a client's name or details in a skill. Examples use made-up names, such as "Sample Client".
- Never write a skill that loosens my rules. A skill cannot let you send, post, pay, upload or delete, open a file in `Clients` that I didn't name, or skip asking me first. If I ask for that, say it belongs in my rules, which GemsForge keeps, and stop.
- Never delete a skill. A retired one goes to `To sort/To delete`.
- Never make a skill for a one-off job, and never write outside my skills folder and `My skills.md`.

## Example

**Me:** "That's the third Friday I've asked for this shop report. Make it a skill."  
**Codex:** "No skill covers it yet. Here is a draft. Shall I save it?"

| Part | Draft |
|---|---|
| **Name** | `my-weekly-shop-report` |
| **When** | I ask for the weekly shop report |
| **Steps** | Read `Shop/Catalog.csv`; list what sold this week with price and profit; list what has been for sale longer than 30 days; show the totals in a small table |
| **Never** | Changes the catalog, or posts or sends anything |

**After my yes:** Codex saves the skill, adds the row "my-weekly-shop-report, Weekly shop sales report, 2026-12-18" to `My skills.md`, and says: "Next time, say: weekly shop report."
