# Proposal

## Why

Phase 5 follow-up (other hosts, `docs/architecture.md`): the browser checks for `mittr serve` depend on a developer's installed Chrome. In [PR #191 diagnostics](https://github.com/techflowasia/mittr-coder/pull/191#issuecomment-7731549329), Chrome 159 disconnected after about 30 seconds even on blank pages. One exit can fail multiple cases sharing a browser. Selecting the browser revision through the pinned Playwright dependency removes a source of variation. The cause of those exits remains unknown.

## What Changes

- Run both CLI browser suites with Playwright-managed full Chromium in headless mode. Provide an explicit installation step and actionable failures instead of falling back to system Chrome.
- Keep explicit skips visible in developer test runs. Make `pnpm run ci:local` reject skips even when the shell does not set `CI`. Preserve all existing browser assertions.
- Require repeatable results on macOS ARM64 and native Linux x86_64 with Node 22 and 24 before merging the default change. Linux ARM64 Docker results are preliminary.

Out of scope: product browser support, provider or server changes, shipping a browser, new hosted CI, automatic retries and a general fix for Chrome shutdown on macOS.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `continuous-integration`: define the browser prerequisite, managed launch and failure behavior for local browser checks.

## Impact

The implementation affects the root `ci:local` entry point, CLI test rig and tests, contributor setup in `README.md`, and the browser decision in `docs/architecture.md`. Contributors need a matching browser cache and Linux system libraries. Use the existing `playwright-core` development dependency; no runtime package or public API change.

## Review and rollout

The planning PR covers these OpenSpec artifacts only. Validate the change strictly and record local CI against the current setup before merging it. After approval and merge, use a separate implementation branch. The four native OS/Node combinations in [the verification plan](design.md#verification-before-merging-the-implementation) gate the implementation PR. Approval of the plan is not evidence that the new browser has passed those checks.
