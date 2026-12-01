# Proposal

## Why

Action buttons in the chat (Send, Stop, Approve, Reject, History, New chat, Undo, Copy, etc.) rely on text labels and `title` attributes. In a narrow sidebar (as small as ~320 px) the text often overflows or forces the button to wrap, making the UI cramped and harder to scan. Adding purposeful icons makes each button instantly recognizable regardless of width.

## What Changes

- Add inline SVG icons (from Microsoft's [vscode-codicons](https://github.com/microsoft/vscode-codicons) project, licensed CC-BY-4.0) to the webview UI for every action button:
  - **Send** → `send`
  - **Stop** → `debug-stop`
  - **Approve** → `check`
  - **Reject** → `close`
  - **History** → `history`
  - **New chat** → `add`
  - **Undo** → `discard`
  - **Copy** → `copy`
  - **Sign in** → `sign-in`
  - **Sign out** → `sign-out`
  - **Delete** → `trash`
  - **Back** → `arrow-left`
  - **Chip toggle (+/×)** → `add` / `discard`
  - **Settings** → `settings-gear`
  - **Key** → `key`
  - **Play** → `play`
  - **Dismiss** → `circle-slash`

- Each button that currently shows only text (e.g. "Approve", "Reject", "Send", "Stop") will display the icon alongside the text. Small icon-only buttons (e.g. History toggle, New chat, Copy) will show the icon only, with `title` and `aria-label` preserved.

- The `title` attributes remain unchanged for tooltips and accessibility.

- All icons are inlined as SVG elements inside the JSX, so no additional assets are needed and the webview CSP is unaffected.

## Capabilities

### Modified Capabilities

- `chat-panel`: The visual presentation of action buttons is enhanced with icons. The observable behavior (click actions, tooltips, accessibility) does not change.

## Impact

- `apps/webview-ui/src/components/` — add icon imports and update button JSX in every component that has action buttons.
- `apps/webview-ui/src/styles.css` — adjust button layout (flex row, gap, icon sizing) for icon + text and icon-only buttons.
- `apps/webview-ui/src/components/*.test.tsx` — update tests that check button text or DOM structure.
- No changes to protocol, host, or extension manifest.
