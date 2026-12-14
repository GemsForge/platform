# 0011. The owner releases from the dashboard button

- **Status:** Accepted
- **Date:** 2026-12-14
- **Decided by:** the founder, in the Docs & Dashboards project ([thread](https://claude.ai/code/project/chan_01NSEceogCC9k2HDCTjav8JL?thread=cmsg_01NSEceogCC9k2HDCTjav8JLTFKt7zF5cJEQb6Uu8P3hnb)): "Could you add a button to release to production to my dashboard so I don't have to wait on you?"
- **Story:** #122 (workflow) and GemsForge/professional-portfolio#399 (button). Builds on 0002, 0005 and 0009.

## Context

- **What slowed releases:** every `staging` → `master` release waited for an agent to cut branches, open PRs and merge them (13 Dec 2026: eight repositories, two agents, most of a day).
- **What stays true:** a release PR into `master` still needs the owner's explicit approval (shared block, "Always require explicit human approval").

## Decision

- **The button is the approval:** pressing **Release to production** on the Owner Dashboard and confirming the listed repositories is the owner's approval to merge those release PRs.
- **The workflow does the writes:** the dashboard only dispatches `.github/workflows/release-to-production.yml` in GemsForge/platform with `owner/repo@<staging sha>`. The workflow opens the release story, the `chore/<issue>-release-<date>` branch and PR, waits for checks and merges with a merge commit.
- **Exact commits only:** a repository whose `staging` moved after the owner looked, whose `staging` checks are red or still running, or whose PR checks fail is not merged; its PR stays open.
- **Allowed repositories:** only those in `agents/release-targets.json`.
- **Agents can still release** when the owner asks in words; they follow the same steps.

**Example:** the owner sees *professional-portfolio: 3 commits, checks passed* and *ui: checks failed*. The dialog ticks only professional-portfolio. Confirming releases professional-portfolio at that exact commit; ui waits.

**How the button releases staging**

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Comfortaa, Verdana, sans-serif","fontSize":"15px","background":"#ffffff","textColor":"#1f2a22","primaryColor":"#f4f4f2","primaryTextColor":"#1f2a22","primaryBorderColor":"#365e3c","secondaryColor":"#ffffff","secondaryTextColor":"#1f2a22","secondaryBorderColor":"#5f6b66","tertiaryColor":"#ffffff","tertiaryTextColor":"#1f2a22","tertiaryBorderColor":"#5f6b66","lineColor":"#365e3c","clusterBkg":"#ffffff","clusterBorder":"#5f6b66","titleColor":"#1f2a22","edgeLabelBackground":"#ffffff","nodeTextColor":"#1f2a22","cScale0":"#365e3c","cScaleLabel0":"#ffffff","cScale1":"#e3ede4","cScaleLabel1":"#1f2a22","cScale2":"#f4f4f2","cScaleLabel2":"#1f2a22","cScale3":"#e3ede4","cScaleLabel3":"#1f2a22","cScale4":"#f4f4f2","cScaleLabel4":"#1f2a22","cScale5":"#e3ede4","cScaleLabel5":"#1f2a22","cScale6":"#f4f4f2","cScaleLabel6":"#1f2a22","cScale7":"#e3ede4","cScaleLabel7":"#1f2a22","cScale8":"#f4f4f2","cScaleLabel8":"#1f2a22","cScale9":"#e3ede4","cScaleLabel9":"#1f2a22","cScale10":"#f4f4f2","cScaleLabel10":"#1f2a22","cScale11":"#e3ede4","cScaleLabel11":"#1f2a22","cScalePeer0":"#365e3c","cScalePeer1":"#365e3c","cScalePeer2":"#365e3c","cScalePeer3":"#365e3c","cScalePeer4":"#365e3c","cScalePeer5":"#365e3c","cScalePeer6":"#365e3c","cScalePeer7":"#365e3c","cScalePeer8":"#365e3c","cScalePeer9":"#365e3c","cScalePeer10":"#365e3c","cScalePeer11":"#365e3c","cScaleInv0":"#365e3c","cScaleInv1":"#365e3c","cScaleInv2":"#365e3c","cScaleInv3":"#365e3c","cScaleInv4":"#365e3c","cScaleInv5":"#365e3c","cScaleInv6":"#365e3c","cScaleInv7":"#365e3c","cScaleInv8":"#365e3c","cScaleInv9":"#365e3c","cScaleInv10":"#365e3c","cScaleInv11":"#365e3c"},"flowchart":{"curve":"linear","padding":14,"nodeSpacing":36,"rankSpacing":44,"htmlLabels":true,"wrappingWidth":300,"useMaxWidth":false},"themeCSS":".cluster-label, .cluster-label span, .titleText, .section text, b, strong { font-family: Georgia, 'Times New Roman', serif; } .cluster-label span { font-weight: 700; } .edgeLabel { color: #5f6b66; } .eventWrapper { filter: none; }","timeline":{"useMaxWidth":false,"padding":8}}}%%
%% title: How the dashboard button releases staging
%% caption: One run per press. A red check, a moved staging or a refused merge stops that repository only; its PR stays open.
flowchart TB
  A[Owner presses Release to production]:::key --> B[Dashboard shows repos, commits<br/>and staging checks]
  B --> C{Owner confirms?}
  C -- no --> Z[Nothing runs]:::muted
  C -- yes --> D[Platform workflow gets<br/>repo@sha list]
  D --> E{staging unchanged<br/>and checks green?}
  E -- no --> X[Blocked: reason shown]:::todo
  E -- yes --> F[Release story, branch<br/>and PR into master]
  F --> G{PR checks pass?}
  G -- no --> X
  G -- yes --> H[Merge commit into master]:::done
  H --> I[Repo's own deploy runs]
  classDef key fill:#365e3c,stroke:#365e3c,color:#ffffff,font-weight:bold
  classDef done fill:#e3ede4,stroke:#365e3c,color:#1f2a22
  classDef todo fill:#fdf3c4,stroke:#5f6b66,color:#1f2a22,stroke-dasharray:5 3
  classDef muted fill:#ffffff,stroke:#5f6b66,color:#5f6b66
```

**Caption:** one run per press; a red check, a moved `staging` or a refused merge stops only that repository.

## Consequences

- **Secrets the owner adds:** `RELEASE_TOKEN` (and `RELEASE_TOKEN_GEMSFORGE_LLC` for GemsForge-LLC) in GemsForge/platform; `GITHUB_RELEASE_TOKEN` in the portfolio Worker. Without them the button and the workflow name the missing secret.
- **The workflow must be on `master`:** the dashboard dispatches it on platform's `master`, so it works after platform's next release.
- **Required reviews block:** a production ruleset that needs an approving review stops the merge; the owner merges that PR on GitHub.
