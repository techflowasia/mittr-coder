# Tasks

## 1. Visual foundation and transcript

- [ ] 1.1 Define theme-aware layout tokens and refresh app/header/transcript spacing and readable message measure; verify existing styles tests and no horizontal overflow at 320px.
- [ ] 1.2 Refine user/assistant turn hierarchy and markdown/code presentation without changing message semantics; add/update component tests for role distinction, code wrapping/scrolling, and copy action.
- [ ] 1.3 Restyle tool, approval, setup, history, account and status surfaces using existing theme variables; verify related component tests and focus/contrast behavior.

## 2. Composer and responsive behavior

- [ ] 2.1 Refresh composer surface and control hierarchy while preserving draft, attachment, mention, skill, send/stop and waiting behavior; verify Composer tests cover keyboard and disabled states.
- [ ] 2.2 Add/update responsive and accessibility checks for the full chat at 320px and light/dark/high-contrast theme tokens; verify no page-level horizontal scroll and keyboard-reachable controls.
- [ ] 2.3 Inspect the UI in the editor/webview at sidebar width, adjust spacing and document any visual decisions; verify screenshots/manual checklist covers empty, long conversation, approval, and streaming states.

## 3. Integration verification

- [ ] 3.1 Run webview tests and `pnpm run compile`; resolve visual-change regressions.
- [ ] 3.2 Run `pnpm test` and `openspec validate refresh-chat-ui-claude-style --strict`; confirm all requirements and scenarios are covered.
