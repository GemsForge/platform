# Budget tracker scripts

- **Status:** imported 20 Dec 2026 from the template's bound Apps Script project, version 1.9.0 ([PLAT-253](https://github.com/GemsForge/platform/issues/253)).
- **What it is:** the Apps Script code that builds the GemsForge Custom Budget Tracker Template: its tabs, formatting, menus, entry forms, mobile page and monthly booklet.
- **Schema:** the fields these scripts build are documented in [the budget tracker schema](../../standards/schemas/budget-tracker.md).

**The short answer:** this folder is the master copy of the tracker's code. The template workbook runs a copy of it. A change here reaches the workbook only after `clasp push`, and only with the owner's yes.

## 1. Files

**One job per file.** The list matches the header in `BudgetTracker.js`.

| File | Holds |
|---|---|
| **BudgetTracker.js** | Menu, setup, rebuild and shared constants |
| **Tabs.js** | Builds the Accounts, Services, Budget, Transactions, Settings and Calculations tabs |
| **Dashboard.js** | The Dashboard tab and the spending source |
| **Layout.js** | Table and column layout helpers |
| **Theme.js** | Palettes, appearance and formatting |
| **EntryForms.js** | Sidebar and data entry actions |
| **EntryPage.html** | Sidebar and mobile page markup |
| **WebApp.js, WebCache.js** | The mobile dashboard and its cache |
| **Booklet.js, Booklet*.html** | The monthly booklet (PDF), its fonts and mark |
| **SampleData.js** | Fictional sample rows for the Load sample data menu item |
| **HelpNotes.js** | In-sheet help notes |
| **Changelog.js** | Version history (Keep a Changelog, Semantic Versioning) |
| **appsscript.json** | Apps Script manifest |

## 2. How it connects

**Flowchart: change to template**

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Comfortaa, Verdana, sans-serif","fontSize":"15px","background":"#ffffff","textColor":"#1f2a22","primaryColor":"#f4f4f2","primaryTextColor":"#1f2a22","primaryBorderColor":"#365e3c","secondaryColor":"#ffffff","secondaryTextColor":"#1f2a22","secondaryBorderColor":"#5f6b66","tertiaryColor":"#ffffff","tertiaryTextColor":"#1f2a22","tertiaryBorderColor":"#5f6b66","lineColor":"#365e3c","clusterBkg":"#ffffff","clusterBorder":"#5f6b66","titleColor":"#1f2a22","edgeLabelBackground":"#ffffff","nodeTextColor":"#1f2a22","cScale0":"#365e3c","cScaleLabel0":"#ffffff","cScale1":"#e3ede4","cScaleLabel1":"#1f2a22","cScale2":"#f4f4f2","cScaleLabel2":"#1f2a22","cScale3":"#e3ede4","cScaleLabel3":"#1f2a22","cScale4":"#f4f4f2","cScaleLabel4":"#1f2a22","cScale5":"#e3ede4","cScaleLabel5":"#1f2a22","cScale6":"#f4f4f2","cScaleLabel6":"#1f2a22","cScale7":"#e3ede4","cScaleLabel7":"#1f2a22","cScale8":"#f4f4f2","cScaleLabel8":"#1f2a22","cScale9":"#e3ede4","cScaleLabel9":"#1f2a22","cScale10":"#f4f4f2","cScaleLabel10":"#1f2a22","cScale11":"#e3ede4","cScaleLabel11":"#1f2a22","cScalePeer0":"#365e3c","cScalePeer1":"#365e3c","cScalePeer2":"#365e3c","cScalePeer3":"#365e3c","cScalePeer4":"#365e3c","cScalePeer5":"#365e3c","cScalePeer6":"#365e3c","cScalePeer7":"#365e3c","cScalePeer8":"#365e3c","cScalePeer9":"#365e3c","cScalePeer10":"#365e3c","cScalePeer11":"#365e3c","cScaleInv0":"#365e3c","cScaleInv1":"#365e3c","cScaleInv2":"#365e3c","cScaleInv3":"#365e3c","cScaleInv4":"#365e3c","cScaleInv5":"#365e3c","cScaleInv6":"#365e3c","cScaleInv7":"#365e3c","cScaleInv8":"#365e3c","cScaleInv9":"#365e3c","cScaleInv10":"#365e3c","cScaleInv11":"#365e3c"},"flowchart":{"curve":"linear","padding":14,"nodeSpacing":36,"rankSpacing":44,"htmlLabels":true,"wrappingWidth":300,"useMaxWidth":false},"themeCSS":".cluster-label, .cluster-label span, .titleText, .section text, b, strong { font-family: Georgia, 'Times New Roman', serif; } .cluster-label span { font-weight: 700; } .edgeLabel { color: #5f6b66; } .eventWrapper { filter: none; }","timeline":{"useMaxWidth":false,"padding":8}}}%%
flowchart TB
  A["<b>Pull live first</b><br/>clasp pull, compare with Git"]:::key --> B["<b>Change and commit</b><br/>story branch, PR to staging"]
  B --> C["<b>Push to a test copy</b><br/>owner's yes"]
  C --> D["<b>Check the test copy</b><br/>sample data, every tab"]
  D --> E["<b>Push to the template</b><br/>owner's second yes"]
  classDef key fill:#365e3c,stroke:#365e3c,color:#ffffff,font-weight:bold
