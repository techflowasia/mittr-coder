# Tasks

## 1. Webview

- [x] 1.1 Add `SignInGate` (`apps/webview-ui/src/components/SignInGate.tsx`): a single Login button that calls `onSignIn`.
- [x] 1.2 In `App.tsx`, when `host.features.editorSetup`, `state.provider === 'mittr'` and the `mittr` status has `signedIn === false`, render only `SignInGate` (no top bar, banner, account bar, composer or controls).
- [x] 1.3 Reduce `MittrAccount` to the signed-in view and drop `bannerOffersSignIn`.
- [x] 1.4 Add styles for the gate to `styles.css`.

## 2. Tests

- [x] 2.1 `SignInGate` test: one Login button, posts through `onSignIn`, nothing else rendered.
- [x] 2.2 `App` tests: signed-out Mittr in the editor shows only Login and posts `sign_in`; no History, New chat, composer, model controls or banner; after a signed-in state the full UI returns; other providers, a browser host, and a missing status keep the full UI.
- [x] 2.3 Update `MittrAccount` and existing `App.mittr` tests for the removed signed-out branch.

## 3. Verification

- [x] 3.1 `pnpm run compile` and `pnpm test` pass; `openspec validate --strict signed-out-login-only` passes.
