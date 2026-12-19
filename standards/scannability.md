# Scannability standard

- **Status:** Decided 12 Dec 2026 (owner, Docs & Dashboards project; see [decisions/0007](../decisions/0007-scannable-documents.md)).
- **Applies to:** every GemsForge document: Google Docs, Notion pages, Markdown files, PR bodies, issue bodies and reports.
- **Pass mark:** zero violations, checked before every handoff and in the monthly Doc Catalog audit.
- **Checker:** `node scripts/check-scannability.mjs [--informational] <file.md ...>` for Markdown; the Doc Catalog audit checks Google Docs.

## 1. Base rules (every page type)

| Rule | Pass when | How it's checked |
|---|---|---|
| **Labels on every block** | Numbered heading on every section. Every paragraph and bullet starts with a bold label of 6 words or fewer. Every table, callout and diagram has a bold title | Paragraphs and bullets without a bold opening run |
| **Short paragraphs** | 3 sentences or 60 words at most | Word and sentence count |
| **No prose runs** | Never more than 2 prose paragraphs in a row; then a list, table, callout or diagram | Consecutive unlisted paragraphs |
| **Structure in every section** | Any section over 120 words has a list, table, callout or diagram. Steps are numbered lists; comparisons are tables | Sections over 120 words with none |
| **One job per style** | Bold = labels, key terms, numbers, dates, decisions. *Italic* = context, asides, titles, quotes. Underline = links only. ~~Strikethrough~~ = dropped or replaced item, replacement right after. Green highlight = decided or done. Yellow highlight = to do, deadline, waiting on the reader. `Monospace` = files, commands, IDs | Highlights other than the two colours; more than one of each per section |
| **Descriptive links** | Every doc, file, PR or page mentioned is linked, with text that names it. No bare URLs in body text | Bare http text in body paragraphs |
| **Summary and next steps** | A summary first ("The short answer"); a labelled decisions or next-steps block near the end | Both present |
| **Visuals for processes** | Any process with 3 or more steps, and any system with 3 or more connected parts, has a Mermaid flowchart with a bold title and a one-line caption | Numbered list of 3+ steps, or a "How it connects" table, with no diagram nearby |
| **Examples in informational docs** | Standards, SOPs, how-tos, references and explainers show at least one concrete example for each rule or procedure: a filled-in sample, a command with its output, a before and after, or a worked case. Each sits in a block labelled **Example** | Informational page types with no **Example** heading or label (`--informational`) |
| **Quoted content is exempt** | Draft social posts, email bodies, scripts and quotes keep their own form; the text around them follows the rules | Content inside a labelled draft or quote block is skipped |

## 2. Rules by page type

**How to read this:** each type keeps the base rules and adds the required blocks below.

| Page type | Required blocks | Visual |
|---|---|---|
| **Plan** | Short answer; numbered sections; phases or steps as a numbered list or table; decisions block (green) and next steps (yellow) | Flowchart of the phases or the data flow |
| **SOP / runbook** | "When to use" label; prerequisites box; numbered steps, one action each; a worked **Example** run; "If it fails" table | Flowchart of the procedure, required |
| **Reference** | "What this is" line instead of a long summary; lookup tables over prose; each table titled; an **Example** of each entry in use | Diagram only when it shows how parts connect |
| **Standard** | Rules table with "Pass when" and "How it's checked"; an **Example** of a passing case (and a failing one where it helps); decisions log with dates | Flowchart of the check or enforcement loop |
| **How-to / explainer** | "What this is" line; numbered steps or labelled parts; an **Example** for each step or idea, using synthetic data | Flowchart for any process of 3+ steps |
| **Decision record** | Labelled blocks: Context, Decision (green), Options considered (table), Consequences | Optional |
| **Report / audit** | Results-at-a-glance table first; findings as labelled bullets; fix list table; next steps (yellow) | Chart or flow where it explains a result |
| **Template** | Labelled placeholders; the emphasis key; one example of each block | Placeholder diagram block where the doc type needs one |
| **Dashboard doc** | One table row per value: Meaning, Source, Calculation, Refresh, Owner | Data-flow diagram from source to panel, required |
| **Notes (meetings, workshops)** | A heading per topic; labelled bullets; Decisions and Actions blocks | Optional |
| **Repo doc, PR body, issue, README (Markdown)** | Headings, bold labels, tables, `code`, ~~strikethrough~~, descriptive links. Highlights become **Decided:** and **To do:** labels | Mermaid code block for flows and architecture, required for any process |
| **Client deliverable** | The rules for its type, in the client-facing brand; no internal notes | As for its type |
| **Google Sheet** | Labelled header row, frozen; a title row saying what the tab is for | N/A |

## 3. How visuals are made

- **Notion and GitHub:** a `mermaid` code block, which both render natively.
- **Google Docs:** Docs can't render Mermaid, so every chart is followed by its text equivalent: a **From / To / How** table, one row per arrow (owner rule, 12 Dec 2026, #92).
- **Example row:** *Write the Mermaid* → *check-visual* → "Run check-visual.mjs on the file".
- **Image above the table:** the PNG, published at the portfolio's `/charts/` route, goes directly above the table (owner, 17 Dec 2026, PLAT-190). Steps, size rule and PDF check: the `gemsforge-visuals` skill, **Google Docs: image and table**. A pending note appears only until the image is live; the Mermaid source stays beside the doc.
- **Where Google Docs images live** (decided 12 Dec 2026, owner decision card): on the portfolio Worker under an unguessable path, `/charts/<random id>.png`; docs copy the image in once when it is inserted. Anyone holding the exact link can view the chart, so charts never show secrets, client data or personal details. No index page lists them.
- **Style:** brand greens (#365e3c lines and borders, #e3ede4 fills, #1f2a22 text); top-to-bottom for procedures, left-to-right for data flows; 12 boxes at most, split bigger flows.

## 4. Example

```mermaid
flowchart LR
  A[Copy the template] --> B[Write with labels and short blocks]
  B --> C[Add the flowchart for any process]
  C --> D{Scannability check}
  D -- 0 violations --> E[Hand over and catalog]
  D -- violations --> B
```

**Caption:** every doc goes through the check before handoff; the monthly audit re-runs it.

**Example, a labelled paragraph:**

- **Fails:** ~~The staging Worker deploys on its own after a story merges.~~
- **Passes:** **When it deploys:** on its own, after a story merges into `staging`.
