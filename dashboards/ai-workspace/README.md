# AI Workspace dashboard

**What it is:** the "AI Workspace Jobs and Roles" dashboard as one page that works in two places: published in Claude, and on your own computer for Codex or a plain browser.

**Decided:** Codex gets the same dashboard with live numbers (owner, 15 Dec 2026, thread "Make the AI Workspace dashboard update live", [story #154](https://github.com/GemsForge/platform/issues/154)).

## Open it on your computer

1. **Sign in once:** `gh auth status` must show you signed in.
2. **Start it:** from the platform folder, run `node dashboards/ai-workspace/serve.mjs`.
3. **Open it:** go to `http://127.0.0.1:4173`. The first numbers arrive in about 2 minutes.
4. **Stop it:** press Ctrl+C in that terminal.

- **Example:** `node dashboards/ai-workspace/serve.mjs --port 4200 --every 60` serves on port 4200 and gathers again every hour.
- **Ask Codex:** "Run the AI Workspace dashboard from the platform repo and open it."

**Where the dashboard gets its numbers**

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Comfortaa, Verdana, sans-serif","fontSize":"15px","background":"#ffffff","textColor":"#1f2a22","primaryColor":"#f4f4f2","primaryTextColor":"#1f2a22","primaryBorderColor":"#365e3c","secondaryColor":"#ffffff","secondaryTextColor":"#1f2a22","secondaryBorderColor":"#5f6b66","tertiaryColor":"#ffffff","tertiaryTextColor":"#1f2a22","tertiaryBorderColor":"#5f6b66","lineColor":"#365e3c","clusterBkg":"#ffffff","clusterBorder":"#5f6b66","titleColor":"#1f2a22","edgeLabelBackground":"#ffffff","nodeTextColor":"#1f2a22","cScale0":"#365e3c","cScaleLabel0":"#ffffff","cScale1":"#e3ede4","cScaleLabel1":"#1f2a22","cScale2":"#f4f4f2","cScaleLabel2":"#1f2a22","cScale3":"#e3ede4","cScaleLabel3":"#1f2a22","cScale4":"#f4f4f2","cScaleLabel4":"#1f2a22","cScale5":"#e3ede4","cScaleLabel5":"#1f2a22","cScale6":"#f4f4f2","cScaleLabel6":"#1f2a22","cScale7":"#e3ede4","cScaleLabel7":"#1f2a22","cScale8":"#f4f4f2","cScaleLabel8":"#1f2a22","cScale9":"#e3ede4","cScaleLabel9":"#1f2a22","cScale10":"#f4f4f2","cScaleLabel10":"#1f2a22","cScale11":"#e3ede4","cScaleLabel11":"#1f2a22","cScalePeer0":"#365e3c","cScalePeer1":"#365e3c","cScalePeer2":"#365e3c","cScalePeer3":"#365e3c","cScalePeer4":"#365e3c","cScalePeer5":"#365e3c","cScalePeer6":"#365e3c","cScalePeer7":"#365e3c","cScalePeer8":"#365e3c","cScalePeer9":"#365e3c","cScalePeer10":"#365e3c","cScalePeer11":"#365e3c","cScaleInv0":"#365e3c","cScaleInv1":"#365e3c","cScaleInv2":"#365e3c","cScaleInv3":"#365e3c","cScaleInv4":"#365e3c","cScaleInv5":"#365e3c","cScaleInv6":"#365e3c","cScaleInv7":"#365e3c","cScaleInv8":"#365e3c","cScaleInv9":"#365e3c","cScaleInv10":"#365e3c","cScaleInv11":"#365e3c"},"flowchart":{"curve":"linear","padding":14,"nodeSpacing":36,"rankSpacing":44,"htmlLabels":true,"wrappingWidth":300,"useMaxWidth":false},"themeCSS":".cluster-label, .cluster-label span, .titleText, .section text, b, strong { font-family: Georgia, 'Times New Roman', serif; } .cluster-label span { font-weight: 700; } .edgeLabel { color: #5f6b66; } .eventWrapper { filter: none; }","timeline":{"useMaxWidth":false,"padding":8}}}%%
flowchart LR
  gather["gather.mjs<br/>reads GitHub"] --> cloud["Claude: scheduled run<br/>writes artifact storage"]
  gather --> local["Your computer: serve.mjs<br/>keeps snapshot.json"]
  cloud --> p1["Page open in Claude"]
  local --> p2["Page at 127.0.0.1"]
  classDef key fill:#365e3c,stroke:#365e3c,color:#ffffff,font-weight:bold
  classDef done fill:#e3ede4,stroke:#365e3c,color:#1f2a22
  classDef todo fill:#fdf3c4,stroke:#5f6b66,color:#1f2a22,stroke-dasharray:5 3
  classDef muted fill:#ffffff,stroke:#5f6b66,color:#5f6b66
```

**Caption:** where the dashboard gets its numbers. The same gather feeds both copies.

## What works where

| Part | In Claude | On your computer |
|---|---|---|
| **Numbers** | Scheduled run, 4 times a day | Gathered at start, then every 4 hours while running |
| **Refresh now** | Sends a comment to Claude | Runs the gather on this computer |
| **Renewal dates** | Saved in Claude's storage | Saved in `.local/renewals.json`, on this computer only |
| **Scheduled-task runs** | Shown with last and next run | Not available; the map shows the fixed schedule |

- **Example:** a renewal date saved in Claude does not appear on your computer; enter it once in each place.

## How it connects

- **Trigger:** you (or Codex) start `serve.mjs`; the page asks it for `data.json` every minute, and Refresh now posts to `refresh`.
- **Reads:** GitHub through `gh api`, read-only, for platform, ui, repo-template, dev-wiki-api, professional-portfolio and .github.
- **Writes:** only `.local/snapshot.json` and `.local/renewals.json` next to the script. Both are untracked.
- **Live copy:** this folder in your checkout of platform. Merging a change reaches your computer when you pull `staging`.
- **Claude's copy:** the same `index.html`, published by a Claude thread as the artifact. Merging here doesn't republish it; the thread that changes the page publishes it.
- **Safety:** the server listens on 127.0.0.1 only and refuses requests from other sites.

## Rules for changing the page

- **One page:** change `index.html` here and publish the same file to Claude. Don't keep two versions.
- **No dates in the file:** renewal dates stay in storage, never in `index.html`. `npm test` checks this.
- **Example:** to add a tile, edit `index.html`, run `npm test`, open the local server to check it, then ask Claude to publish the file.
