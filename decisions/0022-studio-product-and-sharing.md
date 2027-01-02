# 0022. The tax platform is the site we sell, and the studios share their editors

- **Status:** Accepted
- **Date:** 2027-01-02
- **Decided by:** the owner, who chose "Yes to both" on a decision card in the Reusable Website project chat. One of the two was the three recommendations in the [studio audit](https://claude.ai/artifact/4CGwLkPKMWh58CwYMdHXU1), and they approved the base and add-on list the same day. Story: #353.
- **Replaces:** part of the portfolio's [12 Dec 2026 decision](https://github.com/GemsForge/professional-portfolio/blob/staging/docs/decisions/0002-portfolio-ownership-and-shared-studio.md), only where it keeps the content editor and image manager in the portfolio. The rest of it stands.

## Context

- **Two candidates:** the portfolio and the tax platform both described themselves as the reusable site.
- **Same work twice:** each studio has its own content editor and image manager, so a fix in one never reaches the other.

## Decision

| Question | Decided |
|---|---|
| **Which site is sold?** | The tax platform (GemsForge-LLC/tax-client-platform). The portfolio stays the owner's own site |
| **How are features sold?** | A base plan plus add-ons |
| **Are the editors shared?** | Yes. The content editor and image manager are shared between both studios |
| **What is in the base plan?** | Messages, Settings, Images and website editing |
| **What is an add-on?** | Booking, engagement letters, email template editing, extra Messages features, reviews and the tax calendar |

**Example:** a new client buys the base plan and one add-on. They get the tax platform with that add-on on, not a custom build and not a copy of the portfolio.

## How it is built

**Proposed by the agent:** these come from the audit, and each row is confirmed in the story that builds it.

| Topic | Proposal |
|---|---|
| **Who sets the plan** | The owner sets each client's plan and add-ons, and the server enforces them. A client's own switches work only inside the plan |
| **Turning a feature off** | It hides the feature and never deletes data |
| **Sharing the editors** | Packages that follow [0019](0019-build-once-then-share.md): shared rules and screens, while each site keeps its own data, theme and sign-in |

**Not decided:** prices.

## Options considered

| Option | Why not |
|---|---|
| **Sell the portfolio** | It is the owner's own site, and its repository is public. The tax platform already deploys per client |
| **Fixed packages only** | A client who wants one extra would need a bigger package or a custom build |
| **Keep two editors** | Every fix is made twice, or reaches only one studio |

## Consequences

- **Own stories:** nothing moves without one, and production changes still need the owner's yes.
- **Client sites stay neutral:** shared packages carry no GemsForge branding, and the owner dashboard and brand kit never ship to a client.
- **To do:** add a note in the portfolio's 12 Dec decision that points here.
