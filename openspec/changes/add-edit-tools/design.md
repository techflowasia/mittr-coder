# Design

## Context

See proposal.md for motivation. What exists today, read from the code:

- A prepared call can declare an `ApprovalNeed` (`kind`, `summary`, `path?`, `refusal`) that `prepare` computes **synchronously** from the input alone. The loop turns it into an `ApprovalRequest` and waits; the host turns that into a `PendingRequest` card. Nothing in that path can read a file, so it cannot show a diff yet.
- `FileSystemPort` has `read`, `list`, `search`, and an unused `applyEdit(FileEdit)` with a search/replace shape. The Node adapter enforces the workspace boundary through real paths; the overlay adapter serves open editors on reads (`BufferPort.get`) and asks the real file system first, only to check the path.
- `ApprovalKind` is `'secret_read'` only. `ToolRisk` already has `'write'`. The secret-file name rule (`isSecretFileName`) is shared.
- The controller builds the registry with `createWorkspaceTools(files)` plus `ask_user`; the system prompt says the tools are read-only. `PendingInteractions` and `PendingCard` already carry and answer one request at a time.
- Constraints from `openspec/config.yaml`: core and protocol never import `vscode`; every write needs approval; file contents are untrusted data and never approve anything.

## Goals / Non-Goals

**Goals:**
- The user approves exactly what will be written: the diff comes from the real file, and the write is refused if the file moved after the diff was shown.
- An edit that cannot apply never reaches the user as a question.
- Undo works for files open in an editor, and unsaved text is never lost.

**Non-Goals:**
- Deleting or moving files, `run_command`, auto-approve, remembering answers, a VS Code diff editor, multi-edit calls. See proposal.md.

## Decisions

### D1. A call can be checked before the user is asked

Options: (a) make `prepare` async so it reads the file; (b) add an optional step on the prepared call that runs after `prepare` and before the question; (c) read the file inside `run` and fail after approval.

Chosen (b). `prepare` stays synchronous and pure (input validation and path policy, as for the read tools). A prepared call may carry `review(options)`: it reads the real state and returns either a failure (the call ends, the user is not asked) or the `ApprovalNeed`, now including the diff and the text it was made from. (c) would ask the user to approve edits that cannot apply. (a) would change every tool and its tests.

The loop order becomes: prepare, review (if any), ask (if an approval need exists), run. Cancel races the review and the wait as it does today. A call with no `review` behaves exactly as now.

### D2. The diff is computed in the core, from the file and the call

A pure function takes the old text and the new text and returns the diff view: lines marked `context`, `add`, or `remove`, three lines of context, hunks joined with a `gap` marker, at most 200 lines shown and 200 characters per line (longer lines are shortened and flagged), with counts of lines added, removed, and left out. For an edit the old text is the whole file and the new text has the one replacement made; for a new file the old text is empty and at most the first 200 lines are shown.

The diff is computed from the real text, so it cannot be steered by what the assistant says. It lives in the core (not the webview or the host) so every host shows the same thing and it is tested without VS Code. A simple line diff is enough because an edit is one contiguous replacement: the changed region is known, so the function marks the lines of the search text as removed and the lines of the replacement as added, with context taken from the file around it. No diff library is added.

### D3. Writing is `write(path, text, expect)`; the write checks `expect`

`applyEdit(FileEdit)` is replaced by `write(path, text, expect)`, where `expect` is the exact text the diff was made from (or `null` for "the file must not exist"). The adapter writes only if the current text still equals `expect`, otherwise it throws a typed `FileSystemError` of kind `changed`. The tools turn that into "the file changed since the change was shown; read it again" (edit) or "the file now exists" (create). Edits are therefore applied as "the whole new text, if nothing moved", which is simple and cannot apply a stale diff. `FileEdit` is removed with `applyEdit` (nothing uses them).

The comparison and the write happen in the adapter, as close together as the platform allows. This narrows the race to the adapter and cannot remove it for files on disk; it is recorded as a known limit.

### D4. Open files are changed through the editor

Options: (a) always write to disk; (b) when the file is open, apply a `WorkspaceEdit` to the open document; (c) refuse to edit open files with unsaved changes.

Chosen (b). The overlay adapter asks a new `EditorPort.replace(path, expect, text)` for a file that is open: it compares `expect` with the document text, replaces the whole document range through a `WorkspaceEdit` (one undo step), and saves only when the document was not dirty before. If the document is dirty the edit stays unsaved. A file that is not open goes to the Node adapter. The diff shown was made from the editor's text (the overlay already serves that on `read`), so what the user saw is what is applied. (a) would overwrite unsaved text; (c) would block a common case.

