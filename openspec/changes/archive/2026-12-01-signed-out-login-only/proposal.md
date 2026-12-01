# Proposal

## Why

When a person is not signed in to Mittr, the chat panel still shows the full interface (top bar, History, composer, mode and model controls) plus two separate sign-in prompts (a banner and an account bar). None of it can be used before signing in. The signed-out panel should show one thing: a Login button.

## What Changes

- In the editor, when the selected provider is `mittr` and nobody is signed in, the chat panel shows only a single Login button. The top bar, transcript, history, banner, account bar, composer, mode picker and model controls are not shown.
- Pressing Login starts the existing sign-in flow (`sign_in` message). Nothing else about sign-in changes.
- When sign-in completes (or the session appears from another window), the normal panel is shown again.
- Other providers (API key providers) and the browser (`mittr serve`) UI are unchanged.
- Out of scope: the sign-in protocol (PKCE, secrets, callback), host controller logic, the sign-out flow, and the setup guidance for other providers.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `chat-panel`: Setup guidance for a signed-out Mittr person is a Login-only panel instead of a banner in the full interface.

## Impact

- `apps/webview-ui` only: `App.tsx`, a new signed-out view component, `MittrAccount` (its signed-out branch becomes unreachable and is removed), styles and tests.
- No protocol, host, or extension manifest change. Roadmap: post-Phase 5 polish on the editor-only Mittr sign-in capability.
