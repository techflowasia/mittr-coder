# Design

## Context

The Mittr API signs a person in with Microsoft itself and then issues opaque desktop tokens. It accepts no Entra token directly. Access tokens last one hour, refresh tokens thirty days and are rotated on every refresh. Presenting an old refresh token again after a 30-second grace revokes the whole session. The gateway speaks OpenAI Chat Completions, so the existing adapter can be reused. See `docs/sign-in-api.md`.

## Decisions

### 1. Sign-in mechanism
Options: VS Code's built-in `microsoft` authentication provider; a custom OIDC client against Entra; the Mittr desktop flow.
Chosen: the Mittr desktop flow. The gateway accepts only its own tokens, so an Entra token would have to be exchanged anyway, and the desktop flow already does that.

### 2. Where the session logic lives
Chosen: a `MittrSession` class in `packages/host`, using ports only: fetch, secrets, a clock, random bytes and SHA-256 (for PKCE), a cross-window lock, and opening a browser address. Node built-ins stay in `src/node` and the extension's adapters, so a later host can supply its own.

### 3. Refresh safety across windows
Windows share secret storage, and reusing a rotated refresh token revokes the session.
Options: refresh in every window (rejected: revokes sessions); refresh only in the window that signed in (rejected: that window may be closed); re-read the stored session just before refreshing, keep one refresh in flight per process, and take a lock shared by all windows.
Chosen: the last one. The lock is a port (`LockPort`); the extension implements it with a lock file in its global storage folder, with a timeout so a crashed window cannot block refresh for ever. After taking the lock the session is read again: if it is newer than the one this window held, it is used and no refresh call is made.

### 4. How the token reaches the adapter
Options: pass a string when the provider is built; pass a function that returns the current token.
Chosen: the OpenAI-compatible adapter accepts `apiKey` as `string | (() => Promise<string | undefined>)` and an optional `onUnauthorized(): Promise<boolean>`. A turn can run for many requests and last longer than the margin before expiry, so the token is asked for on every request. On HTTP 401 the adapter calls `onUnauthorized` once; if it returns true, the request is sent once more. Error text is cleaned of the token that request used.

### 5. Which server the token goes to
Options: a free URL setting; a fixed list.
Chosen: a setting `mittrCoder.mittr.environment` with the values `prod`, `dev` and `local`, scope `application`, so a workspace cannot send the token to another host. The addresses are constants in the host package. `local` is the only HTTP address and is a loopback address, which `validateBaseUrl` already allows.

### 6. Redirect address
`${vscode.env.uriScheme}://${context.extension.id}/auth/callback`. This needs a `publisher` in `apps/extension/package.json`, which does not exist yet; the owner of the Marketplace or release channel chooses it (open decision 3 in `docs/architecture.md`). The Mittr team must add one allowlist entry per editor scheme (`vscode`, `vscode-insiders`, `cursor`, ...). The allowlist is exact match. Setting it is believed to replace the defaults (from the Mittr team's docs, not checked against the server code), so confirm with the Mittr team and, if it does, keep the MittrCraft entries. Dev first.

### 7. What `ProviderStatus` says for `mittr`
Options: reuse `keyPresent`; add new fields only.
Chosen: keep `keyPresent` meaning "a credential is present" (true when signed in) so existing UI logic keeps working, and add optional `signedIn` and `displayName`. No token, part of a token, or hash of one is ever in a status.

### 8. Model entry
Chosen: for `mittr` the model is chosen from the catalog (label shown, alias sent). The text box with suggestions stays for the other providers. If the catalog cannot be loaded, the chat says so and keeps the last known list.

### 9. Gateway errors
Chosen: read `error.code` from the response body, and from an SSE `data:` frame, in addition to the status. `desktop_entitlement_required` is category authentication with its own message; `agent_not_granted` reloads the catalog; `llm_quota_exhausted` is category rate limit, is never retried, and is detected by code, not by status. `finish_reason: "length"` produces a neutral notice that the reply was cut and the user can ask to continue. `retry-after` headers are honoured for 429 and 5xx; `x-request-id` is kept in the log without the token.

### 10. Terminal and server hosts
Chosen: out of scope. The CLI refuses `--provider mittr` and `/model mittr/...` with a message that sign-in is available in the editor only.

## Risks

- Setting `DESKTOP_REDIRECT_URIS` is believed to replace the defaults (not checked against the server code). If it does, a value without the MittrCraft entries breaks MittrCraft sign-in.
- What the catalog contains is not known yet (whether Claude, Codex or local models appear). The design does not depend on it.
- A callback with a code can be triggered by any local application that opens a `vscode://` address. The one-time code is useless without the verifier, which exists only in memory in this window, and a callback with no pending sign-in is ignored.
- Lock files can be left behind. The lock has a timeout, and a stale lock is taken over.
- Reusing the adapter for a bearer token changes the meaning of "API key" in its messages. Messages and specs say "credential" where both are meant.

## Open questions

- `publisher` value.
- Who asks the Mittr team to add the redirect entries, and when.
- Whether the catalog should be cached between sessions (not in this change; it is loaded after each sign-in and when a model is withdrawn).
