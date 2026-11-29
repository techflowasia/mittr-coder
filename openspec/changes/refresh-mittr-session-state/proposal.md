# Proposal

## Why

After the editor's Mittr session changes outside the currently open chat view—such as signing out or signing in from another window—the view can continue showing stale account, catalog, or model state until it is reloaded. This maintenance change completes the editor-only Mittr sign-in experience in Phase 5 by making open chat views reflect the latest session promptly and consistently.

## What Changes

- Keep the VS Code chat's displayed Mittr sign-in status, display name, catalog, and selected model synchronized with the latest stored session when another editor window signs in, signs out, or refreshes the session.
- On session changes, clear account-specific catalog/model state when signed out; when signed in, refresh the catalog and reconcile the selected model without replacing a still-valid explicit selection.
- Ensure session updates are reflected in an already-open chat without requiring a view reload, and continue to expose no token material to the webview.
- Out of scope: changes to CLI/server authentication, Mittr gateway APIs, token storage format, or automatic sign-in.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mittr-sign-in`: Specify that session changes from another editor window are propagated to the current window and its open chat view.
- `chat-panel`: Specify that an open chat view reflects the latest Mittr session status and corresponding catalog/model state without a reload.

## Impact

- Likely implementation: VS Code session storage/change notification and refresh handling in `apps/extension`, plus state/catalog reconciliation in `packages/host` and the chat UI as needed.
- Tests: multiple-window session sign-in/sign-out/refresh propagation, open-view state updates, catalog/model reconciliation, and continued token isolation.
- No public API, dependency, storage-format, CLI, or server changes are intended.
