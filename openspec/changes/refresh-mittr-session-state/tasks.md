## 1. Propagate session changes across editor windows

- [x] 1.1 Verify VS Code SecretStorage change-event guarantees across windows for the supported engine/API versions; document the result and decide whether an explicit fallback is needed without introducing high-frequency polling.
- [x] 1.2 Add a host/extension port for Mittr session-change notifications and wire a single lifecycle-managed listener to the relevant SecretStorage key; re-read session status from storage and never include token data in event payloads.
- [ ] 1.3 Add tests proving the storage listener ignores unrelated secret keys, reports sign-in/sign-out/refresh changes, is disposed with its owner, and does not leak token material.

## 2. Reconcile open chat state safely

- [x] 2.1 Add a controller action for session changes: on signed-out state clear account-specific catalog/model state and publish status; on signed-in state reload the catalog, preserve a still-valid explicit selection, and select a default only after a successful load when needed.
- [x] 2.2 Guard concurrent session/catalog refreshes with a generation or equivalent so late results from an older session cannot restore stale account data or overwrite a newer selection.
- [x] 2.3 Define and test catalog/model retention on a failed refresh, including the case where the host cannot reliably identify whether cached catalog data belongs to the latest account.
- [x] 2.4 Add controller tests for external sign-out, sign-in and refresh while the chat remains open; assert provider status, display name, catalog and selected model are updated without a ready/reload event.
- [x] 2.5 Add race-condition tests for overlapping sign-in/sign-out/catalog requests and user model/provider selections; assert the newest session and explicit user selection win.
- [x] 2.6 Verify no access/refresh token appears in panel messages, webview state or logs during session propagation.

## 3. Integration verification

- [ ] 3.1 Run focused extension and host tests for session notifications and reconciliation.
- [ ] 3.2 Run `pnpm run ci:local` and verify all checks pass.
