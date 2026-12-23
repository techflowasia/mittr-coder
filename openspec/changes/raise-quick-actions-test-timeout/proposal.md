# Proposal

## Why

[Issue #227](https://github.com/techflowasia/mittr-coder/issues/227): the quick-action editor tests fail on a CPU-limited Linux host. The controlled runs in `docs/verification/quick-actions-227.md` reproduced it: at 0.5 CPU all ten suites failed with 19 Mocha 2000 ms timeouts, while unrestricted runs passed. The time was spent in editor open and close, not in the action logic. The suite was still on Mocha's 2000 ms default, while three other extension suites that wait on the editor host already use 15,000 ms.

## What Changes

- Give the "Editor quick actions in the editor" suite a 15,000 ms deadline, as three other extension suites have.
- Keep every assertion, the test order and the product code unchanged.
- Run the extension suite five times at 0.5 CPU on one native Linux host to show the quick-action tests pass, and record the result.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `continuous-integration`: the extension's quick-action editor tests must tolerate a CPU-limited host without weakening what they assert.

## Impact

One line in `apps/extension/src/test/quick-actions.test.ts`, one addition to `docs/verification/quick-actions-227.md` and one new requirement. No shipped API, product code or dependency changes. A real hang is still caught, now after 15 s instead of 2 s.
