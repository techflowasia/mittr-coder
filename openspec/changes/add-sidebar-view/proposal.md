# Proposal

## Why

The Mittr Code chat lives in an editor tab that the user has to open by command, and the extension has no icon: nothing appears in the Activity Bar after installing it, so a new user does not see that anything was installed. The assistant is a companion to the editor, which is what a sidebar view is for, and a sidebar view is also restored by VS Code when a window reopens, which the tab is not. Moving the chat into a view with an Activity Bar icon makes the extension discoverable and gives waiting requests a natural signal, a badge on the icon.

## What Changes

- The chat becomes a sidebar view in its own Activity Bar container, "Mittr Code", with an icon. The editor tab is removed: there is one chat, in one place. Users who want it wide can drag the view to the Secondary Side Bar themselves.
- The command "Mittr Code: Open Chat" keeps its name and now opens the container and focuses the chat. The editor-title button that opened the tab is removed.
- The conversation lives as long as the window, not as long as a tab: hiding or collapsing the view keeps the conversation, a running reply, the draft and any waiting request (as hiding the tab did), and closing the sidebar no longer cancels a reply. The view keeps its page alive while hidden, so scroll position and open lists are also kept.
- A request waiting for the user shows as a number badge on the Activity Bar icon, and the existing notification (offering to show the chat) appears when the view is not visible; the tab-title count goes away.
- The chat is made usable at sidebar width (about 320 pixels and up): the page does not scroll sideways, and the top bar, the message box, the mode and model controls, approval cards with diffs, and the history list wrap or scroll inside themselves. This also helps the browser page on narrow screens.
- Icons: a monochrome Activity Bar icon and a 128-pixel icon for the Extensions list.
- Docs: the README and the architecture describe the view, the icon, how to open it and how to move it.

## Capabilities

### New Capabilities
- none

### Modified Capabilities
- `chat-panel`: the chat is a sidebar view with an Activity Bar icon (opening, surviving hiding, alerting, and every requirement that spoke of "the tab"), plus usability at sidebar width.

## Impact

- Changed: `apps/extension` (the manifest, the panel code becomes a view provider, the attention helpers, the extension-host tests, new icon files), `apps/webview-ui` (layout CSS for narrow widths and its tests), `packages/cli` (a narrow-viewport check in the browser tests), docs and README.
- No change to the controller, the protocol, the server, the command, or what is stored: saved conversations stay where they are.
- Behavior change for existing users: the chat is no longer an editor tab. This is stated in the changelog when released.
- Phase: not one of the numbered phases of docs/architecture.md; a usability follow-up to Phase 1's chat panel.

## Out of scope

- Keeping the editor tab as a second place for the chat, or two chats at once.
- Placing the view in the Secondary Side Bar by default (an extension cannot contribute there; users can drag the view).
- New keybindings, a status bar item, a Marketplace publisher or listing, and branding beyond the two icons.
- Any change to what the chat does, its messages, approvals, history, or settings.
- A GUI check of VS Code by the assistant: the final look in the real editor is for the owner to confirm (the assistant tests the manifest, the extension host and the layout in Chrome).