Replacing the whole range in one edit keeps the implementation small; undo restores the previous text exactly. Cursor and folding position changes are an accepted effect of that.

### D5. Both tools refuse secret-looking names and never ask

`edit_file` and `write_file` return a `refused` result for a name that `isSecretFileName` matches, in `prepare` terms before any file access, and do not ask the user. The assistant could otherwise talk the user into approving a change to a file whose content was never shown to the model (reading needs its own approval, and showing a diff of a secret file would put its text on screen and into the model's reach through the tool result). Refusing outright is the simpler and safer rule for now.

### D6. Limits and shape of the tools

- `edit_file { path, search, replace }`: all strings; `search` not empty; `search !== replace`; the file at most 1,000,000 characters to edit (above that it fails, saying so), text only, valid UTF-8 (the file system adapter reports non-text as binary, which fails). The match is on the exact text. Line endings: if the file uses `\r\n` and `search` has only `\n`, the call fails as not found rather than guessing; the failure text says the file uses `\r\n` so the assistant can retry.
- `write_file { path, content }`: `content` at most 100,000 characters; the path must not exist; missing folders on the path are created, inside the workspace, only after approval.
- Both use the existing path policy for lexical checks and the adapter for links outside the workspace. An existing link target outside the workspace fails as outside. For a new file, the real path of the nearest existing parent must be inside the workspace.
- Summaries for cards: "Edit src/app.ts" and "Create src/util/math.ts". Results to the model carry counts only, never file text.

### D7. Protocol additions

- `ApprovalKind` gains `edit_file` and `create_file`.
- `DiffView = { lines: { kind: 'context' | 'add' | 'remove' | 'gap'; text: string; shortened?: boolean }[]; added: number; removed: number; omitted: number }`.
- `ApprovalRequest` and the `approval` form of `PendingRequest` gain optional `diff` and `change: 'edit' | 'create'`. Both are validated by the protocol's guards like other state.
- `ToolRisk` stays; the tools use `write`.
- `PanelState` is rebuilt from `pending` on every state message, so a hidden and shown tab gets the same diff with no extra state.

The diff text in `PendingRequest` can be up to roughly 40,000 characters; it is sent in the state message to the webview only while the request is open.

### D8. The card shows the diff as plain text

`PendingCard` renders `diff.lines` as text nodes in a `pre`-like block (no markdown, no HTML), each line with a mark (`+`, `-`, space, or `…` for a gap) as a real character so it does not depend on colour. Colours use the editor theme's diff variables (`--vscode-diffEditor-*`) with fallbacks. A line of `omitted` text is shown after the last line. Reject stays first and focused; the box for messages stays off.

### D9. The tools exist only when they can be used safely

The controller adds `edit_file` and `write_file` to the registry only when the host has an approval path and a file system that can write; otherwise the registry has the read tools and `ask_user` only (nothing to refuse at run time). The loop still fails closed: a call that has an approval need and no port is refused with its `refusal`.

### D10. System prompt

The prompt changes from "read-only" to: you can edit existing files with `edit_file` and create new ones with `write_file`, each only with the user's approval for that exact change; read the file first and copy the text to replace exactly; use the smallest block that is unique; one place per call; do not retry after a "no"; never try to change secret-looking files. The existing test that the prompt names every registered tool is extended to the two tools, and the test that says "read-only" is replaced.

## Risks / Trade-offs

- [Approval fatigue grows as the assistant makes many small edits] → each diff is short and exact; auto-approve is a separate, later, explicit change.
- [The user approves a diff and the file changes before the write] → the write compares the text again and refuses; a small window remains inside the adapter for files on disk.
- [The assistant uses an edit to smuggle something into a file the user does not look at] → the full diff is shown with a cut stated; a cut diff still shows the first 200 lines and the count, and a very long single line is shortened with a mark. A cut hides part of the change; the card says so, and the user can reject. Recorded as a known limit.
- [A model corrupts a file with a near-match] → exactly-one-match is required and a mismatch fails without asking.
- [Whole-document replace in the editor loses cursor and folds] → accepted for now.
- [`\r\n` files and tabs versus spaces cause many "not found" failures] → the failure text names the line-ending cause; the assistant retries after reading.
- [Creating folders on approval could create a deep path unexpectedly] → the card shows the full path being created.

## Migration Plan

No data or settings migration. `FileSystemPort.applyEdit` and `FileEdit` (unused) are replaced by `write`; every implementation is in this repository and changes together. `ApprovalRequest` and `PendingRequest` gain optional fields. A host that does not offer the tools keeps working as before. Rollback is reverting the change.

## Open Questions

- Whether to keep the diff cut at 200 lines or let the user expand it. Not needed for the first version; revisit after using it.
