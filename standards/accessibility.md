# Accessibility

Target: **WCAG 2.2 AA** for every GemsForge interface.

- Contrast: 4.5:1 for body text, 3:1 for large text, icons and focus indicators. Semantic tokens are contrast-checked when they are built; don't override them with raw colours.
- One `<main>` and one `<h1>` per page; headings in order; landmarks labelled.
- Every control has an accessible name, a visible label, and a visible focus state. Touch targets are at least 44×44px on touch screens and phones; with a mouse, controls are at least 36px (`--target-min`).
- Everything works with a keyboard, in a logical focus order, with no traps. Dialogs move focus in and return it on close.
- Errors are announced and tied to their field; empty and loading states are described in text.
- Respect `prefers-reduced-motion` and `prefers-color-scheme`. Text scales to 200% without loss.
- Product-specific rules extend this file (for example Aura's `docs/ux/responsive-accessibility.md`); they never relax it.
