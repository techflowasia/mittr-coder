# Tasks

## 1. Select a default model after catalog reconciliation

- [ ] 1.1 Update the Mittr catalog reconciliation path in `packages/host/src/controller.ts` to select the first catalog alias only when a successful catalog load leaves the model empty; verify the controller publishes the selected alias in chat state.
- [ ] 1.2 Add controller tests proving an empty model selects the first available catalog alias after successful initialization/reload, sign-in, and signing in again after sign-out; verify the selected alias is present in published state and can be used to send a prompt.
- [ ] 1.3 Add controller regression tests proving a valid configured model and an explicit in-session selection are preserved, an invalid configured model falls back to the first catalog model, failed or empty catalogs do not select a model, and sign-out clears the selected model/catalog; verify existing no-model guidance remains for an empty catalog.
- [ ] 1.4 Add a webview test proving the Mittr selector has no catalog options when signed out.

## 2. Integration verification

- [ ] 2.1 Run focused controller and webview tests plus `pnpm run ci:local`; verify all tests and checks pass.
