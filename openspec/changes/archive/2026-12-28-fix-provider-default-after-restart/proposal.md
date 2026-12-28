# Proposal

## Why

After restarting the editor (or reloading the window), the provider default is always `anthropic` even when the user has an active Mittr session and no explicit provider configured in settings. The `ChatController` constructor at `packages/host/src/controller.ts:243` unconditionally falls back to `'anthropic'` without checking the Mittr session status first. This contradicts the existing spec requirement in `llm-providers` ("Provider default respects active Mittr session") and causes the test `ChatController - Provider Default After Restart` to fail. A previous fix attempt (`2026-12-27-fix-provider-model-default-after-restart`) was archived but the code was not fully corrected, so the regression persists.

## What Changes

- Modify the `ChatController` constructor to check the Mittr session status asynchronously before deciding the default provider. When no provider is explicitly configured and the Mittr session is active, the default SHALL be `mittr`; otherwise `anthropic`.
- Ensure the initialization sequence (`this.initialization`) includes the session check so the provider is correct before the first message is handled.
- Preserve the existing behavior: an explicitly configured provider (via settings) is always respected regardless of session status.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `llm-providers`: The requirement "Provider default respects active Mittr session" is already specified but not correctly implemented. The implementation must be fixed so the constructor's async initialization checks the Mittr session before defaulting.

## Impact

- **Code:** `packages/host/src/controller.ts` (constructor and initialization logic).
- **Tests:** `packages/host/src/test/` — the existing failing test `ChatController - Provider Default After Restart` must pass.
- **No breaking changes:** explicit provider configuration is preserved; only the fallback default changes.
- **Roadmap phase:** Post-Phase 5 (Mittr sign-in enhancement, same area as `add-mittr-sign-in`).