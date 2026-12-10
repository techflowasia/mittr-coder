## Context

See proposal.md for the motivation. Current state on `develop`:

- `extension.ts` calls `chat.restorePendingApproval()` at the end of `activate`. It initializes the controller and reveals the chat only when a recovered approval exists (`chat-view.ts`).
- `ChatController.handle` awaits `initialization` (conversation restore, then approval restore) before answering, so the page's first `ready` response already contains any recovered proposal.
- `PendingCard` focuses Reject on mount and on window `focus`. `ChatViewProvider.focus()` only runs the editor's `mittrCoder.chat.focus` command.
- The webview is retained while hidden, so a reveal of a loaded page does not remount it and the mount-time focus does not run again.

The behavior was built once on an unmerged branch. This design carries it over; code is ported from that work, not merged.

## Goals / Non-Goals

**Goals**
- One reveal on every activation, with no state kept to suppress it.
- A reveal of a loaded page restores Reject focus without touching conversation state.
- No new way for a reveal to start sign-in, a model request or a tool.

**Non-Goals**
- Changing where the view lives, adding a setting to disable the reveal, or touching the Activity Bar icon.
- Changing approval, recovery persistence, auto-approve or secret handling.

## Decisions

**1. A small `introduceChat(open)` function, with no persisted marker.**
`chat-startup.ts` calls `open()` and lets a failure propagate; `activate` reports it with a warning that names the manual "Mittr Code: Open Chat" command. Alternative: keep a `globalState` "introduced" flag so the reveal happens once. Rejected: the requirement is every activation, and a flag is state that can go stale. The `state` parameter of the earlier branch's function is unused, so it is dropped rather than ported.

**2. The recovery check runs first; the reveal always follows.**
`activate` runs the recovery check (failure caught and warned about), then `introduceChat`. `restorePendingApproval` stops revealing and only initializes the controller, so a recovered proposal produces one reveal, not two. Because `handle` awaits `initialization`, the recovered proposal is in the page's first snapshot regardless; ordering keeps failure reporting separate. Alternative: keep `restorePendingApproval` revealing and skip `introduceChat` when it did. Rejected: two code paths for one outcome and a harder-to-state rule.

**3. `focus_chat` is a host-to-page message, posted only when the page is ready.**
`ChatViewProvider.focus()` runs the editor focus command, then posts `focus_chat` if the page has announced `ready` and is the attached one. A page that has not loaded needs no message because it focuses the pending card on its first snapshot. The provider tracks `pageReady`, set on the page's `ready` message and cleared when a view resolves. The message is added to the protocol union and carries no data.
Alternative: re-post a full snapshot. Rejected: it can reset scroll and list state, and it is not a focus signal.

**4. The page turns `focus_chat` into a counter.**
The reducer increments `focusRequest`; `MessageList` and `PendingCard` receive it, and `ApprovalCard`'s focus effect depends on `[pending.id, focusRequest]`. The existing window `focus` listener on `develop` stays, because the editor can focus the page after the message was handled. The earlier branch's separate document-focus listener is dropped as a duplicate of it.
Alternative: a ref/imperative handle. Rejected: the counter fits the existing reducer and needs no new coupling. `focus_chat` changes no conversation state.

**5. The composer focuses on mount only.**
A mount-only effect focuses the textarea when it is enabled. It never re-runs on approval changes, so it cannot steal focus from Reject.

**6. Documentation moves with the behavior.**
`docs/architecture.md` (ChatViewProvider paragraph) and the README quick-start line state that the chat opens on activation and where the editor keeps it.

## Risks / Trade-offs

- **The chat appears on every launch and Reload, which some people will dislike.** → It is the requested product behavior; it stays inside the editor-managed location and does not move a hidden or relocated view. No disable setting is added; revisit if feedback asks for one.
- **Two reveals race (activation reveal and a sign-in callback reveal).** → `mittrCoder.chat.focus` is idempotent, there is one view, and `focus_chat` only sets focus.
- **`focus_chat` fires while the user is typing in the composer.** → It only matters with a pending approval, where the composer is disabled. With nothing pending the page does nothing.
- **Extension-host tests need a VS Code download.** → They run on the contributor's machine. If they cannot run, the result is recorded as not run, not as passed.
- **A reveal during activation could be mistaken for authenticated work.** → The spec forbids it and a test asserts no sign-in, model request or tool starts.

## Migration Plan

No data migration: the legacy "introduced" marker is ignored, not removed. Rollback is reverting the change. It ships only in a future release; version, packaging and publishing are outside this change.
