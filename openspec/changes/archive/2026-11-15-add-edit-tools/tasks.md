# Tasks

## 1. Protocol

- [x] 1.1 Add `edit_file` and `create_file` to `ApprovalKind`, the `DiffView` type, and optional `diff` and `change` on `ApprovalRequest` and on the approval form of `PendingRequest`; pending state goes from the host to the webview only and has no parser, so there is nothing to validate; verify with a protocol type test that a request with a diff and one without both compile and that a diff survives a JSON round trip unchanged

## 2. Core: checking, diffing, and writing

- [x] 2.1 Pure diff function (`makeDiff(oldText, newText)` for one contiguous change): context of three lines, a gap marker between hunks, at most 200 lines shown and 200 characters per line with the shortening flagged, counts of added, removed, and omitted lines; verify with tests for a one-line change, a multi-line change, a change at the start and the end of a file, a new file, a long diff, a long line, and `\r\n` text
- [x] 2.2 Replace `FileSystemPort.applyEdit` and `FileEdit` with `write(path, text, expect)` (`expect` is the current text, or `null` for a new file), add the `changed` error kind to `FileSystemError`, and implement it in the fake file system (compares before writing, creates folders for a new file, can simulate a change during the wait); verify with fake file system tests for a match, a mismatch, a new file, and an existing file for `null`
- [x] 2.3 Add `review` to `PreparedCall` and `Invocation`, run it in the loop after `prepare` and before the question (a failure ends the call and asks nothing; success supplies the approval need with the diff), and let the approval need and request carry `change` and `diff`; verify with loop tests for each scenario in the `tool-approval` delta (failed check asks nothing, the check sees the real state, approve and reject still work, cancel while reviewing and while waiting, a call without a review behaves as before) and that the history stays valid
- [x] 2.4 `edit_file`: input checks, secret-name refusal, exactly-one match with clear failures (not found, more than once, nothing changes, `\r\n` hint, missing file, binary, too large), diff and summary, write with `expect`, result with counts only; verify with tests for every scenario in the `edit-tools` delta that concerns editing, using the fake file system and fake approval, including that nothing is written before approval and after a change during the wait
- [x] 2.5 `write_file`: input checks, secret-name refusal, existing file refused, size limit, missing folders, summary and diff of a new file, write with `null`, result with counts only; verify with tests for every scenario that concerns creating a file, including a file that appears during the wait and the path-outside cases
- [x] 2.6 Export the tools (`createEditTools(files)`) and verify the whole core suite and the boundary test (core imports no `vscode`) with `pnpm --filter @mittr/core test` and `check-types`

## 3. Extension host

- [x] 3.1 Node file system `write`: check the path as for reads (lexical, then real path inside the workspace, link targets outside refused; for a new file the nearest existing parent must be inside), compare with `expect`, create folders for a new file, write with the file's line endings preserved as given by the text; verify with tests against a temporary folder for a match, a mismatch, a new file, an existing file for a new write, a link that leaves the workspace, `..`, and an absolute path
- [x] 3.2 Overlay and editor: `EditorPort.replace(path, expect, text)` implemented with a `WorkspaceEdit` on the open document (compare with the document text, replace the whole range in one edit, save only if the document was not dirty), and the overlay sending open files there and the rest to the Node adapter; verify with tests on a fake editor port for open and saved, open and dirty (stays unsaved), mismatch, and not open, and with an extension-host test that undo restores the text
- [x] 3.3 Controller and tools: register `edit_file` and `write_file` only when the host can ask and write, carry `diff` and `change` into the `pending` request, and keep the details the host's own; verify with controller tests on fakes for approve (the file changes), reject (it does not), a failed check (no card), hide and show the tab while waiting (same diff), Stop and New chat while waiting, and that the assistant's text never reaches the card
- [x] 3.4 Update the system prompt (D10) and extend the tests that check the prompt names every registered tool and states the rules (approval for each change, read first, exact small blocks, no retry after a no, secret-looking files are not changed); verify by running them
- [x] 3.5 Run the whole extension suite, `check-types`, and `lint`; verify all pass

## 4. Webview

- [x] 4.1 Show the diff in `PendingCard`: path, edit or new file, marked lines as plain text with a mark character at the start of each line, gap markers, the omitted-lines note, Reject first and focused; verify with component tests for each scenario in the `chat-panel` delta (diff shown, marks without colour, cut diff, markup in a line shown as text, Reject focused, and the card restored with the same diff after the tab is shown again)
- [x] 4.2 Style the diff with the editor's diff theme variables and fallbacks, scrollable, with a size limit; verify with the style test (theme variables, no remote loads) and a check for the new rules
- [x] 4.3 UI state: the diff follows `pending` from the host's state messages and nothing else stores it; verify with state and component tests

## 5. Live verification, docs, and checks

- [x] 5.1 Extend the opt-in live test: with a responder that approves, the assistant edits a fixture file and the file holds the new text; with a responder that rejects, the file is unchanged; the assistant can create a new file after approval; run with `MITTR_LIVE=1` for both `anthropic` and `openai-compatible`
- [x] 5.2 Update `docs/architecture.md` (tool table with both tools done, the edit flow and its safeguards, the port change, the Phase 2 status), the extension README (editing and its approval, undo, secret-looking files), and the CHANGELOG; verify that names and behavior match the code and `package.json`
- [x] 5.3 Run `pnpm run check-types`, `pnpm run lint`, and `pnpm test` from the repo root; verify all pass
- [x] 5.4 Manual check in the Extension Development Host, with a window that can be identified and targeted exactly (not by process name): ask for an edit and see the diff card (path, marked lines, Reject focused); approve and see the file changed and undo it; reject and see the file unchanged; an edit that does not match shows no card; an open file with unsaved text keeps it; a new file after approval; a secret-looking file is refused; change the file while the card waits and see the write refused; hide and show the tab while waiting; verify each step behaves as the specs describe and record the result in the PR description

  [F5 results, 2026-12-15](../../../../docs/verification/archived-manual-checks.md#edit-tools-54--pass): checked the current sidebar, editor buffer and disk. Reject worked by click; one Return attempt left the card pending.

## Workflow follow-up

- Archive this change with `openspec-archive-change` after merge, which syncs `edit-tools` as a new spec and applies the deltas to `tool-approval` and `chat-panel`.
- Next change in Phase 2: `add-run-command` and then auto-approve settings.
