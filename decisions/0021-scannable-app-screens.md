# 0021. Every app screen is easy to scan by default

- **Status:** Accepted
- **Date:** 2027-01-01
- **Decided by:** the owner, in the project chat with the [Default look picker](https://claude.ai/artifact/PzuGv3L4o6RFmcZdeimWZ7). Story: [platform#351](https://github.com/GemsForge/platform/issues/351).

## Context

- **The request:** "I prefer easy to scan and digestable content. [...] So, I'm expect visual distinctiveness, conditional highlighting/coloring, dashboard/columned text, graphics/icons, logos, etc. How do I consistently get that [...]?"
- **The cause:** the color, icon and number rules covered dashboards only. The app screen row in `standards/style.md` and the `verify-ui` checks said nothing about scanning, so agents built plain screens that passed.

## Decision

**Decided:** every app screen starts from these five picks, and says each thing once. The owner first picked one table for lists, then said "I meant grouped table and board" and chose "Grouped table, with a Board button".

| Pick | Pass when |
|---|---|
| **What needs you** | The top of the page names the one next step with its button, and the other counts sit below it, in the group headers when there is a table |
| **Grouped table, with a Board button** | A list of records is a table grouped by status. Work that moves through stages also has a button that shows the same items as a board |
| **Strong color** | Status labels are solid and the whole row is tinted. Every status also has a word |
| **Say it once** | A status is written in one place. A table grouped by status has no status column and no counts above it |
| **Icons, logos and initials** | In a table or board, each thing is a picture or a word, never both. Icons also lead headings and flow map steps |
| **Flow map** | A process is steps in order with who does each one, not a paragraph |

**Owner's words on the samples:**

- **Say it once (1 Jan 2027):** "the status read 3 times on the table is wild work".
- **Icon or text (2 Jan 2027):** "Commit to the icon or the text. Not both. It's too crowded on both table and board."

**Proposed by the agent:** the pass conditions, the check below and these details.

- **Which one wins:** an app is its logo. People, kinds and statuses are words, because their icons don't say enough alone.
- **Exceptions:** use only the picks that fit. A form, sign-in, settings or reading page has no list or next step to show, and the report says which picks don't apply.
- **Client sites:** same layout, the client's own colors.

**Example:** a new "Invoices" screen opens with "3 invoices are late" and a **Send reminders** button. Below it, one table has Late, Waiting and Paid groups. Nobody had to ask for color or icons.

## Options considered

| Option | Why not |
|---|---|
| **Describe the audience in each request** | The owner asked not to have to |
| **Only write the rule down** | Without library parts, each app draws its own version, and without a check it gets skipped |

## Consequences

- **Parts:** `NextUp`, grouped `StatusTable` with `emphasis="strong"`, `WorkBoard`, `KindIcon`, `AppLogo`, `Initials` and `FlowMap` in [GemsForge/ui](https://github.com/GemsForge/ui/issues/301). The screen to copy is the story **Screens / WorkToday**.
- **Check:** `verify-ui` adds "Can you scan it?" and a `Scan check` report line.
- **Existing screens:** each one changes in its own story.
