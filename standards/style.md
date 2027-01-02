# Style standard

- **Status:** Decided 14 Dec 2026 (owner, Docs & Dashboards project; story [#110](https://github.com/GemsForge/platform/issues/110)).
- **Applies to:** everything any AI tool writes or sends for GemsForge: documents, emails, messages, sheets, diagrams, dashboards, PR bodies and issues.
- **Why it exists:** each tool only applies the style rules put in front of it. Codex and Claude Code read this through `AGENTS.md`; ChatGPT reads the paste-in text in section 4.

## The short answer

- **One page of pointers:** this file says which source rules each kind of output. It points to those sources; it doesn't copy them.
- **Fonts:** headings in **Georgia**; body in **Comfortaa** for Google Docs and Sheets. Email keeps its master template's fonts.
- **Colours:** the signature greens: `#1f2a22` text, `#365e3c` accent, `#5f6b66` secondary, `#f4f4f2` panels, white.
- **Colour meanings, documents only:** green `#365e3c` = Do, sage `#c5d6c6` = Automatic, deep green-black `#1f2a22` = Read, gold `#f0c46a` = Check, always with the word beside the colour. Rules: the `docs` skill.
- **Layout:** every doc is scannable (`standards/scannability.md`): labels, short blocks, a summary first.
- **Never:** an unstyled export, a blank new doc, default chart colours, or GemsForge marks on a client's final asset.

## 1. Where the style lives

| Source | What it rules | Where |
|---|---|---|
| **BRAND (Google Doc)** | Palette, logo, voice, branding by audience, contact roles, decision log. The authority when sources disagree | [BRAND](https://docs.google.com/document/d/1IltdRiHmGQZbzRMXBiH0Hfmc56eP2eb7fiTCk2Jka5I/edit), Drive › 04 Brand and Templates 🎨 › 02 GemsForge Templates 📄 |
| **Notes template** | Every plan, note, standard or reference Google Doc starts as a copy of it | [GemsForge_Notes_TEMPLATE](https://docs.google.com/document/d/1TOePI2r00BuZmKdaYnnAhp6wvPbkHpby3EQ4CLtcMUE/edit) |
| **Page criteria** | The 11 checks a Google Doc passes before handoff | [Notion page criteria](https://app.notion.com/p/434aeadaba77813a9d08f3daf753e4b5) |
| **Scannability standard** | Labels, paragraph length, emphasis key, flowcharts, examples | [standards/scannability.md](scannability.md) |
| **Email master** | Every styled email: signature-greens card, signature inside the card | [Email master](https://drive.google.com/file/d/1XbtIofmg2ZhmZBMYiDNBpN7LixwlYRm7/view) and [Gmail-safe signature v2](https://drive.google.com/file/d/1HIJsbVxx1YLqQtCadHXAmmi7DOqXxQoF/view); the `email` skill |
| **Email, docs and posts skills** | The step-by-step procedures for email, documents and social post drafts, for every agent | [skills/email](../skills/email/SKILL.md), [skills/docs](../skills/docs/SKILL.md) and [skills/posts](../skills/posts/SKILL.md) |
| **Visuals skill** | Mermaid theme, diagrams, dashboard kit | [skills/visuals](../skills/visuals/SKILL.md) |

## 2. Rules by output

| Output | Must look like | Check before handoff |
|---|---|---|
| **Google Doc** | A copy of the Notes template: running header, Georgia 24 title with green rule, green italic subtitle, meta line, "The short answer" grey box, numbered Georgia sections, bold-lead bullets, green-header striped tables with a bold first column. Body Comfortaa 10. Guides and how-tos use the colour meanings, with a small key near the top | The page criteria, in Print layout or an exported PDF |
| **Google Sheet** | Time Log style: Georgia titles and headers, `#365e3c` header row with white text, gridlines hidden, frozen header, Comfortaa body | Header frozen, no default fonts left |
| **Email** | Built from the email master, never free-form. Signature inside the card under the sign-off. Quick replies may be plain | Placeholders gone, signature once, links work |
| **Markdown, PR, issue** | Scannability rules; **Decided:** and **To do:** labels replace highlights | `node scripts/check-scannability.mjs <file>` |
| **Notion page** | Short headings, bold labels, coloured callouts, tables, Mermaid for flows | Scannability rules |
| **Diagram or chart** | The `visuals` brand theme; in a Google Doc, a From / To / How table under it | `check-visual.mjs`, then look at the render |
| **Image or graphic** | Signature greens on white or `#f4f4f2` (a picture inside a document may use the colour meanings), Georgia for any text in it; real screenshots over stock, with names, emails and IDs cropped out | Look at the exported image at full size |
| **Wireframe** | `design/wireframes.md`: ASCII layout plus Mermaid flows in the `visuals` theme; states, widths and focus order named (`design-brief` skill) | `check-visual.mjs` on each flow |
| **Prototype or app screen** | `@gemsforge/ui` components and `@gemsforge/tokens` variables, never raw hex; an app uses the size tokens, never fixed pixels, and only a marketing or long reading page sets `data-size="large"` ([decision 0020](../decisions/0020-app-size-by-default.md)); easy to scan by default: what needs you first, a grouped table with a Board button, strong status color said once, a picture or a word and never both in a table or board, a flow map ([decision 0021](../decisions/0021-scannable-app-screens.md)); code blocks are colored with the theme's code variables ([decision 0023](../decisions/0023-colored-code-blocks.md)); the product theme maps tokens and never redefines the brand layer | `verify-ui` skill: screenshots, axe, scan check, demo video, and up to 3 UI suggestions |
| **Dashboard** | The dashboard kit: header band, status key first, status pills with icon and word | Light and dark, desktop and phone, axe |
| **Client final asset** | The client's brand, no GemsForge marks (BRAND, "Branding by audience") | No GemsForge logo or colours inside |

**Voice, everywhere:** sentence case; short, warm, direct sentences; say what happened, what the reader does, and when. No jargon or stock sales language.

## 3. How to apply it

**Flowchart: choosing an output's style**

```mermaid
flowchart TB
  A[Know the output type] --> B{Client's final asset?}
  B -- yes --> C[Use the client's brand]
  B -- no --> D[Find its row in section 2]
  D --> E[Start from the named template]
  E --> F[Write with the scannability rules]
  F --> G{Passes its check?}
  G -- no --> F
  G -- yes --> H[Hand over]
```

**Caption:** every output starts from its template and passes its check before handoff.

### Example

- **Request:** "Send the client a status update and the plan as a doc."
- **Email:** copy the email master, write the update inside the card, put the signature under the sign-off.
- **Doc:** copy the Notes template, fill the short answer box first, keep Georgia headings and Comfortaa body, then check it against the page criteria.
- **Fails:** ~~a plain Gmail message with a Word file in Calibri attached~~.

## 4. Tools that can't read this repository

**What this covers:** ChatGPT (Custom instructions and Projects) and any chat assistant without repository access. Paste the text below; it fits ChatGPT's 1,500-character box on every plan. Keep it in step with this file.

**Box 1, about you:** paste into *What would you like ChatGPT to know about you?*

```text
I run GemsForge LLC, a digital solutions studio. Everything you write for me (emails, documents, messages, sheets) must use the GemsForge style. If a project has GemsForge files, they are the source of truth; the BRAND file wins when sources disagree.

Brand: colours #1f2a22 text, #365e3c accent and links, #5f6b66 secondary text, #f4f4f2 panels, white. Headings in Georgia. Body in Comfortaa for documents and sheets. In documents, colours have one meaning, always with the word beside them: green #365e3c Do, sage #c5d6c6 Automatic, #1f2a22 Read, gold #f0c46a Check. No other colours or fonts. Client final assets use the client's brand instead.

I read by scanning. Every paragraph and bullet starts with a short bold label. Paragraphs are 60 words or fewer, never more than 2 in a row before a list or table. Summary first, decisions and next steps last.
```

**Box 2, how to respond:** paste into *How would you like ChatGPT to respond?*

```text
Documents: start from the GemsForge Notes template file; never a blank or unstyled document. Keep its header, Georgia title with green rule, green italic subtitle, meta line, grey "The short answer" box, numbered Georgia headings, bold-lead bullets, and tables with a #365e3c header row and bold first column.

Emails: build from the GemsForge email master HTML, signature inside the card under the sign-off. Never send a plain or free-form styled email unless I ask for a quick reply.

Sheets: Georgia headers on a #365e3c row with white text, Comfortaa body, frozen header, no gridlines.

Processes of 3+ steps get a numbered list and a flowchart. Give a concrete example for each rule in guides. Sentence case, short, warm, direct. Ask before sending anything.
```

**ChatGPT Project files:** for longer rules, make a ChatGPT Project named "GemsForge" and upload these exports. The companion Google Doc *ChatGPT setup: GemsForge style* has the steps.
| File to upload | Export as |
|---|---|
| **BRAND** | PDF |
| **GemsForge_Notes_TEMPLATE** | `.docx` |
| **Page criteria** (Notion) | PDF or Markdown |
| **This file** and `standards/scannability.md` | Markdown |
| **Email master** and **Gmail-safe signature v2** | HTML |

## 5. Decisions

- **Decided (24 Dec 2026):** documents add sage and gold to the greens, and each colour has one meaning (owner, budget tracker guide chat, stories #327 and #329; recorded in the BRAND decision log).
- **Decided (14 Dec 2026):** Codex matches Claude on five uses: Reviewer evidence, brand on images, wireframes and prototypes, `@gemsforge/ui` with UI suggestions, the shared skills (posts added), and document updates through connectors set up per `standards/ai-workspace.md` (owner, Docs & Dashboards project, story #114).
- **Decided (14 Dec 2026):** one style standard here; `AGENTS.md` points to it, and ChatGPT gets the paste-in text and Project files (owner, Docs & Dashboards project, story #110).
- **Decided (12 Dec 2026):** body font Comfortaa for Google Docs and Sheets, Georgia headings (owner, Docs & Dashboards project; recorded in the page criteria and the BRAND decision log).
