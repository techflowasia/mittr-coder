# Design

## Context

See proposal.md. In `apps/extension/src/test/quick-actions.test.ts`, every case opened a real editor, and the suite's `setup` activated the extension and `teardown` closed all editors. `ChatViewProvider.prototype.quickAction` reads only `editorSnapshot(editor)` and `editor.document.isClosed` from the editor. `editorSnapshot` reads the document's uri, text, `isUntitled` and the selection, and calls `getText(range)` for a non-empty selection.

## Goals / Non-Goals

**Goals:** logic cases do not open or close an editor; each existing case still runs with the same assertions; the real editor path keeps its coverage and its 15,000 ms deadline.

**Non-Goals:** changing product code, changing assertions, removing the timing diagnostics, or explaining VS Code's editor latency.

## Decisions

- **Two suites in the same file.** "Editor quick actions in the editor" keeps the cases that need a real editor, with the timing and the 15,000 ms deadline. A new suite "Editor quick action logic" holds the cases that check refusals and the chat state. Alternative: a second file. Rejected, because the two suites share the fixture helpers.
- **Stand-in editor is a plain object** with a real `vscode.Uri` in the workspace, the file's text, `isClosed: false`, `isUntitled: false`, a `getText(range)` that slices the text by offset, and a real `vscode.Selection`. The file's path is inside the workspace, so the relative path behaves as it does for a real editor. Alternative: mocking `editorSnapshot`. Rejected, because the snapshot's line and selection rules would then go untested; the real-editor suite still checks them.
- **No activation in the logic suite.** The chat is replaced by the same recording stand-in the existing helper uses, so `ensureController` and `focus` do not need the extension running.
- **Logic cases keep Mocha's default 2,000 ms deadline.** They do no editor work, so a slow logic test should fail. The archived requirement is scoped to the quick-action tests that open a real editor, and the MODIFIED delta says so.
- **Timing diagnostics stay on the real-editor suite only**, so the report still measures what it measured.
- **Shared helpers at the top of the file.** `captureQuickAction` and `stubWarnings` are used by both suites; the real-editor suite passes its timer in through `timed`.

## Risks / Trade-offs

- A stand-in can drift from VS Code's `TextEditor` shape → the real-editor suite still checks the same snapshot on a real editor.
- Logic tests pass without ever touching VS Code's editor → the real-editor suite is the coverage for that path, and the spec requires it.
- The logic suite's time at 0.5 CPU has not been measured yet → task 2.3 records it before merge.
