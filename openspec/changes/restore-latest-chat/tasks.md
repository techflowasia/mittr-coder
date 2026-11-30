# Tasks

## 1. Controller restoration behavior

- [x] 1.1 Refactor conversation hydration in `ChatController` for reuse by automatic restore and explicit history open; existing history-open coverage verifies restored transcript/tool-card normalization, and both paths use the shared hydration logic.
- [x] 1.2 Add controller initialization restore and successful interactive sign-in restore using enabled/trusted history gates, newest-first candidate loading, and safe fallback. Tests cover newest valid restore, fallback past an invalid newest file, empty history without index writes, store-list errors, history gates, successful sign-in restoring saved history, and preserving the current conversation when no earlier saved item exists.
- [x] 1.3 Ensure initialization and sign-in restoration are serialized before state publication and cannot overwrite New chat or explicit open actions. Delayed-store tests verify both New chat and explicit history open take precedence over an in-flight post-sign-in restore.

## 2. Integration verification

- [x] 2.1 Verify ordinary Mittr session refresh/status changes do not trigger restoration or replace an active conversation. Added a focused controller test that checks the active transcript remains unchanged after `mittr_session_changed` when saved history exists.
- [x] 2.2 Run `pnpm run compile` and `pnpm test` from the repository root and resolve any regressions. Both commands passed; the full repository test run completed successfully (CLI: 204 passing, 3 pending).

## 3. Sign-in restore review fixes

- [x] 3.1 Show the no-models notice in the conversation that is open after the sign-in restore, instead of adding it before the restore replaces the transcript. Test: an empty catalog with saved history restores the chat and keeps the notice.
- [x] 3.2 Stop rehydrating an in-memory copy of the pre-sign-in conversation when nothing can be restored; the open conversation is left untouched, so secret-call markers and checkpoints stay. Tests: a conversation whose save failed stays open across sign-in, and its secret file content is never written once saving works again; with history disabled the open conversation is unchanged.
- [x] 3.3 Skip reloading the open conversation when it is the newest saved one, using the id it was saved under (not a separately generated copy id), and remove the ineffective exclusion set. Test: sign-in keeps the open conversation, reads no conversation file back, and shows the notice.
- [x] 3.4 Remove the redundant guard before saving on New chat; `saveConversation` already skips empty conversations.
- [x] 3.5 Re-run `pnpm run compile`, `pnpm test` and `openspec validate restore-latest-chat --strict`. All passed (host: 805 passing, 21 pending; server: 51; extension: 64; CLI: 204 passing, 3 pending).

## Workflow follow-up

- Archive the change after implementation and review requirements are satisfied.
- Verify the archived result and updated main spec.
