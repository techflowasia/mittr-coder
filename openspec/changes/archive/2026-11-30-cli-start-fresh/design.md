# Design

## Context

`restore-latest-chat` added `restoreLatestConversation` to the shared `ChatController`. It runs when the controller is built and after a successful Mittr sign-in, gated only by the history store being present, enabled and trusted. The VS Code chat view and `createNodeController` (used by the `mittr` command and `mittr serve`) both build a `ChatController` with a history store, so both restore. Only the VS Code chat view was meant to.

## Decision

Add an opt-in `restoreLatest?: boolean` to the controller's `history` dependency. `restoreLatestConversation` returns at once unless it is `true`, before reading anything from the store. The VS Code chat view sets it; `createNodeController` does not.

### Why opt-in rather than opt-out

The controller is shared by several hosts, and starting fresh is the long-standing behavior everywhere except the editor's chat view. Opt-in makes a new host start fresh unless it asks to continue, so this regression cannot come back through a host that forgets a flag.

### Alternatives considered

- **Restore in the extension rather than the controller.** That would move the sign-in ordering and New chat/open race handling (`conversationGeneration`) out of the controller, where they are tested. Rejected as a larger change for no user benefit.
- **A user setting for the terminal.** No one has asked for it, and it adds a setting to document and test. It can be added later on top of the same flag.

## Risks

- A host that should restore but does not set the flag starts empty. Only the VS Code chat view restores today, and it sets the flag, which its tests cover.
