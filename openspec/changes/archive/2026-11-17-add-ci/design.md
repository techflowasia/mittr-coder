## Context

See proposal.md - Why. Facts checked when this was written: the repository is private and has no workflow; the root scripts are `build:libs`, `build:ui`, `check-types`, `lint` and `test` (`test` runs every package's tests, and the extension's `pretest` compiles, bundles and lints, then `vscode-test` downloads VS Code and runs 39 tests in it); the local toolchain is Node 24.21.0, pnpm 12.21.0 and OpenSpec 2.0.0; the root has no `packageManager` field; `.npmrc` enables pre/post scripts. The e2e tests of the CLI exercise the built web page when it exists, so the page must be built before the tests run.

## Goals / Non-Goals

**Goals**
- The same commands a developer runs, from a clean checkout, on every pull request.
- A workflow with the least trust it needs.

**Non-Goals**
- Anything in the proposal's out-of-scope list.

## Decisions

### D1. When it runs
`pull_request` (any target) and `push` to `develop`. Alternative: also `push` to every branch (duplicates the pull request run). Chosen: the two triggers. `pull_request_target` is never used: it runs with secrets against code from a change.

### D2. One Linux job
A single `ubuntu-latest` job runs every step, with a 30-minute timeout. Alternatives: a job per check (faster wall time, but each repeats the install and the build, and minutes are billed per job); a macOS job too (10 times the price for a private repository, and the code under test is platform-neutral apart from the shell and process behavior the end-to-end tests already exercise on Linux). Chosen: one Linux job; a macOS job can be added later if a macOS-only bug appears.

### D3. The extension's tests
They start VS Code, which needs a display: the step runs under `xvfb-run`. VS Code is downloaded by the test runner on each run (about 100 MB), not cached: a cache adds an action and a cache-poisoning surface for a saving of seconds. Alternative: skip the extension tests in CI (loses the one suite that proves the editor integration). Chosen: run them under `xvfb-run`.

### D4. Fixed versions
Node 24 (the version in use; `@types/node` is 24), pnpm pinned by a new `packageManager` field in the root `package.json` (read by both the workflow and local tools, so they cannot drift), and the OpenSpec CLI installed at the exact version in use (`npm install -g @fission-ai/openspec@2.0.0`, which needs Node 22.12 or newer). Alternative: floating `latest` (a new release could redden a PR that did not change anything). Chosen: exact versions, bumped by a normal PR.

### D5. Frozen install
`pnpm install --frozen-lockfile` fails when `package.json` and the lock file disagree, which is what a PR that forgot the lock file would do. The repository's minimum-release-age setting stays in force.

### D6. Permissions and the actions themselves
The workflow sets `permissions: contents read` at the top, checks out with `persist-credentials: false`, has no secrets and no `workflow_dispatch` inputs. The three actions it uses (checkout, setup-node, the pnpm setup) are pinned to a full commit SHA with the version in a comment, using versions at least two weeks old, as with dependencies. If a tag's commit cannot be resolved when the change is applied, the exact version tag is used and the task says so. Alternative: floating major tags (a moved tag runs new code in the job).

### D7. Order of steps
install, `build:libs`, `build:ui` (the editor bundle, the web page and their bundle checks), `check-types`, `lint`, `test` (under `xvfb-run`), then `openspec validate --strict --all`. Each is its own step so a failure names the check. Alternative: one `run` with `&&` (a failure names nothing). The build runs before the tests because the end-to-end tests use the built page.

### D8. Concurrency
`concurrency` is keyed on the workflow and the pull request number (or the ref for a push), with `cancel-in-progress` only for pull requests, so a push to `develop` is never cancelled by another.

### D9. Required checks
Making the workflow required (branch protection) is a repository setting, not code. The change does not touch it; the PR text tells the owner how to turn it on. Alternative: try to set it with the API (outward-facing and needs admin rights). Chosen: leave it to the owner.

## Risks / Trade-offs

- [The extension tests could be flaky or fail under `xvfb-run` on the runner] -> run the workflow on the change's own pull request and read the result before merging; if a test fails only there, fix the workflow or report it, never skip the suite quietly.
- [`packageManager` could make a local pnpm complain] -> check locally that a clean clone installs with the field present.
- [Runs cost minutes] -> one job, a cancelled older run, a timeout.
- [A broken workflow file does nothing and looks fine] -> the proof is a green run on the PR and a red run from a deliberately failing commit on a scratch branch (deleted afterwards).

## Open Questions

- None that change the specs or the tasks. Whether to add a macOS job later depends on whether a macOS-only failure ever appears.