```

**Caption:** Git is the master; the template changes only on the last step.

- **Trigger:** the owner, or an agent with the owner's yes, runs `clasp push` from this folder.
- **Reads:** nothing at push time; the scripts read the workbook they are bound to when they run.
- **Writes:** `clasp push` replaces every file in the target Apps Script project.
- **Live copy:** the Apps Script project bound to the GemsForge Custom Budget Tracker Template. Merging into `staging` doesn't reach it.
- **Copies already made:** a workbook copied from the template keeps the code it had on the day it was copied. A push to the template doesn't update it.

## 3. Set up and push

**Steps table.** Run from this folder, in the order of the flowchart above.

| Step | What to do | Pass when |
|---|---|---|
| **Sign in once** | The owner runs `clasp login`; agents never handle the credentials | `clasp list` works |
| **Point at a project** | Copy `.clasp.json.example` to `.clasp.json` and fill in the Script ID (Apps Script › Project Settings) | `.clasp.json` stays out of Git |
| **Pull live first** | `clasp pull` into a scratch folder and compare with this folder | No differences, or the live change is brought into Git first |
| **Push** | `clasp push` to a test copy, check it, then to the template on the owner's yes (see the `apps-script-release` skill) | The test copy builds every tab with sample data |
| **Roll back** | Check out the previous commit of this folder and `clasp push`, or restore a version under Apps Script › Project history | The template shows the previous version |

**Example.** A change adds a Notes column to Services. The agent pulls the live template (no differences), commits the change, pushes to a copy named "Tracker test", loads sample data and checks that Services shows the new column. The owner says yes, and the agent pushes to the template.

## 4. Inventory of copies

**Checked 20 Dec 2026** with `clasp list` and a Drive title search. Workbooks were not opened.

| Copy | Kind | Script version | Status |
|---|---|---|---|
| **GemsForge Custom Budget Tracker Template** | Workbook, bound script | 1.9.0 | Current: imported here |
| **GemsForge Budget Dashboard (Sample)** | Standalone script project | 1.7.1 | Old |
| **GemsForge Budget Dashboard (Sample)** | Workbook | Not checked | Unknown |
| **GemsForge Budget Dashboard (Demo)** and **(Demo v1.2)** | Workbooks | Not checked | Unknown |
| **Workbooks titled "(Obsolete)"** | Workbooks | Not checked | Old, by title |
| **Personal copies** | Workbooks with real data | Not checked | Out of scope: never pulled or pushed by agents |

- **Nothing deleted:** no copy was moved, renamed or deleted.
- **To do:** the owner decides whether to archive the old and unknown copies.

## 5. Differences from the live template

- **One comment:** `Dashboard.js` line 8 names "the shared reference tracker" instead of a person's tracker. Code is unchanged; the template matches after the next push.

## 6. Never

- **No real data:** no balances, account numbers, names or private workbook links in this folder. Sample data stays fictional.
- **No IDs in Git:** Script IDs, file IDs and web app URLs live in `.clasp.json` or Script Properties, never in a committed file.
- **No push without a yes:** never push to the template, or to a copy with real data, without the owner's yes.
