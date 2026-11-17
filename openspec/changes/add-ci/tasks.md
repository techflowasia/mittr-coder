## 1. Prepare

- [x] 1.1 Add `"packageManager": "pnpm@12.21.0"` to the root `package.json`; verify that a fresh clone in a temporary folder runs `pnpm install --frozen-lockfile` cleanly and that `pnpm run build:libs` still works there (found while verifying: pnpm 12 also records the package manager in the lock file, so the frozen install failed until `pnpm install` added a `packageManagerDependencies` section to `pnpm-lock.yaml`, which is part of this change)

## 2. The workflow

- [x] 2.1 Write `.github/workflows/ci.yml` as designed (triggers, read-only token, no secrets, pinned actions and versions, the steps in order, `xvfb-run` for the tests, concurrency, timeout); resolve each action's version to a full commit SHA with `gh api`, or use the exact tag and say so in the file and the PR
- [x] 2.2 Verify the file locally: it parses as YAML, every step command exists as a script or tool in a clean clone, and the whole command sequence passes in that clean clone (as the workflow would run it, without `xvfb-run` on macOS) (found while verifying: the clean clone exposed two races in `serve.e2e.test.ts`, fixed in the test; see the PR)
- [x] 2.3 Open the change's pull request and verify GitHub runs the workflow on it and every step is green on the Linux runner, including the extension's tests under `xvfb-run`; record the run link and the duration (run 44022695361: https://github.com/techflowasia/mittr-coder/actions/runs/44022695361, all steps green, about 3 minutes)
- [x] 2.4 Prove a failure is visible: on a scratch branch push a commit with a deliberately failing test and check the run is red at the test step; delete the branch afterwards, and record the run link (PR #49 closed, branch deleted: run 44023081731 failed at the Test step, the OpenSpec step was skipped)
- [x] 2.5 Prove the frozen install: on the scratch branch add a dependency to a package without updating the lock file and check the install step fails; delete the branch afterwards (PR #50 closed, branch deleted: run 44023090920 failed at Install dependencies with ERR_PNPM_OUTDATED_LOCKFILE, every later step skipped)

## 3. Docs and checks

- [x] 3.1 Add a short "Checks" section to the README: what runs on a pull request and a push to `develop`, the commands to run the same locally, that live tests are opt-in and never run in CI, and how to make the workflow a required check (a repository setting)
- [x] 3.2 Run `pnpm run check-types`, `pnpm run lint` and `pnpm test` from the repo root and verify all pass; `openspec validate add-ci --strict` and `openspec validate --strict --all`
