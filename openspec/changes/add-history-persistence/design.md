# Design

## Context

See proposal.md for motivation. What exists today, read from the code:

- `ChatController` holds the conversation in two arrays: `history` (what the model sees: user, assistant with tool calls, and tool results) and `transcript` (what the user sees: messages, tool cards, notices, errors). `ChatSession` is already seeded from a history (`initialMessages`), so continuing a conversation needs no core change. New chat clears both; closing the tab disposes the controller and loses them.
- The tab is created in `ChatPanel`, which has the `ExtensionContext` (with `storageUri`, the per-workspace storage folder) and creates the controller from settings and adapters. `PanelState` is rebuilt from the controller on every state push, so UI state that the host owns survives hiding the tab.
- Tool results in the history are the full text the model saw (file content, command output). The controller sees every tool call event, with its input, before the result.
- Constraints from `openspec/config.yaml`: core and protocol never import `vscode`; API keys live in SecretStorage only; file contents and command output are untrusted data.

## Goals / Non-Goals

**Goals:**
- A conversation survives closing the tab and reloading the window, and continues as if it had not been closed.
- What reaches the disk is bounded, outside the repository, free of keys and of the content of secret-looking files.
- Anything read back is checked; a bad file never breaks anything.
- The save and restore logic is tested without VS Code.

**Non-Goals:**
- Condensing, search, export, sync, restoring the provider or model. See proposal.md.

## Decisions

### D1. Where: the editor's per-workspace storage, as plain files

Options: (a) `ExtensionContext.storageUri` (VS Code's workspace storage, outside the folder); (b) a folder in the workspace such as `.mittr/`; (c) `workspaceState` / `globalState` (key-value storage in VS Code's database).

Chosen (a). It is per workspace, cannot be committed by accident, needs no `.gitignore` entry, and is removed with the workspace's storage. (b) puts conversation text, which can quote file contents, next to the code and into version control. (c) is meant for small values; conversations can be megabytes. Layout: `<storage>/conversations/index.json` (the list) and `<storage>/conversations/<id>.json` (one conversation each). History is used only when `storageUri` exists and its scheme is `file` (a virtual workspace has neither a real folder nor a file storage).

### D2. Format

Conversation file: `{ version: 1, id, title, createdAt, updatedAt, history: HistoryMessage[], transcript: TranscriptItem[] }`. Index file: `{ version: 1, items: ConversationSummary[] }` where a summary is `{ id, title, updatedAt, messages }` (`messages` counts the user and assistant messages). Both are plain JSON. A file whose `version` is not 1 is skipped and never rewritten. Writes are atomic (write a temporary file in the same folder, then rename) and go through one queue so two saves never interleave in this window.

### D3. What is left out, decided when saving, not when running

The live conversation keeps everything the model needs. The saved copy is made from it:

- A tool result whose call was a `read_file` of a secret-looking name (found from the call events the controller already sees, by the same name rule as everywhere else) is replaced by `[Not saved: this was the content of a secret-looking file.]`. The `ok` flag stays.
- Every other tool result is cut to its first 4,000 characters with `[N characters were cut when saved.]` appended.
- The transcript holds no tool output (cards carry summaries and failure reasons only), so there is nothing to remove there. A card that was `running` or `waiting` is saved as `cancelled`.
- Nothing about keys is ever in `history` or `transcript` (they are not in the conversation); the store never receives settings or secrets.

Cutting to the first 4,000 characters loses the end of a long command output (where failures usually are). That is accepted: the cut result only affects conversations opened later, where old results matter least, and the status line of a command comes first.

### D4. Limits and trimming

At most 50 conversations: after a save, if the index holds more, the ones updated longest ago are deleted (file and index entry). One conversation is trimmed when its serialized history and transcript would pass about 1,000,000 characters: whole turns are dropped from the start (a turn begins at a user message and holds everything up to the next one), in the history and in the transcript together (the same number of user turns), so the saved history starts at a user message and no tool call loses its result. The newest turn is always kept.

