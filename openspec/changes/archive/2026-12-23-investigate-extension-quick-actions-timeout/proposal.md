# Proposal

## Why

[Issue #227](https://github.com/techflowasia/mittr-coder/issues/227) follows the Phase 5 cross-host checks in `docs/architecture.md`. The Explain test and cleanup exceeded 2000 ms on a burstable Linux host, but changing both CPU capacity and host obscured the cause.

## What Changes

Add opt-in extension test timings and compare paired Linux runs with controlled CPU quotas. Timeout changes, fixes to product code and changes to test coverage are out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `continuous-integration`: diagnose quick-action test delays by phase under verified CPU limits.

## Impact

Test-only diagnostics in `apps/extension/src/test/quick-actions.test.ts` and a sanitized report in `docs/verification/`. No shipped API or dependency changes.
