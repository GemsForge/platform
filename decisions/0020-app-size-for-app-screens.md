# 0020. App screens use the library's app size

- **Status:** Accepted
- **Date:** 2027-01-01
- **Decided by:** the owner, in the [Dev Wiki project thread](https://claude.ai/code/project/chan_01TVU4kYLQeY8LKZXJmbsZKE?thread=cmsg_01TVU4kYLQeY8LKZXJmbsZKETLrAoMJDUjgBuVjopdNcNV): picked "Add an app size that each app turns on". Story: [platform#347](https://github.com/GemsForge/platform/issues/347).

## Context

- **The complaint:** "My only complaint is how large everything is built in the web view during development. [...] I shouldn't have to scroll the page."
- **The cause:** the library's default sizes suit a marketing page (17px text, 44 to 76px page titles, 44px controls), and no rule told an app to use anything else. Each app picked its own sizes.

## Decision

- **Decided:** `@gemsforge/tokens` has an app size that each app turns on. New apps start compact.
- **Decided:** existing apps and marketing pages look the same until the owner switches them. Dev Wiki switches first.

**Proposed by the agent:** the exact sizes, and the check below.

| Rule | Pass when |
|---|---|
| **Turn it on** | A new app sets `data-size="app"` on `<html>` |
| **Use the tokens** | The app's own CSS uses `--fs-*`, `--space-*` and `--target-min`, not fixed pixels |
| **The page stays still** | At 1280×800 the page doesn't scroll. Long content scrolls in its own pane, with the header in view |
| **Phones and touch** | Phones scroll as a normal page, and controls are 44px |

**Example:** a new dashboard sets `<html data-size="app">`. `capture.mjs` then fails it if its page scrolls at 1280×800. A marketing page leaves the attribute out and may scroll.

## Options considered

| Option | Why not |
|---|---|
| **Make compact the default** | Every site shrinks at its next library update, and marketing pages must opt out |
| **Only write the rule down** | Each app still sets its own sizes by hand |

## Consequences

- **Where the values live:** `packages/tokens/tokens/sizes.json` in [GemsForge/ui](https://github.com/GemsForge/ui/issues/289), not here.
- **Existing apps:** each one switches in its own story, when the owner asks.
