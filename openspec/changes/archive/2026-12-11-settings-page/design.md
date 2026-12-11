# Design

## Context

- The chat webview (`apps/webview-ui`) talks to the host only through `WebviewToHost` / `HostToWebview` messages validated by `parseWebviewMessage` (`packages/protocol`). The host logic is in `packages/host` and reaches the editor through ports; only `apps/extension` imports `vscode`.
- The top bar is in `App.tsx`: title at the left, History and New chat at the right. History is a view the host keeps (`historyOpen`, `HistoryView` in `PanelState`) and the webview shows in place of the message list.
- Settings today are read-only to the host (`SettingsPort.get/getNumber`) and are read on every use, so a stored change already applies at the next request. The extension already refreshes the panel on `onDidChangeConfiguration` for `mittrCoder` (`chat-view.ts`).
- Some settings are declared `scope: application` and read from the user level only (`autoApprove.*`, `mcp.servers`, `mittr.environment`). Others (`maxSteps`, `contextWindow`, `history.enabled`, base URLs, `provider`, `model`) can be set by a workspace, and the adapter reads the effective value.
- Hosts differ. `features` in the webview already hides what a host cannot do (`editorSetup`, `attachments`). The terminal and `mittr serve` have no editor settings and no modal.
- Hard rules from `openspec/config.yaml`: no `vscode` in protocol, core or host; `src/node` only uses Node built-ins; auto-approve is user-level only and must not be reachable from the workspace, the assistant or anything it reads; keys never reach the webview.

## Goals / Non-Goals

**Goals:**
- One place in the chat, next to New chat, to see and change the settings that matter, at sidebar width.
- A change is saved and applies at once, with no Save button.
- Widening approval or redirecting credentials cannot happen by a message alone.
- Mode, model, sign-out and the auto-approve bar stay where they are.

**Non-Goals:**
- Editing MCP servers, adding settings, changing defaults.
- Settings for the terminal host or the local server.
- Changing the saved editor default provider and model.
- A general settings framework: a fixed list of nine keys is enough.

## Decisions

### 1. The page is a host-held view, like History
Options: (a) local state in the webview; (b) a `settingsOpen` flag in the host and a `settings` part in `PanelState`, like `history`.
Chosen: **(b)**. It survives hiding the view, closes the same way History does, and the host decides what is shown. New messages: `settings_show`, `settings_hide`, `set_setting { key, value }`. `new_chat`, `history_show` and `history_open` close the page. Opening the page closes History and the reverse, so only one is open.

### 2. A fixed key list with per-key rules, checked twice
Options: (a) pass any `mittrCoder.*` key; (b) a fixed list with a rule per key, checked in the protocol parser and again in the host.
Chosen: **(b)**. `SettingKey` is a union of ten names; `parseWebviewMessage` returns `undefined` for an unknown key or a value of the wrong type, and the host validates the range and meaning (whole number, minimum, URL scheme and host, simple commands, list size) and replies with a reason. The rule functions are shared from `packages/host` (`isSimpleCommand` already is). Nothing is rounded.

### 3. The host owns confirmation, through a port
Options: (a) the page shows a confirm box and sends `confirmed: true`; (b) the host asks through a `ConfirmPort` and ignores anything the page says about confirmation.
Chosen: **(b)**. A page confirm is only as trustworthy as the page, and the page renders text a webview bug or injected markup could drive. `ConfirmPort.confirm({ title, detail, action }): Promise<boolean>` is implemented in the extension with a modal `showWarningMessage`. The dialog text is built by the host from the key, the old value and the new value, never from text sent by the page. Which changes need it is a pure function `needsConfirmation(key, old, next)` in the host, tested on its own: switch off, command removed and base URL cleared do not ask; everything that widens does.

