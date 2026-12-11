# Tasks

## 1. Move the gear next to History

- [x] 1.1 In `App.tsx`, move the Settings button into the `topbar-actions` group, before History, keeping its label, title, `aria-pressed` and the feature check
- [x] 1.2 Update `App.test.tsx`: the top bar's heading comes first and the buttons read `Settings`, `History`, `New chat`; the other Settings tests still pass
- [x] 1.3 Remove the `.topbar-settings` rule and the `.topbar h1 { flex: 1 1 auto }` override that only existed for the old position, if nothing else uses them

## 2. The Settings page at 170 px

- [x] 2.1 `.setting-line` wraps (`flex-wrap`, `min-width: 0` on its children) so a control that does not fit moves below its name; selects and inputs in a row are limited to the row's width
- [x] 2.2 The Model group's Provider and Model controls wrap inside the page and no longer widen it
- [x] 2.3 Add a `styles.test.ts` check for these rules

## 3. The message box controls at 170 px

- [x] 3.1 `.composer-controls` wraps and its first group may take a full line, so Send moves to its own line when Mode, Provider and Model do not leave room; wide widths look the same as before
- [x] 3.2 Add a `styles.test.ts` check for the wrapping rule
- [x] 3.3 In `browser.e2e.test.ts`, add a 170 px case for the empty chat that asserts nothing sticks out and that no two of the Mode, Provider, Model and Send controls overlap; confirm it fails before the CSS change (mutation check) and passes after

## 4. Docs and verify

- [x] 4.1 Update the Settings page note in `docs/architecture.md` (the gear is next to History)
- [x] 4.2 Run `pnpm run compile` and `pnpm test` from the repo root and the webview-ui lint; compare any failure with unmodified `develop` before calling it unrelated
- [x] 4.3 In the editor (Extension Development Host, narrowest sidebar): the gear is next to History, the title is first, the message box controls do not overlap, and the Settings page shows Account, Model, Permissions, Behavior and Advanced with nothing cut off and no sideways scrollbar; record what was seen, with widths

  Observed in the Extension Development Host at the narrowest sidebar (about 170 px, the VS Code minimum): title first, then the gear, History and New chat on their own line; the message box shows Mode, Provider and Model stacked with Send on its own line, nothing overlapping; the Settings page shows Account, Model, Permissions, Behavior and Advanced with no sideways scrollbar, Sign out wrapping under the name, and the Model group (Provider, Model, Base URL) in one column. Not checked by eye: 200 px and 320 px in the editor (the 170, 200 and 260 px overlap tests in headless Chrome cover the message box; the Settings page cannot be opened there).
