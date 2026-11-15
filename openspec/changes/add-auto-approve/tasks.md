# Tasks

## 1. Protocol

- [x] 1.1 Add `auto?: true` to tool cards, `PanelState.autoApprove?` (`kinds`, `paused`), and the `auto_approve` message from the UI with validation in `parseWebviewMessage`; verify with protocol tests that a card keeps `auto` through `applyToolEvent`, that a valid `auto_approve` is accepted, and that a missing or non-boolean `paused`, a wrong type, and extra fields (dropped) are handled as the other messages are

## 2. Policy and port

- [x] 2.1 Pure settings reader: take what `inspect()` returns and use only the user-level value; wrong types count as off or empty; the command list keeps only simple entries (D4), at most 50; verify with tests that a workspace or folder value is ignored, wrong types are ignored, and each entry rule (length, one line, character set, spaces at the ends, duplicates, non-strings, too many entries)
- [x] 2.2 `AutoApprovePolicy` (no `vscode`): `decide` per D5 with trust, pause, the per-message count, the covered kinds, and exact command equality; `startMessage`; verify with tests for every scenario in the `auto-approve` delta that concerns deciding (defaults ask, edits on and commands off, secret reads never, untrusted workspace asks, exact command, chained and prefixed and spaced commands ask, entries that are not simple, other kinds ask, pause asks, resume, settings change between requests, the 20 limit and its reset by `startMessage`)
- [x] 2.3 `AutoApprovingPort`: wrap the pending queue; on `auto` tell the owner and resolve `approve` without a card; otherwise delegate, including the abort signal; verify with tests that an auto request opens no card and does not touch the queue, that a request that asks is delegated unchanged, that a request already waiting is not affected by a later pause, and that nothing about the call changes

## 3. Extension wiring

- [x] 3.1 Declare the three settings in `package.json` with scope `application`, defaults off and empty, and descriptions that state the risk; add the user-level reader to the settings adapter (`inspect().globalValue`); verify with a test that reads the manifest (scope, defaults, types) and a test of the adapter over a fake `inspect`
- [x] 3.2 Controller: build the policy from the settings and trust, wrap the pending queue with the port, mark the card `auto`, count and notice at the limit, reset at each message, put `autoApprove` in the state, handle `auto_approve`; verify with controller tests on fakes for the `auto-approve` and `chat-panel` deltas (edit approved with no card and marked, command listed runs with no card, a command that asks still asks, secret read asks with everything on, pause then ask, resume, a waiting request stays waiting after a pause, the limit and its notice and its reset, state shows the bar only when something is on and says paused, the state after hiding and showing the tab, an untrusted workspace shows no bar and asks)
- [x] 3.3 `ChatPanel`: pass the trust function, refresh the webview when the configuration or the trust changes; verify with tests of the wiring that can run without a window (the refresh scheduling) and by reading the code path for the rest
- [x] 3.4 A prompt-injection test: with edits on, an `edit_file` that rewrites a `.vscode/settings.json` in the workspace to turn the settings on changes nothing about approval, and a file whose text says automatic approval is allowed does not make the next call auto; verify with controller tests on fakes
- [x] 3.5 Run the whole extension suite, `check-types`, and `lint`; verify all pass

## 4. Webview

- [x] 4.1 The bar and the mark: the bar above the message box with the kinds that are on and the buttons "Ask me every time" and "Resume", posting `auto_approve` once per press; "Approved automatically" on the card; verify with component tests for each scenario in the `chat-panel` delta (bar and button, paused text and resume, nothing when off, the marked card, the bar after a snapshot, keyboard reachability)
- [x] 4.2 Style the bar and the mark with theme variables only; verify with the style test (theme variables, no remote loads) and a check for the new rules
- [x] 4.3 UI state: `autoApprove` follows the host's state messages and nothing else stores it; verify with state and component tests

## 5. Live verification, docs, and checks

- [x] 5.1 Extend the opt-in live test with auto-approve on for edits: the assistant edits a fixture file and it changes with no card and a marked tool card; the same task with the setting off asks; run with `MITTR_LIVE=1` for both `anthropic` and `openai-compatible`
- [x] 5.5 Extend the opt-in live test with the Phase 2 exit scenario: a fixture folder with a function that has a bug and a test script that fails; the assistant is asked to find and fix the bug and to run the test to confirm; with a responder that approves, the test script passes afterwards (checked by running it), the assistant made at least one approved edit and ran the script; run with `MITTR_LIVE=1` for both `anthropic` and `openai-compatible`
- [x] 5.2 Update `docs/architecture.md` (the policy and port, the settings and their rules, the security section including the known risk, the Phase 2 status as done), the extension README (the settings, what they cover, user level only, trust, exact commands, the bar and the pause, the limit, the risk in plain words), and the CHANGELOG; verify that names, keys, limits, and behavior match the code and `package.json`
- [x] 5.3 Run `pnpm run check-types`, `pnpm run lint`, and `pnpm test` from the repo root; verify all pass
- [x] 5.4 Manual check in the Extension Development Host with the window targeted exactly and the chat box confirmed to take input (use a real mouse click and paste): with the settings off, edits ask; set `autoApprove.editFile` in the user settings and see the bar and an edit with no card and the mark; press "Ask me every time" and see the next edit ask; resume; a listed command runs with no card and a longer one asks; a secret-looking read asks with everything on; record the result in the PR description, stating what could not be checked by eye

  Result (checked by eye in an isolated VS Code window against a scripted fake model server, window targeted by process id, real mouse click and paste into the box; the guard refused to send once when another app took focus): with the user's settings off and a workspace `.vscode/settings.json` that turned edits and a command on, the edit asked (diff card, Reject focused) and no bar was shown; rejecting it gave a Declined card. After the user-level settings file was changed while the tab was open, the bar appeared at once ("Auto-approve is on: edits to files and listed commands are approved without asking." with "Ask me every time"). An edit then ran with no card, the file changed, and the tool card said "Approved automatically · Done". "Ask me every time" changed the bar to "Auto-approve is paused: every call asks." with Resume, and the next edit asked (the file stayed as it was). After Resume the listed command `echo hello-gui` ran with no card and was marked, while `echo hello-gui; echo extra` asked with the command card. A read of `.env` asked with everything on. Not checked by eye: the twenty-per-message limit and its notice, and an untrusted workspace (both covered by controller tests); a rejected press of Enter on the card once did not register because focus had left the page after another app took focus, and a click on Reject worked.

## Workflow follow-up

- Archive this change with `openspec-archive-change` after merge, which syncs `auto-approve` as a new spec and applies the deltas to `tool-approval` and `chat-panel`.
- Phase 2 is then complete. Phase 3 (docs/architecture.md) is next and needs its own exploration.