### 4. Writes go through a writable settings port at the user level
Options: (a) extend `SettingsPort`; (b) a new `SettingsStorePort { read(): SettingsSnapshot; write(key, value): Promise<void>; openSetting(key): Promise<void> }`.
Chosen: **(b)**, so the read-only `SettingsPort` used by the agent does not gain a write method it should never have. The extension writes with `ConfigurationTarget.Global` only. The host never passes a target. A host without a store passes none, and the controller refuses `settings_show` and `set_setting` with a notice (the terminal and `mittr serve`), and `features.settings` is false.

### 5. What the page shows is the effective value, plus where it comes from
For application-scoped keys the snapshot has the user value (what the extension uses). For the others it has the effective value and a flag `overriddenByWorkspace` when a workspace or folder value is set, and the page says that a change is saved for the user but does not apply in this workspace. The page never writes to the workspace, because that would put a value in the repository.

### 6. Applied at once
The adapters already read on every use, so no new reload path is needed. After a write the host pushes state; an external edit reaches the page through the existing `onDidChangeConfiguration` refresh, which now also rebuilds the settings snapshot. The auto-approve bar already follows `autoApprove.settings()`.

### 7. Locking while running
The Model group, base URLs, Permissions and the Mittr server are refused and shown off while a reply runs, the same rule as `set_model` and `ModePicker`. The Mittr server is locked because changing it ends the sign-in the reply is using. Behavior settings (saving conversations, step limit, context window) are not locked: they affect the next message, not the one in flight.

### 8. MCP is read-only on the page
Options: (a) a form for servers; (b) names, count and a Manage button that opens the setting.
Chosen: **(b)**. A server entry is a command the machine will run. The existing safeguards (user level, per-call approval) assume it is edited deliberately in settings, with its long warning in view. The count and names come from the same reader as the MCP client (`readMcpConfig`), which also reports invalid entries.

### 9. Layout and navigation
One scrolling page, not tabs: five groups do not need tabs at 300 px. A sticky header holds the search box and group shortcuts. Group order follows how often and how risky: Account, Model, Permissions, Behavior, Advanced. Rows are name, one line of help, control; a switch applies on change; text and number fields apply on blur or Enter and show a short "Saved"; an invalid value shows the reason under the field and writes nothing. Search filters rows and hides empty groups. `Esc` closes the page. The gear is the first element in the top bar, before the title, so it is first in tab order and furthest from New chat, so it is not hit by mistake.

### 10. The gear icon
`SettingsGearIcon` exists with a 24 px viewBox, not the 16 px of the other icons. A 16 px gear is added in the same style as the others and the 24 px one is left alone, because other code may use it.

### 11. Provider and model on the page
The page calls the existing `set_model` message, so there is one path and one set of rules. It does not write `mittrCoder.provider` or `mittrCoder.model`. A text note under the group says that this changes the current chat, and that the editor default is set in the editor's settings; the "Open all settings" link goes there.

### 12. Untrusted workspace
Auto-approve is already ignored in an untrusted workspace. The page still stores the value, and says that nothing is approved in advance until the workspace is trusted, so the user is not misled by a switch that looks on and does nothing.

## Risks / Trade-offs

- **The webview can now ask the host to write settings.** Mitigations: fixed key list, host validation, user level only, host-owned confirmation for every widening change, no change while running, no secret on the page. Residual risk: a user can be tricked into clicking Confirm in a dialog that opened because of a forged message. The dialog says what is changing and only opens for a recognised change, and nothing opens for an unknown one. Rate limit: at most one confirmation open at a time; messages that arrive while one is open are dropped.
- **Settings written at user level while a workspace overrides them** can confuse. The page says so, in the row.
- **Two ways to change model and mode** can drift. Both read the same host state, so they cannot.
- **Host divergence** (terminal, browser page): the button is hidden by a feature flag and the host also refuses the messages, so a stale or forged client cannot use it.
- **More surface for tests.** The parser, the rules, the confirmation decision, the controller flow, the adapter and the page each get their own tests, with fakes for the new ports.
- A setting edited by hand to an invalid value (for example a base URL with `http://example.com`) is shown as stored and flagged; the page does not rewrite it.
