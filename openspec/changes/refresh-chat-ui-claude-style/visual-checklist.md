# Visual inspection checklist — refresh-chat-ui-claude-style

## Automated headless Chrome inspection

Run against the built web page served by `mittr serve` using the repository's Playwright/Chrome end-to-end suite.

- [x] Empty chat fits at 320px and 400px viewport widths.
- [x] Long streamed assistant reply, unbroken text and wide code block fit at 320px and 400px.
- [x] Approval card with a wide diff fits and Reject remains clickable at 320px and 400px.
- [x] History and footer controls fit at 320px and 400px.
- [x] Wide layout remains centered and readable at 1000px.
- [x] Reply streaming and Stop/retry behavior pass in the browser suite.
- [x] Light and dark browser color schemes are covered by the browser suite.

Command: `pnpm --filter @mittr/cli test -- --grep "The web page"`

Result: **20 passing** (19 seconds); this was repeated during integration verification with the full `pnpm test` run, including the same browser coverage. This is headless browser verification, not a manual editor/webview visual review. The suite checks layout fit and interactions; it does not save screenshots.

## Manual VS Code/webview review — still required

Capture screenshots and inspect the actual editor/webview at the narrowest supported width and a user-adjusted wider width. Mark each item only after visual review:

- [ ] Empty conversation: spacing, centering and composer alignment.
- [ ] Long conversation: transcript measure, scrolling, code blocks and composer placement.
- [ ] Approval request: card hierarchy, diff readability, action visibility and focus treatment.
- [ ] Streaming response: text/tool status rhythm, Stop control and scrolling.
- [ ] Narrow and wider user-adjusted chat widths: no clipped controls or awkward wrapping.
- [ ] Light, dark and high-contrast editor themes: readable text, borders and focus indicators.

Screenshots/evidence: not captured in this automated environment.

Task 2.5 remains open until the manual review above is completed and any resulting spacing adjustments are applied.
