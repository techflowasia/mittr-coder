# Tasks

## 1. Icon SVG definitions

- [x] 1.1 Create `apps/webview-ui/src/components/icons.tsx` with a React component for each codicon icon needed: `send`, `debug-stop`, `check`, `close`, `history`, `add`, `copy`, `discard`, `trash`, `arrow-left`, `sign-in`, `sign-out`, `settings-gear`, `key`, `play`, `circle-slash`. Each component renders an `<svg>` with `width="16" height="16" viewBox="0 0 16 16" fill="currentColor" xmlns="http://www.w3.org/2000/svg"` and the `<path>` data from vscode-codicons. (`settings-gear` is a 24x24 codicon; it is drawn in a 16x16 box with its path scaled by `scale(0.666667)`.)
- [x] 1.2 Export each icon component by name.

## 2. Update button components

### 2.1 App.tsx (top bar)
- [x] 2.1.1 Import `History` and `Add` icons.
- [x] 2.1.2 History button: change to icon-only (remove "History" text, keep `title` and `aria-pressed`).
- [x] 2.1.3 New chat button: change to icon-only (remove "New chat" text, keep `title`).

### 2.2 Composer.tsx (send/stop)
- [x] 2.2.1 Import `Send` and `DebugStop` icons.
- [x] 2.2.2 Send button: add `Send` icon before the "Send" text.
- [x] 2.2.3 Stop button: add `DebugStop` icon before the "Stop" text.

### 2.3 PendingCard.tsx (approve/reject/question)
- [x] 2.3.1 Import `Check`, `Close`, and `CircleSlash` icons.
- [x] 2.3.2 Approve button: add `Check` icon before the "Approve" text.
- [x] 2.3.3 Reject button: add `Close` icon before the "Reject" text.
- [x] 2.3.4 "Don't answer" button: add `CircleSlash` icon before the text.

### 2.4 HistoryList.tsx (history view)
- [x] 2.4.1 Import `ArrowLeft` and `Trash` icons.
- [x] 2.4.2 Back button: change to icon-only (remove "Back" text, keep `title`).
- [x] 2.4.3 Delete buttons: add `Trash` icon before the "Delete" text.
- [x] 2.4.4 Delete all button: add `Trash` icon before the text.

### 2.5 CheckpointBar.tsx (undo)
- [x] 2.5.1 Import `Discard` icon.
- [x] 2.5.2 Undo button: add `Discard` icon before the text.

### 2.6 Markdown.tsx (copy code)
- [x] 2.6.1 Import `Copy` icon.
- [x] 2.6.2 Copy button: change to icon-only (remove "Copy" text, keep `title` and `aria-label`).

### 2.7 SignInGate.tsx (login)
- [x] 2.7.1 Import `SignIn` icon.
- [x] 2.7.2 Login button: add `SignIn` icon before the "Login" text.

### 2.8 MittrAccount.tsx (sign out)
- [x] 2.8.1 Import `SignOut` icon.
- [x] 2.8.2 Sign out button: add `SignOut` icon before the "Sign out" text.

### 2.9 AutoApproveBar.tsx (pause/resume)
- [x] 2.9.1 Import `Play` and `DebugPause` icons.
- [x] 2.9.2 Pause button (when on): add `DebugPause` icon before the text.
- [x] 2.9.3 Resume button (when paused): add `Play` icon before the text.

### 2.10 SetupBanner.tsx (setup actions)
- [x] 2.10.1 Import `Key` and `SettingsGear` icons.
- [x] 2.10.2 Set API key button: add `Key` icon before the text.
- [x] 2.10.3 Sign in button: add `SignIn` icon before the text.
- [x] 2.10.4 Open settings buttons: add `SettingsGear` icon before the text.

### 2.11 Chips.tsx (chip toggles)
- [x] 2.11.1 Import `Add` and `Discard` icons.
- [x] 2.11.2 Replace the "×" text with `Discard` icon (icon-only, keep `aria-label`).
- [x] 2.11.3 Replace the "+" text with `Add` icon (icon-only, keep `aria-label`).

### 2.12 MentionChips.tsx and SkillChip.tsx (remove chips)
- [x] 2.12.1 Import `Discard` icon.
- [x] 2.12.2 Replace the "×" text with `Discard` icon (icon-only, keep `aria-label`).

## 3. CSS updates

- [x] 3.1 Add `.icon` class (or inline style) for icon SVGs: `width: 16px; height: 16px; flex-shrink: 0; display: inline-block;`
- [x] 3.2 Update `button` base style to use `display: inline-flex; align-items: center; gap: 4px;` for icon + text layout.
- [x] 3.3 Ensure icon-only buttons maintain the same padding as before (or adjust to keep the same hit area).
- [x] 3.4 Verify that `.composer-controls .send`, `.composer-controls .stop`, `.stop`, and `.banner button` styles still work with the new layout.

## 4. Tests

- [x] 4.1 `App.test.tsx` / `App.mittr.test.tsx`: update selectors that target History and New chat buttons (now icon-only).
- [x] 4.2 `Composer.test.tsx`: update selectors for Send and Stop buttons (now have icon children).
- [x] 4.3 `PendingCard.test.tsx`: update selectors for Approve and Reject buttons (now have icon children).
- [x] 4.4 `HistoryList.test.tsx`: update selectors for Back, Delete, and Delete all buttons.
- [x] 4.5 `CheckpointBar.test.tsx`: update selectors for Undo button.
- [x] 4.6 `Markdown.test.tsx`: update selectors for Copy button.
- [x] 4.7 `SignInGate.test.tsx`: update selectors for Login button.
- [x] 4.8 `MittrAccount.test.tsx`: update selectors for Sign out button.
- [x] 4.9 `AutoApproveBar.test.tsx`: update selectors for pause/resume button.
- [x] 4.10 `SetupBanner.test.tsx`: update selectors for action buttons.
- [x] 4.11 `Chips.test.tsx`, `MentionChips.test.tsx`, `SkillChip.test.tsx`: update selectors for chip toggle buttons.

## 5. Verification

- [x] 5.1 `pnpm run compile` passes.
- [x] 5.2 `pnpm test` passes (all webview-ui tests).
- [x] 5.3 `pnpm run ci:local` passes (full CI check).
- [x] 5.4 `openspec validate --strict --all` passes.
- [x] 5.5 Manual verification in VS Code: open the chat sidebar at narrow width, verify all icons are visible, recognizable, and accessible.
