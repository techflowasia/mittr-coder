# X-Mittr-Client backend log check

Purpose: confirm on the Mittr backend that the editor's `X-Mittr-Client` header arrives, without storing tokens, codes, prompts or personal data.

Change: `add-mittr-client-header` (spec #194, implementation #195, archive #196). First released in **v0.13.0** (2026-12-17); use the published v0.13.0 VSIX, or `develop` at `080445f` or later. Release v0.12.0 and earlier do **not** contain this change, so they send no header.

Status: **client-verified; backend not checked (owner decision, 2026-12-18)**. The maintainer decided to close #198 without a backend log check: Mittr works normally in the released v0.13.0, and the backend does not use this header. The header's arrival in backend logs is **not confirmed**; this is not a pass under the criteria below. See [Owner decision record](#owner-decision-record--2026-12-18). The procedure below stays valid if the team wants backend evidence later.

## Roles

| Role | Does |
|---|---|
| Editor tester | Builds and runs the extension, signs in, triggers requests, notes times |
| Backend operator | Has log access for the chosen environment; runs the query and records the result |

Use `dev` (`https://api-dev.mittr.asia`) and a test account with no customer data. Repeat on `prod` only if the team needs production evidence.

## What may be logged

Log or record only these fields for the check:

| Field | Example |
|---|---|
| UTC timestamp | `2026-12-17T03:12:40Z` |
| Method | `POST` |
| Path, **without query string** | `/v1/chat/completions` |
| Status | `200` |
| `X-Mittr-Client` value | `mittr-coder/0.13.0` |
| `x-request-id` (response) | `req_…` |

Never log, copy, screenshot or paste into a ticket:

- `Authorization`, `Cookie`, `Proxy-Authorization` or `Set-Cookie` values
- Query strings (`/auth/desktop/start` carries `code_challenge` and `redirect_uri`; the callback carries `code`)
- Request or response bodies (the exchange body has `code` and `code_verifier`, refresh has the refresh token, chat has prompts)
- Account email, name, user ID or IP address

If the existing logs already hold these fields, query the existing logs and output only the allowed fields. Do not add a header-dump logger.

## 1. Backend preparation

Check whether current logs already record the `X-Mittr-Client` request header. If they do, skip to step 2.

If not, add temporary allowlist logging on `dev` only, before the backend handlers, recording exactly the fields above. Example for Node middleware:

```ts
// Temporary: remove after the check. Records an allowlist only; never headers in bulk.
app.use((req, res, next) => {
  res.on('finish', () => {
    if (!/^\/(v1|desktop|auth\/desktop)\//.test(req.path)) return;
    console.log(JSON.stringify({
      event: 'mittr_client_check',
      at: new Date().toISOString(),
      method: req.method,
      path: req.path, // no query string
      status: res.statusCode,
      client: req.get('x-mittr-client') ?? null,
      requestId: res.get('x-request-id') ?? null,
    }));
  });
  next();
});
```

For a Caddy access log, keep credential redaction on (the default `log_credentials false`) and drop query strings, for example:

```caddyfile
log {
  format filter {
    wrap json
    fields {
      request>uri query {
        delete code
        delete code_challenge
        delete redirect_uri
        delete state
      }
      request>remote_ip delete
      request>client_ip delete
    }
  }
}
```

A Caddy log still holds every other request header. When using it, filter the output with the query in step 3 and share only that output.

Record who enabled the temporary logging and when it must be removed.

## 2. Editor test

1. Check out `develop` (record the commit) and build: `pnpm install && pnpm run compile`.
2. Run the extension in an Extension Development Host (F5), or package and install a VSIX: `pnpm --filter mittr-coder exec vsce package --no-dependencies`. The version shown is `0.13.0`; the header value is the installed manifest `name/version`. Installing the published v0.13.0 from Open VSX or the Marketplace sends the same value.
3. In **user** settings set `mittrCoder.mittr.environment` to `dev` and `mittrCoder.provider` to `mittr`.
4. Note the UTC start time. Run **Mittr Code: Sign Out** if already signed in, then **Mittr Code: Sign In** and finish the browser sign-in with the test account.
5. Open the chat, choose a model from the catalog and send a harmless message such as `Reply with OK`.
6. Optional: open a long enough conversation to trigger condensing, or ask for a sub-agent task; both use `/v1/chat/completions`.
7. Note the UTC end time. Do not share the editor's Output channel, tokens or screenshots containing account details.

Token refresh (`/auth/desktop/refresh`) happens near expiry. Check it opportunistically in the same logs later; it is not required for a pass.

## 3. Log query

Filter the window between start and end, for the paths below, and print only the allowed fields. Example with JSON lines:

```sh
jq -c 'select(.event=="mittr_client_check" and .at >= "START" and .at <= "END")
  | {at, method, path, status, client, requestId}' app.log
```

For a Caddy log, project the fields instead of printing whole entries. Caddy's `ts` is Unix seconds, so give the window as epoch seconds (`date -u -d 'START' +%s` on Linux, `date -j -u -f '%Y-%m-%dT%H:%M:%SZ' 'START' +%s` on macOS):

```sh
jq -c --argjson from START_EPOCH --argjson to END_EPOCH \
  'select(.ts >= $from and .ts <= $to and (.request.uri | test("^/(v1|desktop|auth/desktop)/")))
  | {at: (.ts | todate), method: .request.method, path: (.request.uri | split("?")[0]),
     status, client: (.request.headers["X-Mittr-Client"] // null)}' access.log
```

Caddy records each header as an array: a correct request shows `["mittr-coder/0.13.0"]`. Two elements, or one element containing a comma, means a duplicate.

## 4. Expected result

| Request | Expected `X-Mittr-Client` |
|---|---|
| `POST /auth/desktop/exchange` | `mittr-coder/0.13.0`, exactly one value |
| `GET /desktop/catalog` | `mittr-coder/0.13.0` |
| `POST /v1/chat/completions` (chat, retries, condensing, sub-agent) | `mittr-coder/0.13.0` |
| `POST /auth/desktop/refresh` (if seen) | `mittr-coder/0.13.0` |
| `GET /auth/desktop/start`, callback (browser) | absent — browser navigation is out of scope |

Also expect:

- No `3xx` responses on the direct API routes. The editor rejects API redirects, so a redirect shows up as a failed request.
- A single value, not `mittr-coder/0.13.0, mittr-coder/0.13.0`.
- A later version sends its own version (for example `mittr-coder/0.13.1`); record the value actually seen.
- Requests from v0.12.0 or other clients have no header and still succeed.

Pass: exchange, catalog and at least one chat completion in the window carry the expected value, and the browser routes do not.

## 5. Clean up

1. Remove the temporary logging and confirm removal.
2. Delete any exported log extract after recording the result.
3. Sign out of the test account in the Development Host if it is no longer needed.

## 6. Result record

Fill in and keep only this table:

| Item | Value |
|---|---|
| Date (UTC) and window | |
| Environment | dev / prod |
| Editor source commit | |
| Install method | Development Host / VSIX |
| Log source | application / Caddy / other |
| exchange | present / absent / not seen |
| catalog | present / absent / not seen |
| chat completions (count) | |
| refresh | present / absent / not seen |
| browser start/callback | absent / present |
| Duplicate values or 3xx | none / details |
| Temporary logging removed | yes, by whom, when |
| Result | pass / fail |
| Checked by | |

## Owner decision record — 2026-12-18

No backend result was recorded: the table above is intentionally left blank, and no backend log was read. The assistant had no access to the backend servers or logs. On 2026-12-18 the maintainer chose to record the check as client-verified and close #198.

Evidence on the client side only:

| Item | Evidence |
|---|---|
| Header code | `mittrFetch` (`packages/host/src/mittr-fetch.ts`) sets one `X-Mittr-Client` value on requests to `/v1/`, `/desktop/` and `/auth/desktop/` of the configured Mittr origin, refuses other destinations and sends `redirect: 'error'` |
| Automated tests | `mittr-fetch.test.ts` (one value, caller headers kept, no redirect follow), `mittr-session.test.ts` (exchange and refresh), `mittr-catalog.test.ts` (catalog), `mittr-wiring.test.ts` (chat completions); part of `ci:local`, which passed on the release commit |
| Released build | `mittr-coder-0.13.0.vsix` (SHA-256 `0ae2c7328089e4bd28bf3ef12db65bb346e5efcab3659ae27853c29a5bcaa3bf`); its `dist/extension.js` contains `X-Mittr-Client` and `redirect:"error"` |
| Production use | On 2026-12-17, sign-in on `prod`, the model catalog and chat replies succeeded with that VSIX in VS Code 1.151.0 (14:12:30–14:15:30 UTC) and Insiders 1.152.0-insider (14:08:00–14:10:30 UTC); see `publish-extension-open-vsx.md` |
| Maintainer report | Mittr works normally with v0.13.0 (2026-12-18) |

What this shows: the client sends the header, and the production server accepts these requests without a redirect. What it does not show: that the header reaches the backend application unchanged, that it is single-valued there, or that browser routes lack it. A proxy that dropped or duplicated the header would not change any of the observations above, because the backend does not use it.

If a backend log check is done later, fill in the table in section 6, set Status to its result, and keep this record.
