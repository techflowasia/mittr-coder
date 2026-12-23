# Proposal

## Why

[Issue #232](https://github.com/techflowasia/mittr-coder/issues/232): the quick-action editor suite spends nearly all its time waiting for VS Code to open and close an editor. On a 0.5 CPU Linux host that was up to 4.6 s per body and 4.7 s per teardown, so #231 raised its deadline to 15,000 ms. The action logic itself took under 1 ms when called directly. The tests that check logic should not need a real editor, and the tests that check the real editor path should be kept separate.

## What Changes

- Split "Editor quick actions in the editor" into two suites:
  - **Real editor:** the cases that need a real editor, a real selection, real diagnostics or the registered command. Keeps the 15,000 ms deadline and the timing diagnostics.
  - **Action logic:** the cases that check refusals, the warning and the chat state. They run against a stand-in editor that is not opened, so they need neither an open editor nor the extension activated.
- Keep every assertion the same. No product code changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `continuous-integration`: quick-action logic is checked without opening an editor, and the real editor path stays covered.

## Impact

Test files under `apps/extension/src/test/` and one added requirement in the continuous-integration spec. No shipped API, product code or dependency changes. Every existing case still runs.
