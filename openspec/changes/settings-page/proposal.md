# Proposal

## Why

The chat's settings are scattered. Mode and model sit in the composer, Sign out sits in the footer, the auto-approve bar sits above the message box, and everything else (base URLs, history, step limit, context window, auto-approve, MCP, Mittr server) is only reachable by leaving the chat for the editor's JSON or settings UI, where each name is a long key and each description is a paragraph. Users cannot see what is on, cannot change it without losing their place, and the only "Open settings" button appears after something has already gone wrong. One place in the chat, next to New chat, that shows and changes the settings that matter makes the assistant easier to configure and to trust.

## What Changes

- A Settings button (gear) at the far left of the top bar, with History and New chat staying at the right. Pressing it shows the Settings page in place of the conversation, the way History does; pressing it again, `Esc`, or starting a New chat or opening History closes it.
- A Settings page in the chat, in this order: **Account**, **Model**, **Permissions**, **Behavior**, **Advanced**. It has a search box and shortcuts to each group, one short line of help per setting, and works at sidebar width.
- Values are changed on the page and take effect at once, with no Save button. They are written to the user's own settings level only.
- A new webview message `settings_show` / `settings_hide` / `set_setting`, validated against a fixed list of keys and value rules in the protocol package, and a new host port that reads and writes those settings.
- Raising risk needs a confirmation owned by the host (a modal in the editor), not by the page: turning on automatic edits or file creation, adding or changing a pre-approved command, changing a base URL to a non-empty value, and changing the Mittr server. Lowering risk never asks.
- Permission, model and base URL changes are refused while a reply is running.
- MCP servers are shown (names and count) with a **Manage** button that opens the setting in the editor. They are not edited on the page.
- The page is offered only by a host that can store settings (the editor). The terminal and the browser page do not show the button.

Out of scope:

- Moving or removing Mode, Model, Sign out or the auto-approve bar from where they are now. They stay as they are and stay in step with the page.
- Editing MCP servers (command, args, environment names) on the page.
- Settings of the terminal host or the local server, and any new setting. Nothing is added to `package.json` `contributes.configuration`.
- Changing what any setting means or its default. Auto-approve, base URL and sign-in rules are unchanged except where this change says so.
- Saving the provider choice as the editor default (`mittrCoder.provider`, `mittrCoder.model`). The page changes the current chat's choice exactly like the composer does.

Roadmap phase: after Phase 5, in the same group as `add-mittr-sign-in` and `add-skill-loading`: editor-facing work that is not part of a numbered phase. It touches the protocol (Phase 1), the host ports (Phase 5) and the auto-approve and MCP safeguards (Phases 2 and 4).

## Capabilities

### New Capabilities
- `settings-page`: the Settings page in the chat: how it is opened, its groups, which settings it can change, how a change is validated, confirmed, written and applied, and where it is not offered.

### Modified Capabilities
- `chat-panel`: the top bar gains the Settings button at the far left, and opening or closing the page interacts with History and New chat.
- `auto-approve`: the settings may also be changed from the page, still only at the user's own level, and only with the host's confirmation when approval is widened.

## Impact

- `packages/protocol/src/index.ts`: new messages, a `SettingsView` in `PanelState`, and validation in `parseWebviewMessage`.
- `packages/host`: `controller.ts` (show, hide, set, confirm, lock while running), `ports.ts` (a writable settings port and a confirm port), fakes and tests.
- `apps/extension`: `vscode-adapters.ts` (write at Global level, modal confirm, open one setting), `chat-view.ts` (wire the ports and the feature flag).
- `apps/webview-ui`: `App.tsx`, a new `SettingsPage` and its row components, `icons.tsx` (a 16px gear), `styles.css`, `host.ts` (`features.settings`), tests.
- `docs/architecture.md`: a short note on the Settings page and its safeguards.
- Security: the webview can now ask the host to write settings. The safeguards (fixed key list, validation in the host, user level only, host-owned confirmation, no change while running, nothing from tool results) are specified in `specs/settings-page` and `specs/auto-approve`.
