# Tasks

## 1. Controller restoration behavior

- [ ] 1.1 Refactor conversation hydration in `ChatController` for reuse by automatic restore and explicit history open; verify existing history-open tests pass and state normalization remains identical.
- [ ] 1.2 Add controller initialization restore and successful interactive sign-in restore using enabled/trusted history gates, newest-first candidate loading, and safe fallback; verify tests cover latest valid item, invalid newest fallback, empty history without index writes, disabled history, untrusted/no workspace, store errors, and sign-in preserving the current conversation.
- [ ] 1.3 Ensure initialization and sign-in restoration are serialized before state publication and cannot overwrite New chat or explicit open actions; verify with controller tests covering delayed store reads and user actions.

## 2. Integration verification

- [ ] 2.1 Verify ordinary Mittr session refresh/status changes do not trigger restoration or replace an active conversation; exercise the session-change tests or add focused regression coverage.
- [ ] 2.2 Run `pnpm run compile` and `pnpm test` from the repository root and resolve any regressions.

## Workflow follow-up

- Archive the change after implementation and review requirements are satisfied.
- Verify the archived result and updated main spec.
