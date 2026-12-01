# Tasks

## 1. Icon SVG definitions

- [ ] 1.1 Create `apps/webview-ui/src/components/icons.tsx` with a React component for each codicon icon needed: `send`, `debug-stop`, `check`, `close`, `history`, `add`, `copy`, `discard`, `trash`, `arrow-left`, `sign-in`, `sign-out`, `settings-gear`, `key`, `play`, `circle-slash`. Each component renders an `<svg>` with `width="16" height="16" viewBox="0 0 16 16" fill="currentColor" xmlns="http://www.w3.org/2000/svg"` and the `<path>` data from vscode-codicons.
- [ ] 1.2 Export each icon component by name.

## 2. Update button components

### 2.1 App.tsx (top bar)
- [ ] 2.1.1 Import `History` and `Add` icons.
- [ ] 2.1.2 History button: change to icon-only (remove "History" text, keep `title` and `aria-pressed`).
- [ ] 2.1.3 New chat button: change to icon-only (remove "New chat" text, keep `title`).

### 2.2 Composer.tsx (send/stop)
- [ ] 2.2.1 Import `Send` and `DebugStop` icons.
- [ ] 2.2.2 Send button: add `Send` icon before the "Send" text.
- [ ] 2.2.3 Stop button: add `DebugStop` icon before the "Stop" text.

### 2.3 PendingCard.tsx (approve/reject/question)
- [ ] 2.3.1 Import `Check`, `Close`, and `CircleSlash` icons.
- [ ] 2.3.2 Approve button: add `Check` icon before the "Approve" text.
- [ ] 2.3.3 Reject button: add `Close` icon before the "Reject" text.
- [ ] 2.3.4 "Don't answer" button: add `CircleSlash` icon before the text.

### 2.4 HistoryList.tsx (history view)
- [ ] 2.4.1 Import `ArrowLeft` and `Trash` icons.
- [ ] 2.4.2 Back button: change to icon-only (remove "Back" text, keep `title`).
- [ ] 2.4.3 Delete buttons: add `Trash` icon before the "Delete" text.
- [ ] 2.4.4 Delete all button: add `Trash` icon before the text.

### 2.5 CheckpointBar.tsx (undo)
- [ ] 2.5.1 Import `Discard` icon.
- [ ] 2.5.2 Undo button: add `Discard` icon before the text.

### 2.6 Markdown.tsx (copy code)
- [ ] 2.6.1 Import `Copy` icon.
- [ ] 2.6.2 Copy button: change to icon-only (remove "Copy" text, keep `title` and `aria-label`).

### 2.7 SignInGate.tsx (login)
- [ ] 2.7.1 Import `SignIn` icon.
- [ ] 2.7.2 Login button: add `SignIn` icon before the "Login" text.

### 2.8 MittrAccount.tsx (sign out)
- [ ] 2.8.1 Import `SignOut` icon.
- [ ] 2.8.2 Sign out button: add `SignOut` icon before the "Sign out" text.

### 2.9 AutoApproveBar.tsx (pause/resume)
- [ ] 2.9.1 Import `Play` and `DebugPause` icons.
- [ ] 2.9.2 Pause button (when on): add `DebugPause` icon before the text.
- [ ] 2.9.3 Resume button (when paused): add `Play` icon before the text.

### 2.10 SetupBanner.tsx (setup actions)
- [ ] 2.10.1 Import `Key` and `SettingsGear` icons.
- [ ] 2.10.2 Set API key button: add `Key` icon before the text.
- [ ] 2.10.3 Sign in button: add `SignIn` icon before the text.
- [ ] 2.10.4 Open settings buttons: add `SettingsGear` icon before the text.

### 2.11 Chips.tsx (chip toggles)
- [ ] 2.11.1 Import `Add` and `Discard` icons.
- [ ] 2.11.2 Replace the "×" text with `Discard` icon (icon-only, keep `aria-label`).
- [ ] 2.11.3 Replace the "+" text with `Add` icon (icon-only, keep `aria-label`).

### 2.12 MentionChips.tsx and SkillChip.tsx (remove chips)
- [ ] 2.12.1 Import `Discard` icon.
- [ ] 2.12.2 Replace the "×" text with `Discard` icon (icon-only, keep `aria-label`).

## 3. CSS updates

- [ ] 3.1 Add `.icon` class (or inline style) for icon SVGs: `width: 16px; height: 16px; flex-shrink: 0; display: inline-block;`
- [ ] 3.2 Update `button` base style to use `display: inline-flex; align-items: center; gap: 4px;` for icon + text layout.
- [ ] 3.3 Ensure icon-only buttons maintain the same padding as before (or adjust to keep the same hit area).
- [ ] 3.4 Verify that `.composer-controls .send`, `.composer-controls .stop`, `.stop`, and `.banner button` styles still work with the new layout.

## 4. Tests

- [ ] 4.1 `App.test.tsx` / `App.mittr.test.tsx`: update selectors that target History and New chat buttons (now icon-only).
- [ ] 4.2 `Composer.test.tsx`: update selectors for Send and Stop buttons (now have icon children).
- [ ] 4.3 `PendingCard.test.tsx`: update selectors for Approve and Reject buttons (now have icon children).
- [ ] 4.4 `HistoryList.test.tsx`: update selectors for Back, Delete, and Delete all buttons.
- [ ] 4.5 `CheckpointBar.test.tsx`: update selectors for Undo button.
- [ ] 4.6 `Markdown.test.tsx`: update selectors for Copy button.
- [ ] 4.7 `SignInGate.test.tsx`: update selectors for Login button.
- [ ] 4.8 `MittrAccount.test.tsx`: update selectors for Sign out button.
- [ ] 4.9 `AutoApproveBar.test.tsx`: update selectors for pause/resume button.
- [ ] 4.10 `SetupBanner.test.tsx`: update selectors for action buttons.
- [ ] 4.11 `Chips.test.tsx`, `MentionChips.test.tsx`, `SkillChip.test.tsx`: update selectors for chip toggle buttons.

## 5. Verification

- [ ] 5.1 `pnpm run compile` passes.
- [ ] 5.2 `pnpm test` passes (all webview-ui tests).
- [ ] 5.3 `pnpm run ci:local` passes (full CI check).
- [ ] 5.4 `openspec validate --strict --all` passes.
- [ ] 5.5 Manual verification in VS Code: open the chat sidebar at narrow width, verify all icons are visible, recognizable, and accessible.
