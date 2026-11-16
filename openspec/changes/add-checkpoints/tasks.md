## 1. Protocol

- [ ] 1.1 Add `PanelState.checkpoint` (an id, the files with `restore` or `delete` for each, and whether a command ran) and the `undo_changes` message naming the checkpoint id, with strict parsing
- [ ] 1.2 Tests: parsing accepts a valid message and rejects a missing, empty or non-text id

## 2. Extension: record, store, undo

- [ ] 2.1 A recording wrapper over the workspace file system that notes every successful write (path, expected text, new text) and passes everything else through unchanged
- [ ] 2.2 The checkpoint store: collapse writes per file, keep the newest 10 within a size cap, drop the oldest, refuse an entry over the cap, expose the newest checkpoint as paths and actions only
- [ ] 2.3 A safe delete on the disk adapter (not on the core port): inside the workspace, links not followed, only if the content equals the expected text; and overlay delegation
- [ ] 2.4 Undo: per file restore with the expected-text check or safe delete; conflicts reported with a reason and skipped; the rest still done; open files restored through the editor
- [ ] 2.5 Controller: start and finish a checkpoint around each reply (including stopped and failed replies), note whether `run_command` ran, handle `undo_changes` only when no reply runs and the id is the newest checkpoint's, add the result notice, add the one-time host note to the next user message, clear on New chat, opening a conversation and disposal, and include the checkpoint in `PanelState` only between replies
- [ ] 2.6 Tests: the recorder records only successful writes; collapse of repeated and create-then-edit writes; cap and drop-oldest; undo of edit and create; conflict cases (edited since, deleted, replaced by a link, not valid text) each skip only that file; open file restored through the editor; newest-first; stale or wrong id ignored; refused while running; auto-approved changes recorded; a stopped reply keeps its changes; the note reaches the model once; cleared by New chat and open; no file text in any panel message; no delete tool offered in any mode

## 3. Webview

- [ ] 3.1 The Undo bar: names the files and the action for each, the command note, an accessible name, hidden while running; the result is a chat notice
- [ ] 3.2 Tests: bar content, posts `undo_changes` with the id, hidden while running and when absent; styles test for theme variables only

## 4. Live check, docs and manual check

- [ ] 4.1 Live test for both providers: an auto-approved edit by the real model, then undo restores the file exactly (skip when the model does not edit)
- [ ] 4.2 Update `docs/architecture.md` (checkpoints, Phase 4 status), the extension README (what undo does and does not do) and CHANGELOG (Unreleased)
- [ ] 4.3 Run `pnpm run check-types`, `pnpm run lint`, `pnpm test` from the repo root and verify all pass; `openspec validate add-checkpoints --strict`
- [ ] 4.4 Manual check in the Extension Development Host with the window targeted exactly (relative clicks, window-only screenshots, the chat box confirmed to take input; if the window takes no input, say so and do not claim the check): approve an edit and a new file, see the bar, press Undo and see both files restored and removed; change a file after the edit and see it left alone and named; record what was seen and what was not in the PR description
