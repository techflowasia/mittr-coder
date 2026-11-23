# Tasks

Run `pnpm run compile` and `pnpm test` before marking a task complete. Use fakes for `LLMProvider`, `fetch` and the host ports. A task without its own "Verify" is verified by the test task of its group. Each group lands its own tests and docs.

## 1. Protocol
- [x] 1.1 Add `'mittr'` to `ProviderId` and `PROVIDER_IDS`; add the setup issue `not_signed_in`; add optional `signedIn` and `displayName` to `ProviderStatus`; add a webview message to start sign-in and one to sign out, with hand-written validators. Verify: `pnpm run compile` passes with every `Record<ProviderId, ...>` updated.
- [x] 1.2 Test: `parseWebviewMessage` accepts the new messages and ignores malformed ones; status carries no token field.

## 2. Core adapter
- [x] 2.1 `openai-compatible.ts`: accept `apiKey` as a string or a function returning the current value, asked for on every request; add an optional `onUnauthorized` that is asked once on HTTP 401 before one repeat.
- [x] 2.2 `providers/http.ts` and the adapter: read `error.code` from the body and from a stream frame; map `llm_quota_exhausted` to rate limit, `desktop_entitlement_required` to authentication; keep the code on the error; honour `retry-after`.
- [x] 2.3 Report a reply that ends with finish reason `length` to the caller, still yielding the text and one done marker.
- [x] 2.4 Clean the credential used by each request from its errors, including one that changed during the turn.
- [x] 2.5 Tests: every scenario of the `llm-providers` delta (per-request credential, renew once, second 401, renewal refused, quota code with a status other than 429, quota in a stream frame, entitlement code, token that changed is not echoed, `length`).

## 3. Host ports and session
- [x] 3.1 Add ports in `packages/host/src/ports.ts`: random bytes and SHA-256, a cross-window lock, opening an address in the browser, and a clock. No Node built-ins outside `src/node`. Verify: `layering.test.ts` passes and test helpers provide a fake for each new port.
- [x] 3.2 `MittrSession`: start sign-in (PKCE, ten-minute pending state, newer attempt replaces older), complete it from a callback, exchange, store, refresh before 60 seconds remain, one refresh in flight, lock plus re-read before refresh, 401 clears the session, network error keeps it, sign out.
- [x] 3.3 Tests with a fake clock, fake `fetch`, fake secrets and a fake lock: all scenarios of `mittr-sign-in` (success, late callback, no code, no pending, rejected exchange, replaced attempt, near expiry, another window refreshed, concurrent requests, network error, refresh 401, stale lock, sign out).
- [x] 3.4 Environment addresses as constants (`prod`, `dev`, `local`); test that the token is only ever sent to the chosen one and that other providers never receive it.
- [x] 3.5 Catalog loader: load after sign-in, keep the last list on failure, reload on `agent_not_granted`. Tests for choose, withdrawn, failure and empty.

## 4. Host wiring
- [x] 4.1 `provider-factory.ts`: a `mittr` branch building the OpenAI-compatible adapter at `<origin>/v1` with the token function and `onUnauthorized`; return `not_signed_in` with no session. Never fall back to another provider's key.
- [x] 4.2 `keys.ts`: `status()` reports `mittr` from the session (present, signed in, display name) and set/clear key flows list only providers that use a key.
- [x] 4.3 Controller: show the gateway messages (not entitled, quota, sign-in needed, no models), the neutral notice for a cut-off reply, and reload the catalog on a withdrawn model.
- [x] 4.4 Tests: setup guidance for `mittr`, key flows exclude `mittr`, controller messages, notice styling kind is `notice` and not `error`, `layering.test.ts` still passes.

## 5. Extension
- [x] 5.1 Choose and add `publisher` to `apps/extension/package.json` (open decision 3 in `docs/architecture.md`). The owner chose `techflow`. Verify: `package.json` has `publisher` and the 5.5 test shows the redirect address is `vscode://<publisher>.mittr-coder/auth/callback`.
- [x] 5.2 Commands "Mittr Code: Sign In" and "Mittr Code: Sign Out"; the URI handler for `/auth/callback`; adapters for random/hash, browser opening and the lock file in the global storage folder (with a timeout and stale takeover).
- [x] 5.3 Setting `mittrCoder.mittr.environment` (`prod`, `dev`, `local`), scope `application`; ignore a workspace value.
- [x] 5.4 Watch secret storage changes so other windows update their state.
- [x] 5.5 Tests in a VS Code instance: commands registered, URI handler ignores bad callbacks, workspace environment ignored, adapters.
- [x] 5.6 `docs/architecture.md`: record this follow-up work and decide open decision 3 (`publisher`). Verify: the doc names the phase and the chosen publisher, and `openspec validate --strict --all` passes.
- [x] 5.7 `apps/extension/README.md` and `CHANGELOG.md`: sign-in, the environment setting, what leaves the machine, and that the terminal is not supported. Verify: the README names the commands and the setting exactly as `package.json` does.
- [x] 5.8 A request for the Mittr team, as a section of `docs/architecture.md`: the exact redirect entry per editor scheme, that `DESKTOP_REDIRECT_URIS` is believed to replace the defaults (to confirm with the Mittr team) and, if so, must keep the MittrCraft entries, dev first. Verify: the section lists one entry per scheme and names the MittrCraft entries to keep.

## 6. Web UI
- [x] 6.1 Provider label for `mittr`; Sign in and Sign out controls with the display name; model control as a list of labels for `mittr` and the text box for the others. Verify: the 6.2 tests pass and the tab renders in the Extension Development Host.
- [x] 6.2 Tests: not signed in guidance, signed in display, catalog list sends the alias, text box for other providers, narrow width, keyboard use.

## 7. Terminal and server
- [x] 7.1 `packages/cli` (`args.ts`, `repl.ts`) and the server refuse the `mittr` provider with "sign-in is available in the editor only". Verify: the 7.2 tests pass.
- [x] 7.2 Tests for `--provider mittr`, `/model mittr/...`, and a server request that names it.

## 8. Integration
- [x] 8.1 Run `pnpm run compile`, `pnpm test`, and `openspec validate --strict --all`. Verify: all three exit with code 0.
- [ ] 8.2 Manual check in the Extension Development Host against dev: sign in, pick a model, send a message, sign out, sign in from two windows and refresh in both. Verify: each step behaves as the `mittr-sign-in` scenarios say, and neither window is signed out after both refresh.

## Workflow follow-up

- Archive the change after review and after the dev allowlist entry exists.
- Verify the archived specs with `openspec validate --strict --all`.
