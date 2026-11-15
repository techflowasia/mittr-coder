# Proposal

## Why

A conversation lives only in the tab's memory: closing the tab or reloading the window loses it, including the work the assistant did and the reasoning behind it. Phase 3's goal is that multi-step tasks run reliably across a long session; a session that cannot survive a reload is not long. Saving conversations, listing them, and opening one again is the base the rest of Phase 3 (condensing, modes) builds on.

## What Changes

Roadmap phase: **Phase 3, Agentic** (`docs/architecture.md`), first of four planned changes (`add-history-persistence`, `add-context-condensing`, `add-mentions-and-diagnostics`, `add-modes`).

- Conversations are **saved automatically** to the editor's storage for the current workspace (`ExtensionContext.storageUri`), outside the repository, so they can never be committed by accident. Nothing is saved when no folder is open or the workspace is not trusted.
- A **History** button next to New chat shows the saved conversations of this workspace (title, time, number of messages). The user can **open** one to continue it, **delete** one, or **delete all** (asked twice).
- **New chat** saves the conversation it leaves; closing the tab saves it too.
- A saved conversation keeps what the user saw (messages and tool cards) and what the assistant saw (the history), so it continues as if it had never been closed.
- **Privacy:**
  - API keys are never saved.
  - The content of a **secret-looking file** the user approved reading is **not saved** (it is replaced by a short note in the saved copy); the assistant is told that content was not kept.
  - Every saved tool result is kept to **4,000 characters** (cut with a note), so a long command output or file does not sit on disk in full.
  - A setting, `mittrCoder.history.enabled` (on by default), turns saving off; with it off, nothing is written or listed.
- **Limits:** at most 50 conversations per workspace (the oldest is deleted when a 51st is saved), and one conversation is cut to its newest whole turns when it would pass about 1,000,000 characters.
- What is read back is **checked before use**: a file that is damaged, from a newer version, or not shaped as expected is skipped, never trusted, and never breaks the list.
- The assistant is **not told** that a conversation was restored.

**Explicitly out of scope:**
- Condensing or summarizing a long history (the next change).
- Search, rename, export, import, pinning, or syncing history between machines.
- Restoring the provider and model of a conversation (the tab keeps the user's current choice).
- Restoring a request that was waiting for the user, or a command that was running: those end as cancelled when the conversation is saved.
- Saving drafts, attachments chips, or the auto-approve pause.
- Removing secrets from text the user or the assistant typed, or from a command's output beyond the 4,000-character cut.

## Capabilities

### New Capabilities
- `chat-history`: what is saved and where, what is left out, the limits, how a conversation is restored, and how stored data is checked.

### Modified Capabilities
- `chat-panel`: New chat saves what it leaves; the History button, the list, and its open and delete actions.

## Impact

- `packages/protocol`: a conversation summary type, the history messages from the UI (show, hide, open, delete, delete all) with validation, and the list in the panel state.
- `apps/extension`: a conversation store (no `vscode`: validation, limits, redaction, listing, atomic writes over a small files port), a Node files adapter on the editor's storage folder, the controller (save after each turn, on New chat and on closing, open and delete, the list), the chat panel wiring (storage folder, trust, the setting), `package.json` (the setting), README and changelog.
- `apps/webview-ui`: the History button, the list view with open, delete, and delete-all confirmation, and the empty state.
- `packages/core`: no change. `ChatSession` is already seeded from a history.
- Security and privacy: this is the first time conversation text is written to disk. It rests on storage outside the repository, no keys, no secret-file content, a cap on every saved result, strict checking on read, and a one-click way to delete everything.
