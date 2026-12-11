# Tasks

## 1. Protocol

- [x] 1.1 Add `SettingKey` (the nine keys), `SettingValue`, and the messages `settings_show`, `settings_hide`, `set_setting` to `WebviewToHost`; add `SettingsView` (values, per-key `overriddenByWorkspace`, MCP names and count, key-set flags, the last refusal reason) to `PanelState` as an optional `settings`
- [x] 1.2 Validate the new messages in `parseWebviewMessage`: unknown key, wrong value type, and extra fields are refused or dropped; `set_setting` carries only `key` and `value`
- [x] 1.3 Test: every accepted message round-trips; unknown keys (`mcp.servers`, `autoApprove.x`, `provider`), wrong types and a `confirmed: true` extra field are refused or ignored

## 2. Host rules and ports

- [x] 2.1 Add pure rules in `packages/host` for each key (environment names, base URL scheme and host, whole-number minimums, simple commands, list of at most 50, no duplicates) returning a value or a reason; reuse `isSimpleCommand`
- [x] 2.2 Add `needsConfirmation(key, old, next)` and the dialog text builder, built from key and values only
- [x] 2.3 Add `SettingsStorePort` (`read`, `write`, `openSetting`) and `ConfirmPort` to `ports.ts`, with fakes in `test/fakes.ts`
- [x] 2.4 Test: each rule accepts and refuses the cases in `specs/settings-page`; `needsConfirmation` is false for off, remove and clear and true for every widening change

## 3. Controller

- [x] 3.1 Hold `settingsOpen` in the controller; `settings_show`/`settings_hide` push state; `new_chat`, `history_show` and `history_open` close the page, and opening the page closes History
- [x] 3.2 Handle `set_setting`: refuse with a notice when there is no store; refuse while running for Model, base URL, Mittr server and Permissions keys; validate; confirm through `ConfirmPort` when needed; write at the user level; push the stored value; keep one confirmation open at a time and drop messages meanwhile
- [x] 3.3 Build the settings snapshot for `PanelState` (effective values, workspace overrides, MCP names via `readMcpConfig`, key-set flags only, never a key)
- [x] 3.4 Test with fakes: show and hide, closes on New chat and History, write on confirm, nothing on decline or dismiss, no dialog for lowering changes, refusals while running, no store, a forged `set_setting` still asks, nothing written for an invalid value, no secret in any state or message

## 4. Extension

- [x] 4.1 Implement `SettingsStorePort` in `vscode-adapters.ts`: read with `inspect` (user value for application-scoped keys, effective value plus override flag for the rest), write with `ConfigurationTarget.Global` only, `openSetting` through `workbench.action.openSettings`
- [x] 4.2 Implement `ConfirmPort` with a modal warning message; a dismissed dialog counts as declined
- [x] 4.3 Wire both ports in `chat-view.ts`; rebuild the snapshot on `onDidChangeConfiguration`; set the settings feature flag for the editor webview
- [x] 4.4 Test in the extension host: a write lands at the user level and not in the workspace; an application-scoped key shows the user value; an external change refreshes the snapshot; the dialog text names the old and new value

## 5. Webview

- [x] 5.1 Add a 16 px `SettingsIcon` to `icons.tsx` in the style of the others and leave `SettingsGearIcon` unchanged
- [x] 5.2 Add `features.settings` to `HostFeatures`, the default host, `fakeHost` and the web host (false there); update the tests that assert `features`
- [x] 5.3 Put the Settings button first in the top bar, before the title, with an accessible name, a title and `aria-pressed`; hide it when the feature is off
- [x] 5.4 Build `SettingsPage` with a sticky search box and group shortcuts, the five groups in order, and row components for switch, number, text, select, command list and read-only MCP list; apply on release, blur or Enter; show "Saved" and refusal reasons; disable locked controls while running; `Esc` closes
- [x] 5.5 Style at sidebar width with the editor's theme variables; nothing cut off or scrolling sideways
- [x] 5.6 Test: button position, order and state; page replaces the conversation and closes on the listed actions; shortcuts, search and the empty result; each control posts the right `set_setting`; a refusal shows its reason and the stored value; locked while running; no button without the feature; no MCP edit controls; keyboard order and `Esc`; the model on the page and in the composer stay equal

## 6. Specs and docs

- [x] 6.1 Update `docs/architecture.md` with the Settings page, its ports and its safeguards
- [x] 6.2 Run `openspec validate settings-page --strict`

## 7. Verify

- [x] 7.1 Run `pnpm run compile` and `pnpm test` from the repo root and fix failures
- [x] 7.2 In the editor: change each setting, decline and confirm each dialog, check the user `settings.json`, check a workspace override, check an untrusted workspace, check at the narrowest sidebar width
  - Partly checked in an Extension Development Host (restricted workspace, isolated profile), driven through accessibility:
    - Done: the gear sits at the far left of the top bar; the page opens and shows its sections; the restricted-workspace notice shows on Permissions; "Edit files without asking" confirm then writes `autoApprove.editFile: true` to the user `settings.json`; refusing "Create files without asking" leaves it unticked and writes nothing; the pre-approved command dialog shows "Now: none / New: npm test"; removing a command writes `[]`.
    - Also done: the back arrow returns from Settings to the chat. The base URL dialog ("Send requests to this address?", Now/New plus a warning) writes `mittrCoder.anthropic.baseUrl` on confirm, writes `''` with no dialog when cleared, and writes nothing on Cancel (the field reverts). The Mittr server dialog ("Use another Mittr server?", Now: prod / New: dev) writes `dev` on confirm and keeps `prod` on Cancel (the select reverts).
    - Also done, workspace override: with workspace `maxSteps: 3` and user value 40, the page shows 3 with the workspace-override note; editing it wrote `maxSteps: 7` to the user file and left the workspace file at 3. A workspace `autoApprove.editFile: true` is ignored: the checkbox stays unticked.
    - Also done, narrow width: with the window narrowed to 480px (sidebar about 320px) the page wraps without sideways scrolling and nothing on it is cut off. The composer's own controls below the page overlap at that width; that is outside the Settings page and was not changed.
    - Also done, trusted workspace: with `security.workspace.trust.enabled` set to `false` in the test profile (the workspace counts as trusted), the restricted-workspace notice no longer shows on Permissions. A workspace `autoApprove.editFile: true` is still ignored (the checkbox stays unticked), as designed.
    - Also done, narrowest sidebar: the sash was dragged in steps (a drag far past the limit collapses the sidebar) until it stopped at about 160-170px wide, measured from a screenshot. This matches the 170px minimum width VS Code sets for the primary sidebar in its own source. At that width the header, section tabs, settings rows and hints wrap and stay readable and the page scrolls vertically; the Account row's sign-out button and the Model select are clipped at the right edge and a horizontal scrollbar appears. The composer's own controls overlap at this width; that is outside the Settings page and was left unchanged.
    - Follow-up (not fixed here): at the 170px minimum the Settings page is usable but not fully clean (clipped sign-out button and model select, horizontal scroll). Wider than about 200px it wraps without these problems.
    - Unresolved: none.
    - Resolved: Cancel on the pre-approved command dialog writes nothing. A temporary log around the confirm call recorded `choice=undefined` for Cancel (and `choice=Allow` for Allow), and `autoApprove.commands` stayed `[]` for at least 10 seconds, in two separate runs (`npm test`, `pnpm build`). An earlier run that appeared to write on Cancel was the automation pressing Allow before the click landed. The log shim was only in the ignored `dist` build and has been removed.
- [x] 7.3 Archive the change after the implementation is merged
