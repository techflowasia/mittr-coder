# Tasks

## 1. CSS Styling Updates

- [ ] 1.1 Update `.suggestion-bar` gap from 6px to 8px in `apps/webview-ui/src/styles.css` and verify the visual spacing looks balanced
- [ ] 1.2 Update `.suggestion-bar button` padding from 6px 8px to 8px 10px and border-radius from 6px to 4px, then verify buttons match the dropdown option styling
- [ ] 1.3 Update `.suggestion-bar button:hover` to use `--vscode-list-activeSelectionBackground` and `--vscode-list-activeSelectionForeground` instead of `--vscode-button-secondaryHoverBackground`, then verify hover effect matches the provider picker

## 2. Animation Implementation

- [ ] 2.1 Add CSS transition for opacity and transform on `.suggestion-bar` (200ms ease), then verify the bar fades in smoothly when suggestions appear
- [ ] 2.2 Add CSS transition for opacity and transform on `.suggestion-bar` (200ms ease), then verify the bar fades out smoothly when dismissed or hidden
- [ ] 2.3 Test animations with `prefers-reduced-motion` media query to ensure accessibility, then verify animations are disabled when user prefers reduced motion

## 3. Visual Testing

- [ ] 3.1 Test suggestion bar at sidebar width (320px) with long suggestions, then verify wrapping works correctly and buttons don't overflow
- [ ] 3.2 Test suggestion bar with multiple VS Code themes (light, dark, high contrast), then verify hover effects and colors work correctly in all themes
- [ ] 3.3 Test keyboard navigation through suggestion buttons, then verify focus states are visible and match the hover effect quality

## 4. Integration Testing

- [ ] 4.1 Run `pnpm run compile` and verify no TypeScript errors
- [ ] 4.2 Run `pnpm test` and verify all existing tests pass
- [ ] 4.3 Manually test the complete flow: receive suggestions, hover over buttons, click a suggestion, verify message box fills correctly, then verify dismiss button works

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.