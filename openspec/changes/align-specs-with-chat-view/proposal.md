# Proposal

## Why

The chat moved from an editor tab to a sidebar view (`add-sidebar-view`, 2026-11-18), and later changes added restoring the latest conversation after a reload and revealing the chat on every activation. Several main specs still describe the tab, and three of them now contradict the app:

- `chat-panel` says the next window "starts an empty chat" after the window closes, while its own "Restore the latest conversation after reload or sign-in" requirement restores the latest saved conversation (history is on by default).
- `chat-panel` names the view "Mittr Code". The manifest contributes a container titled "Mittr Code" holding one view named "Chat".
- Eleven specs say "the tab", "closes the tab" or "the chat tab". Closing or hiding the view ends nothing: the one `ChatController` lives until the editor window ends, so a pending request, MCP servers, checkpoints, the auto-approve pause and the saved copy are all tied to the window, not to a tab. `tool-approval` also claims "the next open starts an empty chat", which is false for the same reason.

A reader following the specs would test, and later "fix", behavior the app does not have.

## What Changes

- `chat-panel`: the window-close scenario now says the next window shows the latest saved conversation when history is on and available, and starts empty otherwise; the view is "Chat" inside the "Mittr Code" container; the first-open scenario no longer promises an empty chat.
- Replace "tab" with "chat" or "chat view" wherever it means the editor's chat, and replace "closes the tab" with "the chat session ends (for example, the editor window is closed)" in `chat-history`, `tool-approval`, `ask-user-tool`, `auto-approve`, `change-checkpoints` and `mcp-client`.
- `auto-approve`: state that the "Ask me every time" pause lasts until the chat session ends and is not ended by hiding the view.
- `tool-approval`: drop the claim that the next open starts an empty chat.
- Four scenario names keep the word "tab" because validation matches scenarios by name; their steps are corrected (design.md D7).
- Rename two requirements that name the tab: `mcp-client` "Servers stop when the tab closes" and `file-mentions` "Mentions survive hiding the tab".
- Reword the Purpose lines of `chat-history`, `editor-context` and `web-ui` directly in the main specs (a delta cannot change a Purpose).
- Update the stale sentence in `docs/architecture.md` that still describes a `ChatPanel` tab title.

Out of scope: any code change; the unreferenced `mittr-coder.hello` command; naming setting keys in specs; adding numeric limits to `workspace-read-tools` and `edit-tools`; moving release evidence out of `extension-listing`; splitting `chat-panel`; the historical `docs/phase-*.md` records; the browser tab in `web-ui` (the draft is kept per browser tab, which is correct).

Roadmap phase: none. This is maintenance after Phase 5 and does not add a capability or change behavior; it corrects specs to match behavior that already ships in v0.11.6.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `chat-panel`: window close restores the latest saved conversation when history allows; the view is named "Chat" in the "Mittr Code" container.
- `chat-history`: the save on close is tied to the chat session ending, and delete scenarios say "chat".
- `tool-approval`: a pending request ends when the chat session ends; no claim about the next open.
- `ask-user-tool`: a waiting question ends when the chat session ends.
- `auto-approve`: the pause lasts until the chat session ends.
- `change-checkpoints`: checkpoints are dropped when the chat session ends.
- `mcp-client`: servers stop when the chat session ends (requirement renamed).
- `file-mentions`: mentions survive hiding the chat view (requirement renamed).
- `api-key-storage`, `mittr-sign-in`, `editor-context`, `web-ui`: "tab" becomes "chat" or "chat view".

## Impact

- `openspec/specs/*` for the twelve capabilities above, through delta specs, plus three Purpose lines edited directly.
- `docs/architecture.md`, one sentence.
- No code, manifest, test, protocol or release change. Nothing is published.
