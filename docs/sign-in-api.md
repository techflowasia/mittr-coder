# Desktop sign-in and model API (as used by MittrCraft)

How MittrCraft signs a person in with Microsoft (Entra ID / AD) and calls models
through Mittr, written so another desktop client — for example a VS Code
extension — can use the same API.

Sources: `mittr-craft/packages/mittr-server/src/mittr/{broker,sign-in,auth-routes,session,catalog-routes,shim-routes}.js`
and `apps/api/src/desktop/*`, `apps/api/src/openai/openai.controller.ts`,
`apps/api/src/auth/auth.guard.ts` in this repository.

## Base URL

| Environment | Base URL |
|---|---|
| prod | `https://api.mittr.asia` |
| dev | `https://api-dev.mittr.asia` |
| local | `http://localhost:3000` |

Everything below is relative to that origin. Note: the desktop auth routes
have **no** `/api` prefix (`/api/auth/*` belongs to better-auth).

## 1. Sign-in (OAuth-style authorization code + PKCE)

```
client                         Mittr API                         Microsoft
  | create verifier/challenge     |                                  |
  | open browser: GET /auth/desktop/start?code_challenge=..&redirect_uri=..
  |------------------------------>| park request, set nonce cookie   |
  |                               |--------------------------------->| AD login
  |                               |<---------------------------------|
  |                               | GET /auth/desktop/callback       |
  |<------------------------------| 302 <redirect_uri>?code=...      |
  | POST /auth/desktop/exchange {code, code_verifier, redirect_uri}  |
  |------------------------------>|                                  |
  |<------------------------------| {accessToken, refreshToken, expiresAt, subject}
```

### 1.1 PKCE pair

```js
const verifier = crypto.randomBytes(32).toString('hex');
const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
```

S256 only. There is no `state` parameter; the verifier binding is the protection.

### 1.2 `GET /auth/desktop/start`

Opened in the **system browser**, not fetched.

| Query | Value |
|---|---|
| `code_challenge` | the challenge above |
| `redirect_uri` | must match the server allowlist **exactly** (see §5) |

The server redirects to Microsoft. After AD login it calls back to
`/auth/desktop/callback` (internal), then redirects the browser to
`<redirect_uri>?code=<one-time code>`.

The pending sign-in lives **10 minutes**.

### 1.3 `POST /auth/desktop/exchange`

```http
POST /auth/desktop/exchange
Content-Type: application/json

{ "code": "...", "code_verifier": "...", "redirect_uri": "<same as start>" }
```

The code is spent on first presentation, success or not — never retry with the
same code; start over.

Response `200`:

```json
{
  "accessToken": "opaque",
  "refreshToken": "opaque",
  "expiresAt": 1763460000000,
  "subject": { "userId": "usr_...", "displayName": "Name" }
}
```

