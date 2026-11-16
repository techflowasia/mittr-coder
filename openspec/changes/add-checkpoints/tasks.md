## 1. Protocol

- [x] 1.1 Add `PanelState.checkpoint` (an id, the files with `restore` or `delete` for each, and whether a command ran) and the `undo_changes` message naming the checkpoint id, with strict parsing
- [x] 1.2 Tests: parsing accepts a valid message and rejects a missing, empty or non-text id

## 2. Extension: record, store, undo

- [x] 2.1 A recording wrapper over the workspace file system that notes every successful write (path, expected text, new text) and passes everything else through unchanged
- [x] 2.2 The checkpoint store: collapse writes per file, keep the newest 10 within a size cap, drop the oldest, refuse an entry over the cap, expose the newest checkpoint as paths and actions only
- [x] 2.3 A safe delete on the disk adapter (not on the core port): inside the workspace, links not followed, only if the content equals the expected text; and overlay delegation
- [x] 2.4 Undo: per file restore with the expected-text check or safe delete; conflicts reported with a reason and skipped; the rest still done; open files restored through the editor
- [x] 2.5 Controller: start and finish a checkpoint around each reply (including stopped and failed replies), note whether `run_command` ran, handle `undo_changes` only when no reply runs and the id is the newest checkpoint's, add the result notice, add the one-time host note to the next user message, clear on New chat, opening a conversation and disposal, and include the checkpoint in `PanelState` only between replies
- [x] 2.6 Tests: the recorder records only successful writes; collapse of repeated and create-then-edit writes; cap and drop-oldest; undo of edit and create; conflict cases (edited since, deleted, replaced by a link, not valid text) each skip only that file; open file restored through the editor; newest-first; stale or wrong id ignored; refused while running; auto-approved changes recorded; a stopped reply keeps its changes; the note reaches the model once; cleared by New chat and open; no file text in any panel message; no delete tool offered in any mode

## 3. Webview

- [x] 3.1 The Undo bar: names the files and the action for each, the command note, an accessible name, hidden while running; the result is a chat notice
- [x] 3.2 Tests: bar content, posts `undo_changes` with the id, hidden while running and when absent; styles test for theme variables only

## 4. Live check, docs and manual check

- [x] 4.1 Live test for both providers: an auto-approved edit by the real model, then undo restores the file exactly (skip when the model does not edit)
- [x] 4.2 Update `docs/architecture.md` (checkpoints, Phase 4 status), the extension README (what undo does and does not do) and CHANGELOG (Unreleased)
- [x] 4.3 Run `pnpm run check-types`, `pnpm run lint`, `pnpm test` from the repo root and verify all pass; `openspec validate add-checkpoints --strict`
- [x] 4.4 Manual check in the Extension Development Host with the window targeted exactly (relative clicks, window-only screenshots, the chat box confirmed to take input; if the window takes no input, say so and do not claim the check): approve an edit and a new file, see the bar, press Undo and see both files restored and removed; change a file after the edit and see it left alone and named; record what was seen and what was not in the PR description (Seen: after approving an edit and a new file the bar listed both with restore and delete-new-file; Undo restored the file in the editor and on disk and deleted the new file, the bar went away, and the chat showed the notice; the assistant received the note with the next message (the fake server echoed note_seen=true, and false before any undo); with the file changed by hand after the assistant's edit, Undo left it alone and named it with the reason while the new file was deleted. Not seen by eye: the bar hidden while a reply runs, New chat and opening a conversation clearing it, and a file open with unsaved changes (all covered by tests only). Observed: the empty notes folder stays after undoing a created file, as documented.)
