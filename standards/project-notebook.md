# Project notebook standard

- **Status:** Decided 18 Dec 2026 (owner, "AI workspace suite" thread; see [decisions/0016](../decisions/0016-project-notebook.md) and [platform#194](https://github.com/GemsForge/platform/issues/194)).
- **Applies to:** every live page Claude keeps to remember a project for the owner, in any tool that hosts it (a Claude artifact, a dashboard, a Notion page).
- **Source:** the "AI workspace suite" dashboard of 18 Dec 2026, the first notebook.

**The short answer:** a project notebook is one live page that remembers a project for the owner. It says what was decided, what good looks like, what exists and how it works. It starts with three slots and gains the others only when a need repeats ([Earned structure](ai-workspace.md#the-philosophy-earned-structure)).

## 1. The slots

**The ten slots, in order**

| # | Slot | Question it answers | Kind | Where its data comes from | Changes | Needed |
|---|---|---|---|---|---|---|
| 1 | **At a glance** | What is this project, and where does it stand? | Status line and counts | One sentence typed by Claude; counts worked out from the rows | Sentence rarely; counts with every row | Required |
| 2 | **Waiting on you** | What do I need to decide? | List | The Open rows of the decision log, never typed separately | When a row opens or closes | Required |
| 3 | **Decision log** | What did we choose, and why? | Log, one row per area | Typed by Claude as decisions are made | Every working session | Required |
| 4 | **What we're making** | Which tools or deliverables, and where does each live? | Catalog | Typed by Claude, with a link to each item's home | When something is proposed or done | Optional |
| 5 | **Ideas from Claude** | What could we do better or make standard? | Cards | Typed by Claude | Now and then | Optional |
| 6 | **What good looks like** | What are we aiming for, and how will we know? | Reference: approach, criteria, outside sources | Typed by Claude, approved by the owner, plus a short ratings summary | Rarely; each version dated | Optional |
| 7 | **What exists** | What do we have today? | Catalog grouped by area, with counts | Pulled from where it really lives (for example Notion) | On a schedule | Optional |
| 8 | **How well it's going** | Which areas are good, weak or empty, and what's next? | Rating cards | Ratings typed by Claude, agreed with the owner, saved once; counts from slot 7 | After each check | Optional; needs slot 6 |
| 9 | **How it works** | How do the pieces fit together? | Diagrams with one key | Drawn by Claude | When the design changes | Optional |
| 10 | **Freshness** | Is this page up to date? | Status line on each pulled view | Written by the scheduled refresh | Every refresh | Required once anything is pulled |

- **Layout:** slots 1 to 5 share the first tab. Slots 6 to 9 each get their own tab once they exist. Freshness is a line, not a tab.
- **Starter version:** At a glance, Waiting on you and Decision log. Nothing else until a need repeats.
- **When to add the rest:** a rating is wanted (add 6, then 8); "what do we have?" keeps coming up (add 7 and 10); the same explanation keeps being given (add 9).

## 2. How it gets information across

**Rules: one copy**

| Rule | Pass when | How it's checked |
|---|---|---|
| **One row per area** | A changed decision updates its area's row and date; no area appears twice | Count rows per area in the log |
| **Ratings saved once** | Every view that shows a rating reads the same saved row | No rating text typed into a page |
| **Counts worked out, never typed** | Tiles, totals and "N items fill M areas" lines are computed from the rows | Change a row; every count follows |
| **Links to the real home** | Each item opens its Notion row or GitHub page; a missing link says "Not yet" | No blank link cells |
| **One writer** | Only Claude writes the saved rows | The page declares one writer |
| **Fixed order** | Every row has an order number and lists sort by it | Reload; the order is unchanged |

**Rules: plain words**

| Rule | Pass when | How it's checked |
|---|---|---|
| **"What this page is for" line** | Each tab opens with what it remembers and what the owner does with it | Read the top of every tab |
| **Fixed status words** | Decided, Proposed, Open (decisions); Done, Proposed (things made); Good, Weak, Empty (ratings). Open means it needs the owner | No other status words |
| **Colour is never alone** | Every coloured label carries its word | Read the page in greyscale |
| **Terms with the owner's example** | Each term shows one of the owner's own cases | Every key card has an example line |
| **One check per criterion** | Each criterion ends with a "Check:" question | Count criteria and checks |
| **Rating plus next step** | Each rating shows what's there and the smallest next step | No rating without both |
| **Full dates** | Dates read "18 Dec 2026"; anything that can go stale says when it was last checked | No relative dates |

**Rules: freshness**

| Rule | Pass when | How it's checked |
|---|---|---|
| **"Last refreshed" line** | Each pulled view says when it last ran, what changed and the next run | Read the line under each pulled view |
| **Refresh and calendar move together** | Pausing, moving or stopping the refresh does the same to its calendar event | Compare the schedule with the calendar |
| **Empty and broken states in words** | "Nothing waiting on you", "Failed to load"; "—" while loading, never a made-up number | Load with an empty list and a failed source |

**Rules: navigation and phone width**

| Rule | Pass when | How it's checked |
|---|---|---|
| **Long lists cut at 6** | A card shows 6 items, then "+N more on the X tab" | A list with 7+ items |
| **Filters on big catalogs** | Filter by type, plus an "only the problems" switch | Use both filters |
| **One diagram key** | Outline = files you write, filled = AI doing the work, dashed = triggers and access | Compare the key with each diagram |
| **Linkable tabs** | A link can open a tab or section directly | Open a tab link in a new window |
| **Sideways scroll in a box** | Up to 700px wide, wide tables and diagrams scroll in their own box with a "Swipe sideways" hint; the page never does | Phone screenshot at 390px |
| **Tight layout under 480px** | Tabs stretch to fill the row; cards use smaller padding | Phone screenshot at 390px |
| **Big tap targets** | Tabs, fold-outs and tiles are at least 44px tall | Measure in the phone screenshot |
| **Nothing pushes wider** | Long names wrap; tiles reflow to the screen | No horizontal page scroll in the screenshot |

## 3. How the data flows

**Where each tab gets its data**

```mermaid
%% title: Where each notebook tab gets its data
%% caption: Claude types the logs and ratings once; the refresh pulls what exists; every tab reads, none stores its own copy.
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Comfortaa, Verdana, sans-serif","fontSize":"15px","background":"#ffffff","textColor":"#1f2a22","primaryColor":"#f4f4f2","primaryTextColor":"#1f2a22","primaryBorderColor":"#365e3c","secondaryColor":"#ffffff","secondaryTextColor":"#1f2a22","secondaryBorderColor":"#5f6b66","tertiaryColor":"#ffffff","tertiaryTextColor":"#1f2a22","tertiaryBorderColor":"#5f6b66","lineColor":"#365e3c","clusterBkg":"#ffffff","clusterBorder":"#5f6b66","titleColor":"#1f2a22","edgeLabelBackground":"#ffffff","nodeTextColor":"#1f2a22","cScale0":"#365e3c","cScaleLabel0":"#ffffff","cScale1":"#e3ede4","cScaleLabel1":"#1f2a22","cScale2":"#f4f4f2","cScaleLabel2":"#1f2a22","cScale3":"#e3ede4","cScaleLabel3":"#1f2a22","cScale4":"#f4f4f2","cScaleLabel4":"#1f2a22","cScale5":"#e3ede4","cScaleLabel5":"#1f2a22","cScale6":"#f4f4f2","cScaleLabel6":"#1f2a22","cScale7":"#e3ede4","cScaleLabel7":"#1f2a22","cScale8":"#f4f4f2","cScaleLabel8":"#1f2a22","cScale9":"#e3ede4","cScaleLabel9":"#1f2a22","cScale10":"#f4f4f2","cScaleLabel10":"#1f2a22","cScale11":"#e3ede4","cScaleLabel11":"#1f2a22","cScalePeer0":"#365e3c","cScalePeer1":"#365e3c","cScalePeer2":"#365e3c","cScalePeer3":"#365e3c","cScalePeer4":"#365e3c","cScalePeer5":"#365e3c","cScalePeer6":"#365e3c","cScalePeer7":"#365e3c","cScalePeer8":"#365e3c","cScalePeer9":"#365e3c","cScalePeer10":"#365e3c","cScalePeer11":"#365e3c","cScaleInv0":"#365e3c","cScaleInv1":"#365e3c","cScaleInv2":"#365e3c","cScaleInv3":"#365e3c","cScaleInv4":"#365e3c","cScaleInv5":"#365e3c","cScaleInv6":"#365e3c","cScaleInv7":"#365e3c","cScaleInv8":"#365e3c","cScaleInv9":"#365e3c","cScaleInv10":"#365e3c","cScaleInv11":"#365e3c"},"flowchart":{"curve":"linear","padding":14,"nodeSpacing":36,"rankSpacing":44,"htmlLabels":true,"wrappingWidth":300,"useMaxWidth":false},"themeCSS":".cluster-label, .cluster-label span, .titleText, .section text, b, strong { font-family: Georgia, 'Times New Roman', serif; } .cluster-label span { font-weight: 700; } .edgeLabel { color: #5f6b66; } .eventWrapper { filter: none; }","timeline":{"useMaxWidth":false,"padding":8}}}%%
flowchart LR
  C["<b>Claude</b><br/>types as you work"]:::key --> D[("<b>Decision log</b><br/>one row per area")]
  C --> R[("<b>Ratings</b><br/>saved once")]
  N["<b>Real source</b><br/>for example Notion"] -. scheduled refresh .-> E[("<b>What exists</b><br/>pulled rows")]
  N -. same run .-> F[("<b>Last refresh</b><br/>time and next run")]
  D --> T1["<b>Decisions tab</b><br/>slots 1 to 5"]
  R --> T2["<b>How well it's going</b><br/>rating cards"]
  R -- short summary --> T3["<b>What good looks like</b><br/>criteria and sources"]
  E -- live counts --> T2
  E --> T4["<b>What exists tab</b><br/>grouped catalog"]
  F --> T4
  classDef key fill:#365e3c,stroke:#365e3c,color:#ffffff,font-weight:bold
```

**Caption:** Claude types the logs and ratings once; the refresh pulls what exists; every tab reads, none stores its own copy.

## 4. How to ask for one

- **Start one:** *"Make me a project notebook for [project], using `standards/project-notebook.md` in GemsForge/platform. Start with At a glance, Waiting on you and Decision log. Log every decision as we go, one row per area. Add a slot only when I ask or a need repeats, and tell me when you do."*
- **Add a slot:** *"Add What exists to the [project] notebook. Pull it from [Notion database], refresh it every [N] days at [time], and add a matching calendar event."*

## 5. Example

**Example, passing:** a notebook for a synthetic "Garden club newsletter" project opens with "A memory for choices about the newsletter." Its tiles read 2 Decided, 1 Open. Waiting on you lists the one Open row, "Who writes the intro". The log has one Schedule row, updated on 20 Dec 2026 from Proposed to Decided.

**Example, failing:**

- **Typed count:** ~~"3 decided" typed into the intro~~ → a count worked out from the rows.
- **Second row for an area:** ~~a new Schedule row added beside the old one~~ → the Schedule row updated.
- **Colour alone:** ~~a red dot for Empty~~ → a red-bordered label that says "Empty".
- **Silent refresh:** ~~the refresh paused, calendar event left in place~~ → both paused together.

## 6. Decisions and next steps

- **Decided, 18 Dec 2026:** the project notebook is a platform standard, not a skill. See [decisions/0016](../decisions/0016-project-notebook.md).
- **To do:** turn it into a skill only if asking for notebooks repeats (Earned structure, principle 2).
