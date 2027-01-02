# 0023. Code blocks are colored in every app

- **Status:** Accepted
- **Date:** 2027-01-02
- **Decided by:** the owner, in the [project thread](https://claude.ai/code/project/chan_01TVU4kYLQeY8LKZXJmbsZKE?thread=cmsg_01TVU4kYLQeY8LKZXJmbsZKE4BpbuntB2zBgf6Bx2CV5jb). Story: [platform#355](https://github.com/GemsForge/platform/issues/355).

## Context

- **The request:** "It looks good, but what happened to adding color to my code? Blocks. That should been enforced in gem life."
- **The cause:** no shared rule asked for it. Gem Life colored code in its page editor but not in chat answers, and Dev Wiki colored none.

## Decision

**Decided:** every GemsForge app colors its code blocks. The owner chose "Yes, do both" for this rule and for Gem Life's chat.

**Proposed by the agent:** the pass conditions and the check below.

| Rule | Pass when |
|---|---|
| **Colored** | A code block whose language is known shows its keywords, strings, comments and types in different colors |
| **Theme colors** | The colors are the app's code variables, never raw hex, each at least 4.5:1 on the block's background |
| **Same code** | Coloring never changes the text, and HTML in it stays text |
| **Readable first** | Code is plain until the coloring loads, and stays plain if it can't load or the language is unknown |
| **Code font** | Code uses a fixed-width font, so indents line up |

**Example:** a new "Snippets" screen shows a C# record. `public` is purple, the comment is gray and `"north"` is green, without the owner asking. A block of sample output stays plain.

**Out of scope:** inline code, error text, log output, and a client's site that has its own code style.

## Options considered

| Option | Why not |
|---|---|
| **Fix each app when it's noticed** | The owner would have to ask again for the next one |
| **Only write the rule down** | Without a check it gets skipped |
| **A shared code block in GemsForge/ui first** | Worth its own story; the rule doesn't have to wait for it |

## Consequences

- **Check:** `capture.mjs` in `verify-ui` lists each code block drawn in one color and fails the page. `--allow-plain-code` is for blocks that are plain on purpose, and the report says why.
- **Library:** use what the app already has. Dev Wiki and Gem Life both use `lowlight`, loaded only when a page shows code.
- **Existing apps:** [Dev Wiki](https://github.com/GemsForge/dev-wiki-api/issues/194) is done. [Gem Life's chat](https://github.com/GemsForge/GemsForgeAPI/issues/881) has its own story.
