# Tasks

## 1. Core Implementation

- [ ] 1.1 Add async initialization method to check Mittr session status and set provider default accordingly
- [ ] 1.2 Update controller constructor to call the async initialization method after construction
- [ ] 1.3 Verify that explicit provider configuration is preserved over the default

## 2. Testing

- [ ] 2.1 Add test for provider defaulting to mittr when session is active and no explicit provider is configured
- [ ] 2.2 Add test for provider defaulting to anthropic when no session is active and no explicit provider is configured
- [ ] 2.3 Add test for explicit provider configuration being preserved regardless of session status
- [ ] 2.4 Add test for model selection persisting across restart when provider remains the same
- [ ] 2.5 Add test for stale Mittr model being cleared after logout

## 3. Integration Testing

- [ ] 3.1 Test editor restart scenario with active Mittr session and no explicit provider
- [ ] 3.2 Test editor restart scenario with active Mittr session and explicit provider configuration
- [ ] 3.3 Test editor restart scenario without active Mittr session
- [ ] 3.4 Verify that the fix does not break existing provider selection behavior

## 4. Documentation

- [ ] 4.1 Update code comments in controller.ts to explain the new initialization logic
- [ ] 4.2 Update any relevant documentation about provider selection behavior

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.