# Tasks

## 1. Controller and hosts

- [x] 1.1 Add an opt-in `restoreLatest` flag to the controller's `history` dependency; `restoreLatestConversation` returns before reading the store unless it is set, at start and after sign-in.
- [x] 1.2 Set `restoreLatest: true` in the VS Code chat view's history wiring; leave `createNodeController` (the `mittr` command and `mittr serve`) without it.

## 2. Tests

- [x] 2.1 Turn the flag on in the existing restore tests, which stand for the VS Code chat view.
- [x] 2.2 Controller tests: without the flag nothing is restored or read at start, and sign-in keeps and saves the open conversation.
- [x] 2.3 CLI end-to-end test with the real process: in a trusted folder with saved runs, neither a second one-shot run nor an interactive run sends or prints the earlier conversations, while the earlier run is confirmed saved.

## 3. Verification

- [x] 3.1 Run `pnpm run ci:local` from the repository root and resolve any regressions. Passed: host 807 passing / 21 pending, CLI 205 passing / 3 pending, core 520, protocol 137, server 51, extension 64; `openspec validate --strict --all` 28 of 28; CLI package and smoke passed. The new controller and CLI tests fail with the restore unconditional and pass with the fix. Two CLI end-to-end assertions changed on 2026-11-30 to fit the restore (commit `2bad447`) are reverted to their original form, which holds again now that each run starts fresh.
