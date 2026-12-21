# My AI Kit extras: adding new skills to your AI helper

**What this is:** a plugin for Codex, the AI helper in the ChatGPT app, that adds extra skills to your GemsForge AI kit. GemsForge adds a skill here when it's ready and emails you when there is something new. You add the plugin once; updates come through it.

**What's in it today:**

| Skill | What it does | Try asking |
|---|---|---|
| `make-a-template` | Makes templates you reuse (letters, checklists, emails, forms) from your brand file, checks your `Templates` folder first, and keeps a list of them in `Templates/My templates.md` | "Make me a template for thank-you letters." |

**What it never does:** it saves nothing without your yes, never invents a piece of your brand (such as a logo or phone number), never uses a real client's details in a sample, and never sends anything for you.

**Before you start:** your AI kit is set up (see the walkthrough that came with it). Templates work best in a business workspace, which has the `Templates` and `Brand kit` folders.

## Add the plugin

**This step goes online:** the kit setup itself never goes online, but this step does. Codex downloads the plugin from GemsForge's public page on GitHub. You do these clicks yourself; Codex can't do them for you.

**Adding My AI Kit extras:**
```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Comfortaa, Verdana, sans-serif","fontSize":"15px","background":"#ffffff","textColor":"#1f2a22","primaryColor":"#f4f4f2","primaryTextColor":"#1f2a22","primaryBorderColor":"#365e3c","secondaryColor":"#ffffff","secondaryTextColor":"#1f2a22","secondaryBorderColor":"#5f6b66","tertiaryColor":"#ffffff","tertiaryTextColor":"#1f2a22","tertiaryBorderColor":"#5f6b66","lineColor":"#365e3c","clusterBkg":"#ffffff","clusterBorder":"#5f6b66","titleColor":"#1f2a22","edgeLabelBackground":"#ffffff","nodeTextColor":"#1f2a22","cScale0":"#365e3c","cScaleLabel0":"#ffffff","cScale1":"#e3ede4","cScaleLabel1":"#1f2a22","cScale2":"#f4f4f2","cScaleLabel2":"#1f2a22","cScale3":"#e3ede4","cScaleLabel3":"#1f2a22","cScale4":"#f4f4f2","cScaleLabel4":"#1f2a22","cScale5":"#e3ede4","cScaleLabel5":"#1f2a22","cScale6":"#f4f4f2","cScaleLabel6":"#1f2a22","cScale7":"#e3ede4","cScaleLabel7":"#1f2a22","cScale8":"#f4f4f2","cScaleLabel8":"#1f2a22","cScale9":"#e3ede4","cScaleLabel9":"#1f2a22","cScale10":"#f4f4f2","cScaleLabel10":"#1f2a22","cScale11":"#e3ede4","cScaleLabel11":"#1f2a22","cScalePeer0":"#365e3c","cScalePeer1":"#365e3c","cScalePeer2":"#365e3c","cScalePeer3":"#365e3c","cScalePeer4":"#365e3c","cScalePeer5":"#365e3c","cScalePeer6":"#365e3c","cScalePeer7":"#365e3c","cScalePeer8":"#365e3c","cScalePeer9":"#365e3c","cScalePeer10":"#365e3c","cScalePeer11":"#365e3c","cScaleInv0":"#365e3c","cScaleInv1":"#365e3c","cScaleInv2":"#365e3c","cScaleInv3":"#365e3c","cScaleInv4":"#365e3c","cScaleInv5":"#365e3c","cScaleInv6":"#365e3c","cScaleInv7":"#365e3c","cScaleInv8":"#365e3c","cScaleInv9":"#365e3c","cScaleInv10":"#365e3c","cScaleInv11":"#365e3c"},"flowchart":{"curve":"linear","padding":14,"nodeSpacing":36,"rankSpacing":44,"htmlLabels":true,"wrappingWidth":300,"useMaxWidth":false},"themeCSS":".cluster-label, .cluster-label span, .titleText, .section text, b, strong { font-family: Georgia, 'Times New Roman', serif; } .cluster-label span { font-weight: 700; } .edgeLabel { color: #5f6b66; } .eventWrapper { filter: none; }","timeline":{"useMaxWidth":false,"padding":8}}}%%
%% title: Adding My AI Kit extras
%% caption: Four steps, about 2 minutes, once. Updates come through the same plugin.
flowchart LR
  A[<b>Open Plugins</b><br/>ChatGPT app, Settings]:::key --> B[<b>Add the marketplace</b><br/>GemsForge/platform]
  B --> C[<b>Install the extras</b><br/>My AI Kit extras]
  C --> D[<b>Ask for a template</b><br/>in a new chat]:::done
  classDef key fill:#365e3c,stroke:#365e3c,color:#ffffff,font-weight:bold
  classDef done fill:#e3ede4,stroke:#365e3c,color:#1f2a22
```

