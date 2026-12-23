# Tasks

## 1. Deadline

- [x] 1.1 Set a 15,000 ms deadline on the "Editor quick actions in the editor" suite with no assertion, test order or product code change.

## 2. Verification

- [x] 2.1 Run `pnpm run compile` and `pnpm run ci:local` locally with diagnostics off and record commit, environment and skipped checks.
- [x] 2.2 On one native Linux x86_64 host, run five suites at 0.5 CPU with the quota verified, record every attempt, and delete the host.
- [x] 2.3 Record the results in `docs/verification/quick-actions-227.md`, saying what remains unexplained about the original host.
