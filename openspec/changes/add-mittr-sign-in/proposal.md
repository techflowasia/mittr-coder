# Proposal

## Why

Staff sign in with Microsoft (Entra ID / AD) and use models through the Mittr gateway, which issues its own desktop tokens (`docs/desktop-sign-in-api.md`). Today the extension needs a personal API key per provider, so a shared key has to be copied onto each laptop, and the platform cannot apply per-person entitlement or quota. Signing in removes the key from the laptop and lets the gateway decide who may use which model.

## What Changes

- A new provider `mittr`. The user signs in through the system browser (authorization code with PKCE), the session is kept in secret storage and refreshed, and requests go to `POST /v1/chat/completions` with the access token.
- The model list comes from `GET /desktop/catalog`. The alias is sent unchanged as `model`; the label is shown.
- Commands "Mittr Code: Sign In" and "Mittr Code: Sign Out".
- The webview learns only whether the person is signed in and their display name. It never receives a token.
- Gateway errors (not entitled, model withdrawn, quota used up, output cut off) are shown in plain words, and a 401 is retried once after a refresh.
- The OpenAI-compatible adapter accepts a credential that is fetched for each request, so a token that is refreshed during a long turn is always current.

Out of scope:

- Sign-in for the terminal (`mittr`) and `mittr serve`. The server only accepts exact redirect addresses, so these hosts need a server-side change first (a device or loopback flow).
- Speech, work-item, quota, audit, MCP, skills and knowledge routes of the Mittr API.
- A general system of provider profiles, an Anthropic-style bearer adapter, and the Responses API.
- Any change to the existing `anthropic` and `openai-compatible` providers. A local model keeps using `openai-compatible` and never receives a Mittr token.
- Production rollout. The first release targets the dev environment.
- Editing the server's redirect allowlist (a request to the Mittr team, see the design).

Roadmap phase: `docs/architecture.md` has no phase for this. Phases 0–5 are done, so this is follow-up work after Phase 5, built on the provider interface of Phase 1 and the host package of Phase 5. The design step records it in `docs/architecture.md` (open decision 3, `publisher`).

## Capabilities

### New Capabilities
- `mittr-sign-in`: signing in with the Mittr desktop flow, keeping and refreshing the session, loading the model catalog, and showing gateway failures.

### Modified Capabilities
- `llm-providers`: the OpenAI-compatible adapter takes a per-request credential and retries a 401 once; gateway error codes are categorized; tokens are protected like keys.
- `api-key-storage`: the `mittr` provider has no API key; its session is stored like one and is never shown to the webview.
- `chat-panel`: provider choice includes `mittr`, the model is picked from the catalog for it, and setup guidance covers "not signed in".

## Impact

- `packages/protocol`: `ProviderId` gains `'mittr'`; `SetupIssue` gains `not_signed_in`; `ProviderStatus` gains `signedIn` and `displayName`; a webview message to start sign-in, with a hand-written validator.
- `packages/core`: `openai-compatible.ts` and `providers/http.ts`.
- `packages/host`: a `MittrSession`, new ports (random/hash, lock, open-browser), `provider-factory.ts`, `keys.ts`, a catalog loader. It must not import `vscode`, and outside `src/node/` it must not use Node built-ins.
- `apps/extension`: `publisher` in `package.json` (needed for the redirect address), commands, the URI handler, the `mittrCoder.mittr.environment` setting.
- `apps/webview-ui`: the provider label, a Sign in button, the catalog picker.
- `packages/cli`: `PROVIDER_IDS` is used to validate `--provider` and `/model`, so `mittr` must be refused there with a clear message until the CLI can sign in.
- Tests use fakes for `LLMProvider`, `fetch` and the host ports; `layering.test.ts` must keep passing.
- No new dependencies.