### D5. Reading is untrusted

`parseConversation(raw)` checks: version 1; `id` matches `^[A-Za-z0-9_-]{1,64}$` (the id is also the file name, so this is what stops a path from being smuggled in); title and times; at most 5,000 history messages with a known role, string content of bounded length, tool calls with a string id and name and bounded input, tool results with a call id and a boolean; **every tool call has a result after it and every tool result answers a call before it**; transcript items of the four known kinds with known card states and bounded text. A failure returns a reason; the file is skipped. Files over 3,000,000 bytes are not read. The list uses the index, but only entries that pass the entry check, and drops entries whose file is gone.

### D6. The index can be rebuilt

If `index.json` is missing, damaged, or of another version, the list is rebuilt by reading each conversation file (skipping bad ones) and the index is written again. Two windows on the same workspace share the folder; each save re-reads the index before changing it, so a lost entry is rare, but a race between two windows can still drop an entry from the index (the file stays). Recorded as a known limit.

### D7. Save points and restore in the controller

The controller keeps `conversationId` (a random id made when the conversation gets its first message) and `createdAt`. It saves: at the end of every turn (in the `finally` that already closes a turn, whatever ended it), before New chat clears, and on dispose (a copy is made synchronously, the write finishes after). A save needs history to be on, a store, a trusted workspace, and at least one message. Opening a conversation: refused while a reply runs; saves the current one first; reads and checks the file; replaces `history` and `transcript`; marks any `running` or `waiting` card `cancelled`; clears pending requests; keeps the provider, model, toggles, and the auto-approve pause as they are; closes the list. If checking fails, the list stays open with the reason.

### D8. The list is host state

`PanelState.history?: { entries, enabled, error? }` is present exactly while the list is open, so hiding and showing the tab shows the same list. The UI sends `history_show`, `history_hide`, `history_open {id}`, `history_delete {id}`, and `history_delete_all`, validated like the other messages. Sending a message closes the list. While a reply runs, open and delete are ignored (and the UI disables their buttons). "Delete all" is confirmed inside the webview with a second press (the host only acts on the final message, which the UI sends only after confirmation).

### D9. Setting

`mittrCoder.history.enabled`, boolean, default `true`, ordinary scope. Turning it off stops saving and hides the list; it deletes nothing. Unlike auto-approve there is no security reason to restrict the scope: a workspace that sets it can only make this workspace's own conversations be saved or not.

### D10. No change to what the model is told

A restored conversation is sent to the provider exactly as the history holds it. No marker, no summary, no system text about restoring.

## Risks / Trade-offs

- [Conversation text is now on disk, and can hold anything typed or printed] → storage outside the repository, no keys, no secret-file content, a 4,000-character cap per result, a setting to turn it off, a one-click delete-all. Text the user or assistant typed, and a command's output within the cap, can still hold secrets; the README says so.
- [A file written by something else, or damaged] → strict checking, skip on failure, bounded sizes, id pattern for the file name.
- [Trimming drops the oldest turns of a very long conversation] → the saved copy loses them (stated in the spec); condensing (next change) is the better answer for long sessions.
- [The live history keeps full results, the saved copy cuts them] → a conversation reopened later behaves slightly differently from one never closed; accepted.
- [Two windows on one workspace] → atomic writes and index reconciliation reduce, not remove, the chance of a lost entry.
- [Saving on every turn writes up to ~1 MB each time] → conversations are small in practice and a write is a single rename; the queue prevents pile-ups.

## Migration Plan

No migration: nothing is stored today. The format has a version so a later change can read or convert it. `PanelState`, `WebviewToHost` gain optional parts. A host without a store (or with saving off) behaves exactly as before. Rollback is reverting the change; saved files stay on disk, unused.

## Open Questions

- Whether the title should be editable. Not now; rename is out of scope.