1. **Open Plugins:** in the ChatGPT app, choose **ChatGPT › Settings…** in the menu bar, then **Plugins** under **Integrations**.
2. **Add the marketplace:** choose **Add**, then **Add a marketplace**, and fill in:
   - **Source:** `GemsForge/platform`
   - **Git ref:** `master`
   - **Sparse paths:** leave it empty
   - **Then:** choose **Add marketplace**. The app opens the **Personal** plugins page.
3. **Install the extras:** on the **Personal** page, choose **+** next to **My AI Kit extras**. The app says "My AI Kit extras plugin installed".
4. **Start a new chat:** open your workspace folder as usual and ask "Make me a template for thank-you letters." Codex sees a new skill only in a new chat.

**Example:** after step 3, **My AI Kit extras** shows the GemsForge logo and its page lists the skill **Make A Template**, and asking "Show me my templates" in a new chat lists what is in `Templates/My templates.md`, or offers to start the list.

**Screens change:** if your screen looks different, ask Codex "Where do I add a plugin marketplace?" and tell it what you see.

## Get updates

**After a GemsForge email:** when GemsForge emails you about a new skill, try these in order and stop as soon as the new skill shows. Each one was tested in the ChatGPT app (version 26.1215, Plus plan, 21 Dec 2026).

**Getting a new skill:**
```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Comfortaa, Verdana, sans-serif","fontSize":"15px","background":"#ffffff","textColor":"#1f2a22","primaryColor":"#f4f4f2","primaryTextColor":"#1f2a22","primaryBorderColor":"#365e3c","secondaryColor":"#ffffff","secondaryTextColor":"#1f2a22","secondaryBorderColor":"#5f6b66","tertiaryColor":"#ffffff","tertiaryTextColor":"#1f2a22","tertiaryBorderColor":"#5f6b66","lineColor":"#365e3c","clusterBkg":"#ffffff","clusterBorder":"#5f6b66","titleColor":"#1f2a22","edgeLabelBackground":"#ffffff","nodeTextColor":"#1f2a22","cScale0":"#365e3c","cScaleLabel0":"#ffffff","cScale1":"#e3ede4","cScaleLabel1":"#1f2a22","cScale2":"#f4f4f2","cScaleLabel2":"#1f2a22","cScale3":"#e3ede4","cScaleLabel3":"#1f2a22","cScale4":"#f4f4f2","cScaleLabel4":"#1f2a22","cScale5":"#e3ede4","cScaleLabel5":"#1f2a22","cScale6":"#f4f4f2","cScaleLabel6":"#1f2a22","cScale7":"#e3ede4","cScaleLabel7":"#1f2a22","cScale8":"#f4f4f2","cScaleLabel8":"#1f2a22","cScale9":"#e3ede4","cScaleLabel9":"#1f2a22","cScale10":"#f4f4f2","cScaleLabel10":"#1f2a22","cScale11":"#e3ede4","cScaleLabel11":"#1f2a22","cScalePeer0":"#365e3c","cScalePeer1":"#365e3c","cScalePeer2":"#365e3c","cScalePeer3":"#365e3c","cScalePeer4":"#365e3c","cScalePeer5":"#365e3c","cScalePeer6":"#365e3c","cScalePeer7":"#365e3c","cScalePeer8":"#365e3c","cScalePeer9":"#365e3c","cScalePeer10":"#365e3c","cScalePeer11":"#365e3c","cScaleInv0":"#365e3c","cScaleInv1":"#365e3c","cScaleInv2":"#365e3c","cScaleInv3":"#365e3c","cScaleInv4":"#365e3c","cScaleInv5":"#365e3c","cScaleInv6":"#365e3c","cScaleInv7":"#365e3c","cScaleInv8":"#365e3c","cScaleInv9":"#365e3c","cScaleInv10":"#365e3c","cScaleInv11":"#365e3c"},"flowchart":{"curve":"linear","padding":14,"nodeSpacing":36,"rankSpacing":44,"htmlLabels":true,"wrappingWidth":300,"useMaxWidth":false},"themeCSS":".cluster-label, .cluster-label span, .titleText, .section text, b, strong { font-family: Georgia, 'Times New Roman', serif; } .cluster-label span { font-weight: 700; } .edgeLabel { color: #5f6b66; } .eventWrapper { filter: none; }","timeline":{"useMaxWidth":false,"padding":8}}}%%
%% title: Getting a new skill
%% caption: Upgrade first. Restart only if the skill is still missing; re-adding is the last resort.
flowchart TB
  A[<b>Upgrade the marketplace</b><br/>Settings, Plugins, Marketplace]:::key --> B{<b>New skill listed?</b>}
  B -- yes --> E[<b>Start a new chat</b><br/>the skill is ready]:::done
  B -- no --> C[<b>Restart the app</b><br/>quit, then open it]
  C --> D{<b>New skill listed?</b>}
  D -- yes --> E
  D -- no --> F[<b>Remove, then add again</b><br/>the My AI Kit extras marketplace]
  F --> E
  classDef key fill:#365e3c,stroke:#365e3c,color:#ffffff,font-weight:bold
  classDef done fill:#e3ede4,stroke:#365e3c,color:#1f2a22
```

