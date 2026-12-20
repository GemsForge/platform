# Project keys

- **What a key is:** a 4–5 letter code for one repository. Put it in front of the issue number everywhere a story is named, so `PORT-399` says which project and which story at a glance.
- **Why one key per repository:** issue numbers restart in every repository. `platform#110` and `ui#110` are different stories, so they need different keys (`PLAT-110`, `GFUI-110`).
- **Decided:** owner, 17 Dec 2026 (`decisions/0014`). **Enforced by:** the GemsForge/.github commit, label and branch policies. **Machine copy:** `keys` in GemsForge/.github `scripts/commit-policy.json`; change both together.

## 1. The keys

| Key | Repository | Project |
|---|---|---|
| **AURA** | GemsForge/aura-logbook-api | Aura Logbook |
| **PORT** | GemsForge/professional-portfolio | Professional Portfolio and Owner Dashboard |
| **PLAT** | GemsForge/platform | Dev Engine: standards, skills, agent rules |
| **GFUI** | GemsForge/ui | Dev Engine: UI kit |
| **GHUB** | GemsForge/.github | Dev Engine: shared checks and workflows |
| **TMPL** | GemsForge/repo-template | Dev Engine: new-repository template |
| **GLIFE** | GemsForge/GemsForgeAPI | Gem Life Workspace (system of record) |
| **WIKI** | GemsForge/dev-wiki-api | DevWiki |
| **CTAX** | GemsForge-LLC/tax-client-platform | Capital Tax Pros |
| **NOTN** | GemsForge/cs-notion-automations | Notion Template Automation |
| **CHRMA** | GemsForge/Chromalock | Chromalock (inactive) |
| **SCRPT** | GemsForge-LLC/apps-script | Apps Script projects (private), such as the budget tracker's script |

**Reserved, no repository yet:** **BUDGT** (Budget Tracker), **HAIR** (Hair Care Log and its Shortcut workflow).
**Chats with no repository:** **GFOPS** for documentation, dashboard or business work that isn't a story.

## 2. Where the key goes

| Place | Form | Example |
|---|---|---|
| **Story title** | `type(scope): KEY-<issue> description` | `feat(dashboard): PORT-399 add release button` |
| **Commit subject** | same as the story title | `feat(dashboard): PORT-399 add release button` |
| **PR title** | same as the story title | `feat(dashboard): PORT-399 add release button` |
| **Branch** | `<type>/KEY-<issue>-<description>` | `feat/PORT-399-add-release-button` |
| **Release branch** | `chore/KEY-<issue>-release-<YYYY-MM-DD>` | `chore/PORT-526-release-2026-12-18` |
| **PR body** | unchanged: `Closes #<issue>` | `Closes #399` |
| **Chat or thread title** | `[KEY-<issue>] topic`, or `[KEY] topic` with no story | `[PORT-399] add release button`, `[GFOPS] tidy the doc catalog` |

**Why the PR body keeps `#`:** GitHub only links and closes an issue from `#399`. `PORT-399` becomes a link only where the repository has an autolink reference (Settings › Autolink references: prefix `PORT-`, URL `https://github.com/GemsForge/professional-portfolio/issues/<num>`, numeric). GitHub lists autolinks under its Pro, Team and Enterprise plans.

