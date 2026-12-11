# Proposal

## Why

Two problems were found while checking the Settings page in the editor at the narrowest sidebar the editor allows (about 170 px, the minimum width VS Code sets for a sidebar). First, the page is not clean there: the Sign out button and the model select are cut off at the right edge and a sideways scrollbar appears, although the Settings spec says nothing may be cut off at that width. Second, the message box controls (Mode, Provider, Model, Send) overlap each other at about 320 px and below, so the Send button can sit on top of the model field. The owner also wants the Settings gear next to History instead of at the far left, so the three top-bar buttons sit together.

## What Changes

- The Settings gear moves from the far left of the top bar to the button group at the right, directly before History: the group reads Settings, History, New chat. The title is the first thing in the bar again.
- The Settings page fits the narrowest sidebar: no control is cut off and the page does not scroll sideways. Rows wrap their control under the label when there is no room, and the Provider and Model controls of the Model group wrap instead of overflowing.
- The message box controls wrap instead of overlapping: when Mode, Provider, Model and Send do not fit on one line, Send moves to its own line. Nothing overlaps at any width down to 170 px.
- The width the chat is checked at goes down from "about 320 px and up" to the narrowest sidebar the editor allows, 170 px, for the top bar, the message box and its controls, and the Settings page.

Out of scope:

- Any change to what a setting means, its validation, confirmation or storage.
- Moving Mode, Model or Sign out, or changing the History list and the approval cards at narrow widths (they keep the 320 px guarantee they have now).
- Widths below 170 px: the editor does not allow them.
- Changing the editor's own minimum width.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `chat-panel`: the Settings button moves next to History; the chat's top bar and message box controls stay usable down to 170 px.
- `settings-page`: the page is opened from the button next to History, and fits the narrowest sidebar with nothing cut off.

## Impact

- `apps/webview-ui`: `App.tsx` (button position), `styles.css` (wrapping rules for the top bar actions, setting rows, the model controls and the message box controls), tests (`App.test.tsx`, `styles.test.ts`).
- `packages/cli/src/test/browser.e2e.test.ts`: a real-browser check that the message box controls do not overlap at 170 px.
- `docs/architecture.md`: the Settings page note says "a gear at the far left"; it will say next to History.
- No protocol, host or extension change; no setting, key or message is added or changed.
