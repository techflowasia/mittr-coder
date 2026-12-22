# Tasks

## 1. Browser selection and lifecycle

- [x] 1.1 Update `packages/cli/src/test/browser-rig.ts` to launch the pinned full Chromium headlessly. Test the selected channel and verify both suites run without system Chrome, downloads or fallback.
- [x] 1.2 Distinguish missing binaries from other startup failures. Test missing and stale caches with system Chrome present, and simulate a launch failure. Check the installation command and phase-specific guidance.
- [x] 1.3 Track disconnects in both suites. Use fake browser events to test early disconnect (including after the last page closes), normal teardown, preservation of the first error and diagnostics that omit tokens and page content.
- [x] 1.4 Reject `MITTR_SKIP_BROWSER=1` at the root `ci:local` entry point. Test the command with `CI` unset and verify a nonzero exit naming the forbidden skip. Test direct runs for a visible local skip and refusal under `CI=true`. Keep the real `mittr serve` checks, fake provider, isolated contexts and existing assertions.

## 2. Contributor setup

- [x] 2.1 Update `README.md` and `docs/architecture.md` for explicit installation, Linux dependencies, cache reuse, upgrades and troubleshooting. Verify the documented commands from a fresh cache and rerun offline with that cache.
- [x] 2.2 Run `pnpm run compile` and `pnpm test` before marking implementation tasks complete. Confirm browser binaries and development dependencies stay out of shipped artifacts.

## 3. Pre-merge verification

Use one implementation commit across all four combinations. For each, use a separate temporary browser cache and record the managed executable and every browser PID with its exit code and signal for the probe and all three runs. Follow [the evidence rules](design.md#collecting-evidence): even with green Mocha results, an abnormal exit fails verification and missing evidence blocks approval. Record failed attempts before rerunning.

- [x] 3.1 On native macOS ARM64 with Node 22 and 24, perform the 60-second probe and three consecutive full browser runs per version per `design.md`. Capture display state and investigate any nonzero teardown, especially the prior Node 24 exit 2.
- [x] 3.2 On a second, native Linux x86_64 host with Node 22 and 24, verify architecture, libraries and sandbox compatibility and repeat the same checks. Keep ARM64 Docker results separate.
- [x] 3.3 Run `pnpm run ci:local` with browsers enabled, plus CLI smoke on Node 22 and 24. Record the commit, environment, versions, durations, test counts, skips, exits and failures in the implementation PR. Require the complete four-combination matrix with no skipped browser tests, unexpected disconnects or abnormal exits before merging the default switch.

Tasks 3.2 and 3.3 closed by [retrospective maintainer acceptance](https://github.com/techflowasia/mittr-coder/pull/193#issuecomment-7941397214) of A–B and C–F respectively. The full matrix followed the merge.
