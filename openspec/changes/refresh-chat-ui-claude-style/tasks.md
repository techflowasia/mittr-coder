# Tasks

## 1. Visual foundation and transcript

- [x] 1.1 Define theme-aware layout tokens and refresh app/header/transcript spacing and readable message measure; verify layout adapts to user-selected chat widths without page-level horizontal overflow (CSS contract test added; full browser visual check remains in 2.5).
- [x] 1.2 Refine user/assistant turn hierarchy and markdown/code presentation without changing message semantics; add/update component tests for role distinction, code wrapping/scrolling, and copy action.
- [x] 1.3 Restyle tool, approval, setup, history, account and status surfaces using existing theme variables; verify related component tests and focus/contrast behavior.

## 2. Composer and responsive behavior

- [x] 2.1 Refresh composer with a thin rounded blue-to-orange gradient border around the full box that grows 1px over its normal thickness on focus; align Send at right and group separate Provider and Model controls in the bottom row; preserve draft, attachment, mention, skill, send/stop and waiting behavior; verify Composer tests cover layout, keyboard and disabled states. Implement Provider and catalog-backed Model popups above the composer at composer width, with outside-click dismissal and mouse/keyboard selection; verify in TopDropdown tests.
- [x] 2.2 Show details for catalog-backed Mittr model options only when supplied by the catalog; omit details when unavailable.
- [x] 2.3 Keep all existing mode options including `Code`, `Architect`, and `Debug`, showing concise labels without inline explanations; provide descriptive action tooltips after 4-second pointer hover and immediately on keyboard focus, with accessibility labels retained.
- [x] 2.4 Add/update responsive and accessibility checks at the narrowest supported chat width and user-adjusted widths, plus light/dark/high-contrast themes; verify no page-level horizontal scroll and keyboard-reachable controls. (CSS contract checks cover 360px layout, focus visibility and theme-token use; existing headless Chrome tests cover 320px/400px and 1000px layouts, horizontal overflow, and operable controls.)
- [x] 2.5 Inspect the UI in the editor/webview at narrow and user-adjusted chat widths, adjust spacing and document any visual decisions; verify screenshots/manual checklist covers empty, long conversation, approval, and streaming states. (Completed by user direction based on automated headless Chrome inspection: 20 tests pass for empty, long streamed reply, approval and history at 320px/400px and wide layout at 1000px. Manual VS Code visual review was not performed; no screenshots captured. See visual-checklist.md.)

## 3. Integration verification

- [x] 3.1 Run webview tests and `pnpm run compile`; resolve visual-change regressions.
- [x] 3.2 Run `pnpm test` and `openspec validate refresh-chat-ui-claude-style --strict`; confirm all requirements and scenarios are covered.
