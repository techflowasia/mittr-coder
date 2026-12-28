# Tasks

## 1. Core Implementation

- [ ] 1.1 Add an async session-check step to `this.initialization` in `ChatController` constructor that re-reads `deps.settings.get('provider')`, and when it is not a valid `ProviderId` and `deps.mittr` exists, calls `deps.mittr.session.status()` — if `signedIn` is true, sets `this.provider = 'mittr'` and `this.configuredMittrModel = this.model !== ''`. Wrap in try-catch, falling back to `anthropic` on error. Verify: `pnpm run compile` passes with no type errors.
- [ ] 1.2 Ensure the session-check step runs before `restoreLatestConversation()` in the initialization chain, so the provider is correct when history is restored. Verify: the existing `controller-history.test.ts` tests still pass.

## 2. Testing

- [ ] 2.1 Add test: provider defaults to `mittr` when session is active and no explicit provider is configured. Use a fake `MittrSession` whose `status()` returns `{ signedIn: true }`. Verify: `pnpm --filter @mittr/host run test` passes.
- [ ] 2.2 Add test: provider defaults to `anthropic` when no session is active and no explicit provider is configured. Use a fake `MittrSession` whose `status()` returns `{ signedIn: false }`. Verify: `pnpm --filter @mittr/host run test` passes.
- [ ] 2.3 Add test: explicit provider configuration is preserved regardless of session status. Set `provider: 'anthropic'` in fake settings, use a fake `MittrSession` with `signedIn: true`. Verify: provider stays `anthropic`. `pnpm --filter @mittr/host run test` passes.
- [ ] 2.4 Add test: session check failure falls back to `anthropic`. Use a fake `MittrSession` whose `status()` throws. Verify: provider is `anthropic` and no error propagates. `pnpm --filter @mittr/host run test` passes.
- [ ] 2.5 Add test: provider is `mittr` before the first `handle()` call when session is active. Verify: after `await controller.initialization` (or equivalent), `controller` state shows provider `mittr`. `pnpm --filter @mittr/host run test` passes.

## 3. Integration Verification

- [ ] 3.1 Run `pnpm run compile` and `pnpm test` from the repo root. Verify: all tests pass, including the previously failing `ChatController - Provider Default After Restart` test.

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.