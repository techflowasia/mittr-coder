# Design

## Context

The controller takes a `PanelPort` and the messages the webview sends, and pushes `snapshot`, `state` and `event` messages. `parseWebviewMessage` validates every inbound message strictly. The shared Node builder (`createNodeController`) and the trust decision (`resolveTrust`) give a host everything else. Facts checked when this was written: `hono` 4.13.19 (1.3 MB unpacked) and `@hono/node-server` 2.1.8 (140 KB, peer `hono` 4); the versions are pinned and at least two weeks old when installed. A web page can send a request to `127.0.0.1` from any origin (a simple `fetch` or form post), and a page whose DNS name is rebound to `127.0.0.1` is then same-origin to the server, so a local server must not rely on the network alone.

## Decisions

### D1. Package and framework
- `packages/server` is a library; the CLI depends on it for `mittr serve`. It uses Hono (routing, headers, streaming responses) with `@hono/node-server` (the Node listener), as the roadmap said. Only these two dependencies; nothing else is added. The alternative, plain `node:http`, has no dependencies but leaves body limits and header handling to hand-written code; Hono is small and widely used.

### D2. Binding
- `startServer` always listens on `127.0.0.1`; there is no host option and no way to pass one. The port is random unless the caller gives one. Only IPv4 loopback is used, so `localhost` resolving to `::1` simply does not connect.

### D3. The token
- 32 random bytes, base64url, made at each start, held in memory only, never written anywhere. The start function returns the URL `http://127.0.0.1:PORT/#token=TOKEN` for the caller to print once. The fragment is never sent to the server, a log, or a Referer.
- `/api` calls need `Authorization: Bearer TOKEN`. The comparison hashes both sides with SHA-256 and compares the digests with `timingSafeEqual`, so length and content do not leak through timing. No cookies are used, so there is no CSRF to defend; the browser must be handed the token explicitly, which another site cannot do.
- Failed attempts are counted over a minute; after 10, every `/api` call gets 429 until a minute has passed without a new failure. A correct token while locked out is also refused until the lock ends, so guessing cannot continue.

### D4. Host, Origin and fetch metadata
- A middleware runs first on every request: the `Host` header must be exactly `127.0.0.1:PORT` or `localhost:PORT` (rebinding makes the browser send the attacker's name). If `Origin` is present it must be `http://127.0.0.1:PORT` or `http://localhost:PORT`; `Origin: null` is refused. If `Sec-Fetch-Site` is present it must be `same-origin` or `none`. A refusal is 403 with a short fixed body.
- No `Access-Control-*` header is ever sent and `OPTIONS` is answered 405, so a browser cannot complete a cross-origin request that needs a preflight, and the bearer header always needs one.

### D5. The endpoints
- `GET /` returns the static page. With a `staticDir` it serves only `index.html`, `index.js` and `index.css` from it (a fixed allow-list; any other path is 404, and no path is built from the request). Without one it returns a small built-in page that says the server is running and that the web UI is not installed. Static files need no token: they hold no secrets, and the page needs them before it can read the fragment.
- `GET /api/events` (token) returns `text/event-stream`. Each controller message is one `data:` line of JSON; a comment line is sent every 15 seconds to keep the connection open. On connect the server asks the controller for a fresh snapshot, which goes to every open stream (the UI treats a snapshot as the whole truth, so this is safe). At most 5 streams are open; the sixth gets 429. A stream ends when the client goes or the server stops.
- `POST /api/message` (token) needs `Content-Type: application/json` (415 otherwise), at most 256 KiB (413), valid JSON (400), and a message the strict parser accepts (400, with a fixed body that does not echo the input). It hands the parsed message to the controller without waiting for the turn to end and answers 202 with `{}`; an error inside the controller is logged without the message and shown through the controller's own state, not in the HTTP reply.
- Anything else is 404; a wrong method on a known path is 405.

### D6. Headers
- Every response: `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-origin`, `X-Frame-Options: DENY`. Pages add `Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`. The built-in page has no script and no inline style.

### D7. One session
- One controller per process. Several browser tabs may watch it and any holder of the token may answer a request; whoever holds the token is the user. The host's own rule still applies: an answer counts only if it names the request that is open now.
- The panel for the controller is a broadcaster that keeps the newest state and sends each message to every open stream. A slow stream is dropped rather than letting memory grow (the queue for one stream is capped).

### D8. Trust, keys and configuration
- `mittr serve` reads the configuration, environment keys and trusted-folders decision exactly as the terminal host does (the same functions), with the same rules: untrusted means no auto-approve, no MCP servers, no saved history. With a terminal it asks the trust question; without one and without `--trust` the folder is untrusted and a line says so. No key, token or message body is ever written to a log.

### D9. The command
- `mittr serve [--port N] [--trust] [--mode M] [--provider P] [--model NAME] [--no-color]`. It prints the URL once on standard output, a line on standard error saying the server is local only and the token is in the URL, and runs until Ctrl-C or a termination signal. On a stop it closes the listener and the streams, then closes the session (stops the reply, saves the conversation, stops MCP servers) and exits 0 (130 after Ctrl-C, as elsewhere).

### D10. Shutdown and limits
- Node's request and header timeouts stay at their defaults; keep-alive connections are closed on shutdown; the event streams are ended. A termination signal during a reply stops it first.

### D11. Testing
- Unit tests of each check in isolation: the token compare, the lockout, the Host, Origin and fetch-metadata rules, the body and type limits, the static allow-list, and the headers.
- Real HTTP tests against a started server whose controller uses a fake provider: stream a conversation through `/api/events`, approve and reject a request through `/api/message`, Stop, a second client sees the same state, invalid messages, a flood of bad tokens locking out, and requests with forged `Host` and `Origin` headers (made with `node:http`, because `fetch` will not set them).
- End to end: spawn `mittr serve`, read the URL from standard output, drive it with `fetch` and the token, send SIGTERM, and check the exit code and that no server process is left. No browser and no window are needed; the real-provider check goes through the same HTTP calls.

## Risks

- A browser reaching the server from another site or after a DNS rebinding: D3 and D4, tested with forged headers.
- A token leaking through a URL, a log, or a Referer: fragment only, never logged, no-referrer.
- A hostile model or file text reaching the API: the model has no token and no way to make a request; the UI renders text safely (the web UI change); a strict CSP.
- A local process on the same machine that reads the printed URL from the terminal or the process list: the token is not on the command line; it is only on standard output of the process the user started. Another user of the machine cannot connect without it.
- Memory growth from a slow reader: capped queue, dropped stream.
