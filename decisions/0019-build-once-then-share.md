# 0019. A piece built in one app and worth reusing becomes a shared package

- **Status:** Accepted
- **Date:** 2026-12-31
- **Decided by:** the owner, in the Reusable Website project chat: "Use build once, worth reusing. The pdf writer is definitely is one." Story: #345.
- **Replaces:** one sentence of [0001](0001-dev-engine-ownership.md), "Shared utilities get a home only when two products need the same code." The rest of 0001 stands.

## Context

- **What the owner chose from:** a list of reusable pieces across the GemsForge apps. One group was built in one app and could serve others: online booking, engagement letters and the PDF writer (tax platform), the owner dashboard and brand kit (GemsForge Studio), and the block editor and table views (Gem Life).
- **The old rule:** 0001 made a piece wait for a second product. By then it had often been written twice.

## Decision

- **Decided:** a piece from that group moves to a shared package without waiting for a second product.
- **Decided:** the PDF writer is the first. It becomes `@gemsforge/pdf` in [GemsForge/ui](https://github.com/GemsForge/ui/issues/285).

**How it was read:** the owner's words name the group and one piece. That the whole group is meant, and that 0001's two-product rule no longer holds it back, is the agent's reading. The owner confirms it by approving this record.

**Not decided:** the order of the other pieces. It is proposed to the owner, and none moves before the owner picks it.

## How a piece is shared

**Proposed by the agent:** these rules follow the way Messages is shared.

| Rule | Pass when |
|---|---|
| **Follow Messages** | The package holds the rules, and any screens. Each site keeps its own data, theme and sign-in |
| **No one's brand** | The defaults are plain. GemsForge or client colors, names and words come from the site |
| **Nothing breaks** | The first app switches to the package with the same result, and a test holds it |
| **Own tools stay in** | The owner dashboard and brand kit may be shared between GemsForge apps, never shipped to a client site |

**Example:** the tax platform's PDF writer had one client's colors in its code. In the package they are an option, and black and gray are the default. The site passes its own colors, and its signed letters keep the same bytes.

## Options considered

| Option | Why not |
|---|---|
| **Wait for a second product (0001)** | The same piece gets written twice, then has to be combined |
| **Move the whole group at once** | Each move touches a working app. One at a time can be checked and undone |

## Consequences

- **GemsForge/ui grows:** it also holds packages with no screens. It is public, so no client data, names or wording goes in.
- **Two stories for each piece:** one moves it, and the app it came from switches in a second story after the package is released.
