# Proposal

## Why

When a user signs in to Mittr and then reloads the editor or restarts the IDE, the provider and model settings do not default to Mittr as they did during login. This creates confusion because the user expects their Mittr provider to remain selected after restart, but instead they see a different provider (likely Anthropic) as the default.

## What Changes

- Fix the provider and model default initialization logic to respect the Mittr provider when the user has a valid Mittr session
- Ensure that after editor restart, if a user is signed in to Mittr, the provider defaults to `mittr` instead of `anthropic`
- Update the controller initialization to check for an active Mittr session before falling back to the default provider

## Capabilities

### New Capabilities

None - this is a bug fix to existing behavior.

### Modified Capabilities

- `llm-providers`: The provider selection logic needs to be updated to check for an active Mittr session and default to Mittr when appropriate, rather than always defaulting to Anthropic when no explicit provider is configured.

- `mittr-sign-in`: The sign-in capability needs to ensure that the provider selection persists correctly across editor restarts when a valid session exists.

## Impact

- **Affected code**: `packages/host/src/controller.ts` (provider initialization logic around line 243)
- **Affected tests**: Tests in `apps/extension/src/test/mittr-auth.test.ts` and `packages/host/src/test/` that verify provider defaults
- **User experience**: Users who sign in to Mittr will now have their provider selection persist correctly after editor restart
- **Breaking changes**: None - this fixes incorrect behavior

## Roadmap Phase

This change belongs to the **Core Platform** phase, specifically improving the reliability and user experience of the provider selection system.