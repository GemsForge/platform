# 0020. The UI library is app-sized by default

- **Status:** Accepted
- **Date:** 2027-01-01
- **Decided by:** the owner, in the [Dev Wiki project thread](https://claude.ai/code/project/chan_01TVU4kYLQeY8LKZXJmbsZKE?thread=cmsg_01TVU4kYLQeY8LKZXJmbsZKETLrAoMJDUjgBuVjopdNcNV). Story: [platform#347](https://github.com/GemsForge/platform/issues/347).

## Context

- **The complaint:** "My only complaint is how large everything is built in the web view during development. [...] I shouldn't have to scroll the page."
- **The cause:** the library's default sizes suited a marketing page (17px text, 44 to 76px page titles, 44px controls), and no rule told an app to use anything else. Each app picked its own sizes.

## Decision

- **Decided:** the small app size is the library's default. The owner first picked an opt-in app size, then saw both sizes and changed it: "That normal size is ridiculously large." and "I like your suggestion, but that should be the default, not compact."

**Proposed by the agent:** the exact sizes, keeping the old sizes as an opt-in, and the check below.

| Rule | Pass when |
|---|---|
| **Use the tokens** | The app's own CSS uses `--fs-*`, `--space-*` and `--target-min`, not fixed pixels |
| **The page stays still** | At 1280×800 an app's page doesn't scroll. Long content scrolls in its own pane, with the header in view |
| **Phones and touch** | Phones scroll as a normal page, and controls are 44px |
| **Long pages say so** | A long page at the normal size, such as a report, is captured with `--allow-scroll` and the report says why |
| **Large is the exception** | Only a marketing, client or long reading page sets `data-size="large"` on `<html>` |

**Example:** a new dashboard sets nothing and gets 14px text. `capture.mjs` fails it if its page scrolls at 1280×800. A landing page sets `<html data-size="large">` and may scroll.

## Options considered

| Option | Why not |
|---|---|
| **An app size each app turns on** | Picked first, then replaced: the normal size stayed too large |
| **Only write the rule down** | Each app still sets its own sizes by hand |

## Consequences

- **Where the values live:** `packages/tokens/tokens/scales.json` (default) and `sizes.json` (large) in [GemsForge/ui](https://github.com/GemsForge/ui/issues/289), not here.
- **Existing apps:** each one gets smaller when it takes the next library version, in its own story. `data-size="large"` keeps its old look.
