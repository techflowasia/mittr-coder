# Tasks

## 1. Controller restoration behavior

- [ ] 1.1 Refactor conversation hydration in `ChatController` for reuse by automatic restore and explicit history open; verify existing history-open tests pass and state normalization remains identical.
- [ ] 1.2 Add one-time controller initialization restore using enabled/trusted history gates, newest-first candidate loading, and safe empty fallback; verify tests cover latest valid item, invalid newest fallback, empty history, disabled history, untrusted/no workspace, and store errors.
- [ ] 1.3 Ensure initialization restoration completes before initial state is published and cannot overwrite New chat or explicit open actions; verify with controller tests covering delayed store reads and user actions.

## 2. Integration verification

- [ ] 2.1 Verify ordinary Mittr session refresh/status changes do not trigger restoration or replace an active conversation; exercise the session-change tests or add focused regression coverage.
- [ ] 2.2 Run `pnpm run compile` and `pnpm test` from the repository root and resolve any regressions.

## Workflow follow-up

- Archive the change after implementation and review requirements are satisfied.
- Verify the archived result and updated main spec.
