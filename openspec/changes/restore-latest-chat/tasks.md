# Tasks

## 1. Controller restoration behavior

- [x] 1.1 Refactor conversation hydration in `ChatController` for reuse by automatic restore and explicit history open; existing history-open coverage verifies restored transcript/tool-card normalization, and both paths use the shared hydration logic.
- [x] 1.2 Add controller initialization restore and successful interactive sign-in restore using enabled/trusted history gates, newest-first candidate loading, and safe fallback. Tests cover newest valid restore, fallback past an invalid newest file, empty history without index writes, store-list errors, history gates, successful sign-in restoring saved history, and preserving the current conversation when no earlier saved item exists.
- [x] 1.3 Ensure initialization and sign-in restoration are serialized before state publication and cannot overwrite New chat or explicit open actions. Delayed-store tests verify both New chat and explicit history open take precedence over an in-flight post-sign-in restore.

## 2. Integration verification

- [ ] 2.1 Verify ordinary Mittr session refresh/status changes do not trigger restoration or replace an active conversation. Existing session-change tests cover refresh behavior, but a focused assertion that the active conversation is preserved during refresh is still needed.
- [x] 2.2 Run `pnpm run compile` and `pnpm test` from the repository root and resolve any regressions. Both commands passed; the full repository test run completed successfully (CLI: 204 passing, 3 pending).

## Workflow follow-up

- Archive the change after implementation and review requirements are satisfied.
- Verify the archived result and updated main spec.
