# Design

## Context

See `proposal.md` and `specs/chat-panel/spec.md`. `App` in `apps/webview-ui/src/App.tsx` renders the whole panel. The host already sends the `mittr` provider status (`signedIn`) in `state.providers`, and `host.features.editorSetup` is true only in the editor. The signed-out prompts today are `SetupBanner` (only after a failed send, via `setupIssue`) and `MittrAccount`.

## Decisions

### Decide in the webview from existing state

Options: (a) add a host message or state flag; (b) derive it in `App` from `state.provider === 'mittr'`, `host.features.editorSetup`, and the `mittr` entry of `state.providers` having `signedIn === false`.

Chosen: (b). The host already publishes everything needed, so there is no protocol or controller change, and the view follows the existing status updates (sign-in, sign-out, session change from another window).

### Gate only Mittr in the editor

Options: gate every provider on Mittr sign-in, or only when `mittr` is selected.

Chosen: only when `mittr` is selected. API key providers do not need a Mittr account and must stay usable. A browser (`editorSetup` false) cannot sign in, so gating it would leave a dead end.

### Missing status is not "signed out"

If the `mittr` status is absent (host without sign-in, or state not yet received) the full interface is kept. Only an explicit `signedIn: false` shows the Login-only view.

### One Login button, nothing else

A new `SignInGate` component renders a centered Login button only. The `Loading…` state, the top bar and all other controls are not rendered. `MittrAccount` keeps only its signed-in branch, since its signed-out branch and the `bannerOffersSignIn` prop can no longer be reached. `SetupBanner` keeps its `not_signed_in` branch for other callers and tests but it is not shown in this state.

## Risks / Trade-offs

- [A person who selected `mittr` cannot reach the provider picker while signed out] → Accepted per the request; the provider is changed in settings, and signing in restores the interface.
- [Flash of the full UI before the first status arrives] → The webview shows `Loading…` until the first snapshot, which already contains the status.

## Migration Plan

None. Rollback is reverting the webview change.
