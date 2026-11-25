# Design

## Context

See `proposal.md` for motivation and `specs/chat-panel/spec.md` for the user-facing requirements. The chat is a React webview in `apps/webview-ui`; `App.tsx` composes feature components and `styles.css` styles the transcript, cards, and footer. Styling must continue to use VS Code theme tokens, respect the webview CSP, and retain a usable narrow sidebar layout.

## Goals / Non-Goals

**Goals:** Establish visual consistency across the transcript, header, composer, and existing cards without changing message or host behavior.

**Non-Goals:** New chat interactions, persistent settings, provider/protocol changes, external assets, or a pixel-for-pixel recreation of another product.

## Decisions

1. **Use layout and CSS before changing component behavior.** Prefer CSS variables and selectors around existing components; make only small markup changes where semantic grouping or accessibility requires them. This keeps state/event behavior stable and avoids touching protocol or host code. Alternative: replace the chat shell and component tree wholesale; rejected due to regression risk and unnecessary scope.
2. **Build on VS Code theme variables.** Use existing editor, input, button, panel, focus, and description tokens; introduce only derived CSS variables with fallbacks. Alternative: hard-coded brand palette; rejected because it would diverge from editor themes and high contrast.
3. **Use a centered, bounded transcript measure and a distinct composer surface.** The transcript should feel spacious while remaining within a narrow sidebar; the composer remains in the existing footer flow and must not cover messages. Alternative: fixed desktop-width column or floating overlay composer; rejected because the extension must remain usable at the narrowest supported chat width and keep all cards scrollable.
4. **Give the composer a two-accent rounded outline and a compact control rail.** Use a thin rounded theme-aware gradient border around the full composer, transitioning from blue on the left to orange on the right, with contrast-safe fallbacks. On focus, increase the border thickness by 1px over its normal thickness and preserve the VS Code focus indicator independently of the gradient. Place Send at the right and group the separate Provider and Model controls in the bottom row. Use a custom popup for Provider and for catalog-backed Model options; position each above and match the width of the composer, close it on outside interaction, and support mouse and keyboard selection. Show catalog model details only when present, without placeholder copy. Keep all existing mode labels, including `Code`, `Architect`, and `Debug`, concise and without inline descriptions; expose action explanations as tooltips after a 4-second pointer-hover delay and immediately on keyboard focus rather than inline descriptions. Allow the chat layout to flex to the width selected by the user; do not impose a fixed minimum sidebar width.
5. **Validate visual structure with existing component tests and targeted responsive/style tests.** Add assertions for semantic roles, focus, and narrow layout where feasible; use screenshots/manual inspection for theme and spacing. Alternative: snapshot-only testing; rejected because it poorly validates accessibility and responsive behavior.

## Risks / Trade-offs

- [Visual CSS changes accidentally affect approval/tool cards] → Scope selectors to app regions and run the complete webview and extension test suites.
- [Theme tokens vary or are absent in high-contrast themes] → Keep fallbacks, preserve non-color role labels/borders, and test theme-token defaults.
- [Narrow sidebar becomes crowded] → Use responsive spacing and verify at the narrowest supported chat width and at user-adjusted widths without page-level horizontal overflow.
- [A polished layout shifts vertical space away from the transcript] → Keep the composer in normal flex layout and verify scroll behavior with long conversations.

## Migration Plan

No migration is required. Rollback by reverting the webview markup/CSS change; no persisted data or protocol changes are introduced.
