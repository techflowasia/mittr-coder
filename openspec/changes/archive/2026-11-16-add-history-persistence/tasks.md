# Tasks

## 1. Protocol

- [x] 1.1 Add `ConversationSummary` (`id`, `title`, `updatedAt`, `messages`), `PanelState.history?` (`entries`, `enabled`, `error?`), and the UI messages `history_show`, `history_hide`, `history_open`, `history_delete`, `history_delete_all` with validation in `parseWebviewMessage`; verify with protocol tests that each valid message is accepted and that a missing or empty id, a non-text id, and extra fields (dropped) are handled as the other messages are

## 2. The store (no `vscode`)

- [x] 2.1 Preparing a conversation for saving: replace the result of a secret-looking `read_file` call with the note, cut every other tool result to 4,000 characters with the note of how many were cut, save `running` and `waiting` cards as `cancelled`, and make the title (first user message, one line, 60 characters); verify with tests for each scenario in the `chat-history` delta (secret content gone and not recoverable from the saved data, a long result cut with the right count, a short one kept, a card that was waiting, title cut and joined to one line, nothing about keys)
- [x] 2.2 Trimming to the size limit: drop the oldest whole turns from the history and the transcript together until the serialized size fits, never leaving a tool call without its result, always keeping the newest turn; verify with tests for a conversation over the limit, one under it, a turn with several tool calls, and the newest turn alone being over the limit
- [x] 2.3 `parseConversation`: strict checks of version, id pattern, title, times, message roles and fields, bounded sizes, every tool call answered and every result answering a call, transcript kinds and card states; verify with tests for a valid conversation and for each kind of damage (not an object, wrong version, bad id including `../x` and a path separator, unknown role, missing content, a tool call without a result, a result without a call, an unknown card state, oversized fields, too many messages)
- [x] 2.4 `ConversationStore` over a small files port: save (atomic write, one queue), load, list (from the index, entries checked, missing files dropped), rebuild the index when it is missing or damaged, delete one, delete all, the 50 conversation limit; verify with tests on an in-memory files port for each scenario in the delta (saved and listed most recent first, updating does not count twice, the 51st deletes the oldest, a damaged file skipped while the others are listed, a newer version skipped and left untouched, index lost and rebuilt, delete one, delete all, a failed write leaves the old copy)

## 3. Adapter and wiring

- [x] 3.1 A Node files adapter on the storage folder (create the folder, write to a temporary file then rename, read with a size cap, list, remove) and the setting `mittrCoder.history.enabled` in `package.json` (boolean, default true); verify with tests against a temporary folder (atomic replace, a crashed write leaves the old file, the size cap, files outside the folder cannot be reached through an id) and a manifest test for the setting
- [x] 3.2 `ChatPanel` wiring: pass the store (only when `storageUri` is a `file` URI), the setting, and the trust function to the controller, and refresh when the setting or the trust changes; verify with the controller tests below and by reading the wiring code for the parts that need a window

## 4. Controller

- [x] 4.1 Saving: at the end of every turn, before New chat clears, and on dispose; gated on the setting, a store, trust, and at least one message; the id and creation time made at the first message; secret `read_file` calls found from the call events; verify with controller tests on a fake store for each scenario (saved after a reply, after a stopped reply, on New chat, on dispose, an empty conversation is not saved, setting off, no folder, untrusted workspace, nothing in the workspace folder)
- [x] 4.2 The list and restoring: `history_show` and `history_hide`, the list in `PanelState.history` while open, open (refused while running, saves the current first, checks the file, cancelled cards, pending cleared, provider and model kept, the list closes), delete one, delete all, sending closes the list, errors shown in the list; verify with controller tests for each scenario in the `chat-panel` and `chat-history` deltas (continue sends the earlier messages to the provider and nothing else is added, was waiting shows cancelled, provider unchanged, open while a reply runs, damaged file reported while the others are listed, delete the open one, hide and show the tab with the list open, saving off says so)
- [x] 4.3 Run the whole extension suite, `check-types`, and `lint`; verify all pass

## 5. Webview

- [x] 5.1 The History button, the list (title, time, message count, open, delete), delete all with a second confirming press, the back button, the empty state and the saving-off state, the error line, buttons off while a reply runs; verify with component tests for each scenario in the `chat-panel` delta (list shown with the entries, open posts once, delete posts once, delete all asks first and posts only after confirmation, nothing saved, saving off, back, buttons disabled while running, keyboard reachability)
- [x] 5.2 Style the button and the list with theme variables only; verify with the style test and a check for the new rules
- [x] 5.3 UI state: `history` follows the host's state messages and nothing else stores it; the list is shown again after a snapshot; verify with state and component tests

## 6. Docs and checks

- [x] 6.1 Update `docs/architecture.md` (the `session/` row, the Phase 3 status, the host section: where and what is saved, what is left out, the limits), the extension README (History, what is saved and where, the setting, what is left out, the limits, how to delete, the privacy note), and the CHANGELOG; verify that names, limits, and behavior match the code and `package.json`
- [x] 6.2 Run `pnpm run check-types`, `pnpm run lint`, and `pnpm test` from the repo root; verify all pass
- [x] 6.3 Manual check in the Extension Development Host with the window targeted exactly and the chat box confirmed to take input (real mouse click and paste): send a message, close the tab, open it again and see History hold the conversation; open it and continue; New chat saves the old one; delete one and delete all (with the confirmation); the setting off hides the list; record what was seen and what was not in the PR description

  Result (checked by eye in an isolated VS Code window against a scripted fake model; the window was on a second display, so screenshots were cropped to the window and clicks were made relative to it): a conversation sent, the tab closed, a new tab opened, and History listed it ("first conversation about parsing", time, 2 messages); opening it showed it as it was, and a new message was answered as if it had never been closed (the model request held the earlier messages); the same entry grew to 4 messages instead of a second entry appearing; New chat saved the old conversation and a new one appeared in the list (2 entries, most recent first); Delete removed one; "Delete all" asked "Delete all saved conversations of this workspace?" and only the confirmation deleted, then the list said "No conversation is saved yet."; changing `mittrCoder.history.enabled` to false in the user settings while the list was open switched it at once to "Saving is off for this workspace…"; nothing was written to the workspace folder (only the editor's storage). Not checked by eye: a saved conversation with a tool card and a secret-looking read (covered by controller tests), a damaged file, and an untrusted workspace. Two things went wrong in the check itself and are noted for honesty: the first click was sent with window-sized coordinates while the window was on the second display, so it landed on the first display's desktop (nothing was changed); the script now clicks relative to the window and refuses to capture when the window is not on screen.

## Workflow follow-up

- Archive this change with `openspec-archive-change` after merge, which syncs `chat-history` as a new spec and applies the deltas to `chat-panel`.
- Next change in Phase 3: `add-context-condensing`.