1. **Upgrade the marketplace:** choose **ChatGPT › Settings…**, then **Plugins** under **Integrations**, then the **Marketplace** tab. Choose **Upgrade** next to **My AI Kit extras**. The new version arrives in a few seconds.
2. **Still missing? Restart the app:** quit the ChatGPT app (**ChatGPT › Quit ChatGPT**) and open it again. It fetches the new version as it starts.
3. **Re-add it as a last resort:** on the **Marketplace** tab, choose the bin next to **My AI Kit extras** and confirm (**Remove** or **Uninstall & remove**). Add it again and choose **+** as in [Add the plugin](#add-the-plugin). Your templates stay where they are.
4. **Start a new chat:** Codex sees a new skill only in a new chat.

**Example:** GemsForge emails "New skill: thank-you notes". You choose **Upgrade** on the **Marketplace** tab, open **My AI Kit extras** from the **Plugins** page, and its **Skills** list now shows the new skill. In a new chat you ask for a thank-you note.

**What doesn't bring updates:** these were tested and left the old version in place.

- **The refresh button:** the circle of arrows at the top of the **Plugins** page doesn't fetch a new version.
- **Uninstalling and installing again:** **Disconnect**, then **+**, installs the same old version again.
- **Waiting:** the app didn't fetch the new version on its own in the 3 minutes tested; it does when it restarts.

**Still missing?** Tell GemsForge which skills Codex lists, and we'll walk you through it.

- **To check:** ask Codex "Which kit extras do I have?" It lists the skills the plugin gave it.

## Your files stay yours

**What an update never touches:** the plugin holds only skills. Updating or removing it never changes your workspace, your templates, your `Templates/My templates.md` list, your brand file or your rules.

- **Removing it:** open **My AI Kit extras** on the **Plugins** page, choose **…**, then **Disconnect**. Your templates stay where they are.
- **Your own skills:** skills you made with `make-a-skill` (names starting with `my-`) are separate and stay as they are.

## For GemsForge

**Where the parts live:** the marketplace file is `.agents/plugins/marketplace.json` at the top of this repository, because Codex reads a Git marketplace only there. The plugin file is `.codex-plugin/plugin.json` in this folder, and skills are in `skills/`. `test/client-plugin.test.mjs` checks them.

- **Adding a skill:** add `skills/<name>/SKILL.md` in the kit's skill layout (frontmatter, What I can ask for, How you work, Never, Example), add a row to "What's in it today" above, then email clients once it reaches `master`.
- **Names:** a skill is never named like a kit skill and never starts with `my-`, which is kept for the client's own skills (the plugin's own name, `my-ai-kit-extras`, isn't a skill). Keep the marketplace and plugin `name` as `my-ai-kit-extras`, or installed copies stop matching.
- **One copy:** a skill lives either in the kit or here, never in both.
- **Versions:** `plugin.json` has no `version`, so each released commit on `master` counts as a new version. Clients get it with **Upgrade** or a restart of the app (tested in PLAT-279), so the update email links to "Get updates" above.
