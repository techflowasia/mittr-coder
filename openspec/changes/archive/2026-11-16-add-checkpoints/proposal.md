# Proposal

## Why

The assistant can now edit and create files, and with the user's own auto-approve settings it can do so without asking. Rejecting a change before it happens is the main protection, but once a reply has changed several files there is no way back except the editor's per-file undo, which is lost when a file is closed. Users need a simple way to take back everything the assistant changed in its last reply. This is the first change of Phase 4 in docs/architecture.md ("checkpoints/rollback"); sub-agents and the MCP client follow as separate changes, and the Mastra runtime is deferred.

## What Changes

- The host remembers, for each reply that changed files, what every file was before and what the assistant made it (a checkpoint). It records only changes that really happened, from the same file system the edit tools use, so auto-approved and approved changes are treated alike.
- After a reply that changed files, the chat shows a bar naming those files and an **Undo** button. Undo puts each file back as it was: an edited file gets its earlier text, a file the assistant created is deleted.
- Undo is safe: a file that was changed by anyone after the assistant's change is left as it is and reported, and everything else is still undone. Open files are restored through the editor, so the user can redo.
- Undo works one reply at a time, newest first. It is available between replies only.
- The assistant is told on the user's next message that the changes were undone, so it does not work from a stale picture.
- Commands are not undone. When a command ran in the reply, the bar says so.
- Checkpoints are kept in memory only (the last 10 replies with changes, within a size limit) and are dropped on New chat, on opening a saved conversation, and when the tab closes.

## Capabilities

### New Capabilities
- `change-checkpoints`: what is remembered, when undo is offered, what undo does and refuses, and what the assistant is told.

### Modified Capabilities
- `chat-panel`: the bar that offers Undo and names the files.

## Impact

- `packages/protocol`: `PanelState.checkpoint`, an `undo_changes` message with strict parsing.
- `apps/extension`: a recorder around the workspace file system, the checkpoint store and undo, a safe delete in the file adapter, controller wiring.
- `apps/webview-ui`: the Undo bar.
- `packages/core` needs no change: the edit tools already call `write(path, text, expect)`, which carries the before and after text, and no delete is added to the core file port, so no tool can delete a file.
- Docs: `docs/architecture.md`, extension README and CHANGELOG.

## Out of scope

- Undoing commands or anything outside the files the edit tools wrote.
- Saving checkpoints to disk, undo after the tab closes, or choosing an older reply to undo.
- A delete tool for the assistant.
- Git integration (stashes, commits, shadow repositories).
- Sub-agents, MCP, and the Mastra runtime (other Phase 4 items).