```mermaid
%% title: A keyed story reaches staging
%% caption: The title and branch carry the key; the PR body keeps GitHub’s issue reference.
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Comfortaa, Verdana, sans-serif","fontSize":"15px","background":"#ffffff","textColor":"#1f2a22","primaryColor":"#f4f4f2","primaryTextColor":"#1f2a22","primaryBorderColor":"#365e3c","secondaryColor":"#ffffff","secondaryTextColor":"#1f2a22","secondaryBorderColor":"#5f6b66","tertiaryColor":"#ffffff","tertiaryTextColor":"#1f2a22","tertiaryBorderColor":"#5f6b66","lineColor":"#365e3c","clusterBkg":"#ffffff","clusterBorder":"#5f6b66","titleColor":"#1f2a22","edgeLabelBackground":"#ffffff","nodeTextColor":"#1f2a22","cScale0":"#365e3c","cScaleLabel0":"#ffffff","cScale1":"#e3ede4","cScaleLabel1":"#1f2a22","cScale2":"#f4f4f2","cScaleLabel2":"#1f2a22","cScale3":"#e3ede4","cScaleLabel3":"#1f2a22","cScale4":"#f4f4f2","cScaleLabel4":"#1f2a22","cScale5":"#e3ede4","cScaleLabel5":"#1f2a22","cScale6":"#f4f4f2","cScaleLabel6":"#1f2a22","cScale7":"#e3ede4","cScaleLabel7":"#1f2a22","cScale8":"#f4f4f2","cScaleLabel8":"#1f2a22","cScale9":"#e3ede4","cScaleLabel9":"#1f2a22","cScale10":"#f4f4f2","cScaleLabel10":"#1f2a22","cScale11":"#e3ede4","cScaleLabel11":"#1f2a22","cScalePeer0":"#365e3c","cScalePeer1":"#365e3c","cScalePeer2":"#365e3c","cScalePeer3":"#365e3c","cScalePeer4":"#365e3c","cScalePeer5":"#365e3c","cScalePeer6":"#365e3c","cScalePeer7":"#365e3c","cScalePeer8":"#365e3c","cScalePeer9":"#365e3c","cScalePeer10":"#365e3c","cScalePeer11":"#365e3c","cScaleInv0":"#365e3c","cScaleInv1":"#365e3c","cScaleInv2":"#365e3c","cScaleInv3":"#365e3c","cScaleInv4":"#365e3c","cScaleInv5":"#365e3c","cScaleInv6":"#365e3c","cScaleInv7":"#365e3c","cScaleInv8":"#365e3c","cScaleInv9":"#365e3c","cScaleInv10":"#365e3c","cScaleInv11":"#365e3c"},"flowchart":{"curve":"linear","padding":14,"nodeSpacing":36,"rankSpacing":44,"htmlLabels":true,"wrappingWidth":300,"useMaxWidth":false},"themeCSS":".cluster-label, .cluster-label span, .titleText, .section text, b, strong { font-family: Georgia, 'Times New Roman', serif; } .cluster-label span { font-weight: 700; } .edgeLabel { color: #5f6b66; } .eventWrapper { filter: none; }","timeline":{"useMaxWidth":false,"padding":8}}}%%
flowchart TB
  A[Story 399<br/>Portfolio]:::key --> B[Title: PORT-399<br/>Add release button]
  B --> C[Branch: feat/PORT-399-add-release-button]
  C --> D[Commit and PR<br/>Use the story title]
  D --> E[PR body<br/>Closes #35;399]
  E --> F{Policies pass?}
  F -- yes --> G[Merge to staging]:::done
  F -- no --> H[Fix key or title]:::todo
  H --> D
%% GemsForge highlight classes. Paste below the diagram body; use at most one done and one todo per diagram section.
  %% key  = the lead box (the one thing the reader starts from)
  %% done = decided or done (green #e3ede4)          todo = to do, waiting or open (yellow #fdf3c4, dashed so it never relies on colour)
  %% muted = context the reader can skip (grey text)
  classDef key fill:#365e3c,stroke:#365e3c,color:#ffffff,font-weight:bold
  classDef done fill:#e3ede4,stroke:#365e3c,color:#1f2a22
  classDef todo fill:#fdf3c4,stroke:#5f6b66,color:#1f2a22,stroke-dasharray:5 3
  classDef muted fill:#ffffff,stroke:#5f6b66,color:#5f6b66
```

## 3. What the checks do

- **Wrong key fails:** `AURA-399` in a portfolio PR fails with "This repository's key is PORT".
- **Branch must match the title:** `feat/PORT-400-…` with a `PORT-399` title fails.
- **Transition:** `#399` titles and `feat/399-…` branches still pass until **1 Jan 2027** (`hashFormUntil`), so work already open can land. After that, the `#` title fails.
- **Not checked by CI:** chat titles. Agents fix them on their own (below).
- **Chat titles are automatic:** at the start of every chat, and again when the chat's story becomes clear, the agent checks its title. If it isn't `[KEY-<issue>] topic` (or `[KEY] topic` with no story), the agent renames it with the `rename-chat` skill, without being asked.
- **Tools that can't rename (Codex):** put the right title on its own line in the first reply.
- **Example:** a chat titled "release button" working on portfolio story #399 becomes `[PORT-399] Add release button`.

## 4. Adding or changing a key

- **New repository:** pick 4–5 capitals that no other key starts with (GitHub autolink prefixes can't overlap). Add it here and to `keys` in GemsForge/.github `scripts/commit-policy.json` in the same change, plus a decision-log line in this file's section 5.
- **Never reuse a retired key**, so old commit subjects stay unambiguous.

## 5. Change log

| Date | Change | Decided by |
|---|---|---|
| 17 Dec 2026 | First keys (this table) | Owner, Docs & Dashboards project thread "Set project keys for stories and commits" |
| 17 Dec 2026 | Agents rename chats to the key format automatically | Owner, same thread: "The rename should be auto too" |
