# Tasks

## 1. Request diagnostics

- [x] 1.1 Emit a fixed request-start message at dispatch; controller tests verify one log per actual request, no log when suppressed, and no conversation data.
- [x] 1.2 Connect the editor log port to Mittr Code Output after auditing other log messages; verify adapter filtering with extension tests. Only fixed suggestion messages are forwarded; actual Output display was not manually verified.

## 2. Integration verification

- [x] 2.1 Run host and extension tests, root compile and tests, and strict OpenSpec validation; record results and any manual verification limits. `pnpm run compile` and `pnpm test` passed; host 938 passing (22 pending), extension 107 passing, CLI 216 passing (3 pending); strict change validation passed. Extension test used an installed VS Code after version lookup timed out. The actual Output channel was not manually inspected; lint reported warnings in pre-existing untracked JavaScript.
