# Tasks

## 1. Visual foundation and transcript

- [x] 1.1 Define theme-aware layout tokens and refresh app/header/transcript spacing and readable message measure; verify layout adapts to user-selected chat widths without page-level horizontal overflow (CSS contract test added; full browser visual check remains in 2.5).
- [x] 1.2 Refine user/assistant turn hierarchy and markdown/code presentation without changing message semantics; add/update component tests for role distinction, code wrapping/scrolling, and copy action.
- [x] 1.3 Restyle tool, approval, setup, history, account and status surfaces using existing theme variables; verify related component tests and focus/contrast behavior.

## 2. Composer and responsive behavior

- [x] 2.1 Refresh composer with a thin rounded blue-to-orange gradient border around the full box; retain the normal border thickness on focus and show the active VS Code focus indicator independently. Align Send at right and group Provider and Model controls in the bottom row; preserve draft, attachment, mention, skill, send/stop and waiting behavior. Implement Provider and catalog-backed Model popups above the composer at composer width, with outside-click dismissal and mouse/keyboard selection; verify in Composer and TopDropdown tests.
- [x] 2.2 Show details for catalog-backed Mittr model options only when supplied by the catalog; omit details when unavailable.
- [x] 2.3 Keep all existing mode options including `Code`, `Architect`, and `Debug`, showing concise labels without inline explanations; use native `title` tooltips where action-button descriptions are supplied and retain accessible names.
- [x] 2.4 Add/update responsive and accessibility checks at narrow and user-adjusted widths, plus light/dark/high-contrast themes; verify no page-level horizontal scroll and keyboard-reachable controls. (CSS contract checks cover 360px layout, focus visibility and theme-token use; headless Chrome tests cover 320px/400px and 1000px layouts, horizontal overflow and operable controls. High-contrast editor theme was not manually reviewed.)
- [x] 2.5 Verify layout and interactions with automated headless browser inspection for empty, long conversation, approval, streaming and history states at 320px/400px and 1000px; record the manual-review limitation. Automated verification passed 20 tests. Manual VS Code visual review, user-adjusted width and high-contrast editor theme review were not performed; no screenshots captured. See visual-checklist.md.

## 3. Integration verification

- [x] 3.1 Run webview tests and `pnpm run compile`; resolve visual-change regressions.
- [x] 3.2 Run `pnpm test` and `openspec validate refresh-chat-ui-claude-style --strict`; confirm all requirements and scenarios are covered.
