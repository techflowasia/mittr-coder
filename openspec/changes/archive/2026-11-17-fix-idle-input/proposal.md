# Proposal

## Why

The chat tells every panel that it is idle (`running: false`) before it is ready to take the next message. A message, a mode change or an undo that arrives in that short gap is silently dropped: no error, no reply, nothing in the transcript. A person typing cannot hit the gap (it is the length of one file write), but the browser page and any script that reacts to the idle state can, and the end-to-end test of `mittr serve` hit it twice on a clean checkout and had to be given a sleep to work around it. A panel that says "idle" must mean "ready".

## What Changes

- The controller accepts a message, a mode change and an undo from the moment it reports idle. The guard that covers the start of a reply (resolving the provider, building mentions) hands over to the "running" flag once the reply is running, instead of lasting until the reply's save has finished.
- Saves are already done one at a time in the order requested (by the conversation store), so a reply starting while the previous reply is still being saved cannot leave the older text on disk; tests now pin that down. No code change is needed for it (found while applying: the first plan to add a second queue in the controller was redundant and was dropped).
- A start that is already in progress still ignores a second message, as before.
- The workaround in the `serve` end-to-end test (waiting for the saved file and sleeping) is removed.

## Capabilities

### New Capabilities
- none

### Modified Capabilities
- `chat-panel`: what the panel's idle state promises about the next message, mode change and undo.

## Impact

- Changed: `packages/host/src/controller.ts` (a few lines), new tests in `packages/host`, the `serve` end-to-end test in `packages/cli`.
- No change to the protocol, the UI, the extension's behavior for a person typing, or any setting.
- Phase: not one of the numbered phases of docs/architecture.md; it is a fix found while building Phase 5's checks and continuous integration.

## Out of scope

- Queueing a message that arrives while a reply is running (it is still ignored; the UI disables the box then).
- Any other behavior of the controller, including how a turn is run, cancelled or condensed.
- A change to how conversations are stored or to their file format.
