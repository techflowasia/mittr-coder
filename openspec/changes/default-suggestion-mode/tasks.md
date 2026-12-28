# Tasks

## 1. Explicit user preference in the VS Code adapter

- [x] 1.1 Read `suggestions.enabled` through the existing suggestion capability, distinguishing user-level `true`, `false`, and unset while ignoring workspace and folder values. Extend `apps/extension/src/test/settings-store.test.ts` with a fake VS Code configuration to verify that an explicit `false` is not replaced by the manifest default or a workspace value, and that `true` and unset remain distinct.

## 2. Signed-in default and effective Settings value

- [ ] 2.1 Resolve the effective suggestion value in `ChatController` using the design's precedence: capability absent → off; explicit preference → use it; otherwise → current Mittr session status, with off on failure. Reuse that value for the Settings switch and the request gate. Extend `packages/host/src/test/controller-suggestions.test.ts` with fake session and provider ports to cover signed-out defaults, signed-in defaults, explicit opt-in while signed out, unavailable session status, and an explicitly configured non-Mittr provider.
- [ ] 2.2 Wire successful sign-in, restored sessions, and configuration changes to the existing refresh paths without writing the preference or starting a suggestion request. Verify in controller tests that sign-in and reload-like initialization make no provider request, and that the first eligible reply afterward can request suggestions only when the effective value is on.
- [ ] 2.3 Ensure turning suggestions off clears shown suggestions and cancels pending work, including an asynchronous session lookup finishing after the user saves `false`. Verify in controller tests that the stored preference remains `false`, the switch stays off, and a late result cannot start or publish suggestions.

## 3. Opt-out persistence and cancellation tests

- [ ] 3.1 Add controller regression tests using fake session, settings, and provider ports for explicit `false` after successful sign-in and after a fresh controller restores a signed-in session. In both cases, assert that the stored value remains `false`, Settings shows off, and the first otherwise eligible reply makes no provider request or shows suggestions.
- [ ] 3.2 Add an extension integration test that saves `false` through the Settings path, completes sign-in, then recreates the extension state with the same user configuration and signed-in session to simulate reload. Assert that the user-level value remains `false`, the Settings switch remains off, and no suggestion request occurs after an eligible reply. Cover a workspace `true` as well, to verify it cannot override the saved opt-out.

## 4. Disclosure and cross-component verification

- [ ] 4.1 Update the VS Code setting help and the webview Settings disclosure to describe the signed-in default and the existing cost and payload. Verify in existing webview and manifest tests that the switch still reflects the effective value, writes only user-level settings, and retains the disclosure without adding a confirmation dialog.
- [ ] 4.2 Update the suggestion paragraph in `docs/architecture.md` to match the implemented default and preference precedence. Verify the documented behavior against the tests in tasks 1–3 and the two delta specs, including preservation of an explicit opt-out after sign-in and reload.
- [ ] 4.3 Run `pnpm run compile` and `pnpm test` from the repository root, then run `openspec validate default-suggestion-mode --strict --type change`. Record the results and manually verify in VS Code that an explicit opt-out remains off after sign-in and reload, while an unset preference follows the signed-in default without an extra request on either event.