`expiresAt` is epoch **milliseconds**. Access token lives **1 hour**; refresh
token **30 days** (capped by the session's own end).

### 1.4 `POST /auth/desktop/refresh`

```http
POST /auth/desktop/refresh
Content-Type: application/json

{ "refresh_token": "..." }
```

Returns the same shape as exchange, with **both** tokens rotated. The old
refresh token dies immediately; presenting it again after the 30-second race
grace is treated as reuse and **revokes the whole session** (`401
desktop_refresh_invalid`).

MittrCraft refreshes when less than 60 s remain and keeps **one refresh in
flight per account**. A network error is not a sign-out; only a `401` is.

## 2. Calling Mittr

Every call sends `Authorization: Bearer <accessToken>`. The API guard accepts a
desktop token only on routes marked `@AllowDesktopSession()` — the `/v1/*`
gateway and the `/desktop/*` routes.

### 2.1 `GET /desktop/catalog` — which models this person may use

```json
{
  "bundleVersion": 1,
  "issuedAt": 1763460000000,
  "subject": { "userId": "usr_...", "displayName": "Name" },
  "models": [
    { "alias": "mittr-fast", "label": "MITTR Fast", "family": "gpt" }
  ],
  "mcp": [], "skills": [], "knowledge": []
}
```

- `alias` is opaque: send it back exactly as `model`. Do not parse it.
- `label` is the display name.
- `mcp`/`skills`/`knowledge` are present only when an admin configured them;
  an absent key and `[]` mean different things. A model-only client can ignore them.

### 2.2 `POST /v1/chat/completions` — OpenAI-compatible

```http
POST /v1/chat/completions
Authorization: Bearer <accessToken>
Content-Type: application/json

{ "model": "<alias from catalog>", "messages": [...], "stream": true, "tools": [...] }
```

Standard OpenAI Chat Completions request/response, SSE when `stream: true`.
MittrCraft forwards the engine's body unchanged and only swaps the
`Authorization` header, so anything an OpenAI client library sends works.
Any OpenAI SDK pointed at `baseURL = <origin>/v1` with `apiKey = accessToken`
works, as long as the token is refreshed before each call.

Desktop requests are never stored in Memory (`noStore`).

Errors worth handling:

| Status | Body `error.code` | Meaning | MittrCraft does |
|---|---|---|---|
| 401 | — | token expired/revoked | refresh, then sign in again on 401 from refresh |
| 403 | `desktop_entitlement_required` | user not allowed this model | show refusal |
| 403 | `agent_not_granted` | model withdrawn from desktop | resync catalog |
| non-2xx | `llm_quota_exhausted` (also inside an SSE `data:` frame) | weekly quota used up | detect by body code, not status; show quota message, no retry |
| 200 | `finish_reason: "length"` | output cut at model limit | tells user to ask "continue" |

Honour `retry-after`, `retry-after-ms`, `x-should-retry` response headers; log
`x-request-id`. MittrCraft allows up to 300 s of silence before giving up.

### 2.3 Other routes MittrCraft uses (optional)

| Route | Use |
|---|---|
| `GET /api/quota/me` | this week's quota |
| `POST /desktop/speech/transcribe`, `/desktop/speech/synthesize`, `GET /desktop/speech/readiness` | voice |
| `/desktop/work`, `/desktop/jira/issues/`, `/desktop/plane/issues` | work-item lookup |
| `POST /desktop/audit` | desktop audit trail |

## 3. Who can use it

- Must be a Mittr account (same Microsoft AD login as the web app) that is active.
- Models come from the platform keys issued for the desktop
  (`DesktopAccessService.platformModels`), filtered per person by
  `provider_model` eligibility. A VS Code client sees exactly what MittrCraft
  sees for the same person, and shares the same weekly quota.

## 4. Sketch for a VS Code extension

```ts
const ORIGIN = 'https://api-dev.mittr.asia';
const redirectUri = `${vscode.env.uriScheme}://${context.extension.id}/auth/callback`;

let pending: { verifier: string; createdAt: number } | null = null;

async function signIn() {
  const verifier = crypto.randomBytes(32).toString('hex');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  pending = { verifier, createdAt: Date.now() };
  const url = new URL('/auth/desktop/start', ORIGIN);
  url.searchParams.set('code_challenge', challenge);
  url.searchParams.set('redirect_uri', redirectUri);
  await vscode.env.openExternal(vscode.Uri.parse(url.toString(), true));
}

vscode.window.registerUriHandler({
  async handleUri(uri) {
    if (uri.path !== '/auth/callback' || !pending) return;
    if (Date.now() - pending.createdAt > 10 * 60_000) return;
    const code = new URLSearchParams(uri.query).get('code');
    const { verifier } = pending;
    pending = null;
    const res = await fetch(`${ORIGIN}/auth/desktop/exchange`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code, code_verifier: verifier, redirect_uri: redirectUri }),
    });
    if (!res.ok) throw new Error(`sign-in rejected: ${res.status}`);
    await context.secrets.store('mittr.session', JSON.stringify(await res.json()));
  },
});
```

Then: read `/desktop/catalog` for the model picker, call `/v1/chat/completions`
with the alias, refresh via `/auth/desktop/refresh` before `expiresAt - 60s`.

Pitfalls specific to VS Code:

- **One refresher only.** Each VS Code window runs its own extension host but
  `SecretStorage` is shared. Two windows refreshing with the same refresh token
  trips reuse detection and revokes the session. Re-read the stored session
  right before refreshing and serialise (e.g. a lock file, or only refresh from
  the window that holds it, others re-read).
- `vscode.env.uriScheme` is `vscode`, `vscode-insiders`, `antigravity`, `cursor`, `windsurf`…
  Each distinct scheme is a distinct `redirect_uri` that must be allowlisted.
- Never send the token to a webview; keep calls in the extension host.

## 5. Server change required before a new client works

`/auth/desktop/start` refuses any `redirect_uri` not in the allowlist
(`400 desktop_redirect_not_allowed`). The allowlist is the env var
`DESKTOP_REDIRECT_URIS` (comma-separated, exact match), read in
`apps/api/src/desktop/desktop.module.ts`.

**Setting it is believed to replace the defaults** (taken from the Mittr team's
docs, not checked against the server code; confirm with the Mittr team before
setting it). If it does, the value must keep the existing MittrCraft and editor
entries (such as VS Code) whenever adding new editor schemes like
`antigravity://techflowasia.mittr-coder/auth/callback`, or existing clients break:

```
DESKTOP_REDIRECT_URIS=mittrcraft://auth/callback,mittrcraft-dev://auth/callback,vscode://<publisher>.<extension-name>/auth/callback,antigravity://<publisher>.<extension-name>/auth/callback
```

Set it per environment (Infisical dev first, prod after the extension is proven
on dev), then restart the API.
