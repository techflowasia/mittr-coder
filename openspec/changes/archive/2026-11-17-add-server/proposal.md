# Proposal

## Why

Phase 5 of docs/architecture.md runs the same assistant outside VS Code. The terminal host exists; the web UI needs a way for a browser to talk to the same controller. A local server is that way: it carries the messages the controller already speaks (`WebviewToHost` in, `HostToWebview` out) over HTTP, on the user's own machine. It is also the first part of the project that a web page can reach, and the assistant behind it can edit files and run commands once the user approves, so the security design is the main work: who may call it, from which origin, with what token, and what a stray website or a hostile model can and cannot do. The shared controller builder (the previous change) makes the rest small.

## What Changes

- A new private package `@mittr/server` (`packages/server`) with a function that starts a local HTTP server around one controller, built with Hono and `@hono/node-server`. The routes are `GET /` (a small page, or the web UI files when a folder of them is given), `GET /api/events` (a stream of the controller's messages), and `POST /api/message` (a message from the UI).
- The server binds to `127.0.0.1` only; there is no option to bind elsewhere. A random token is made at each start and printed once, as `http://127.0.0.1:PORT/#token=...` (a URL fragment is never sent to a server or put in a log or a Referer header). Every `/api` call must carry it in an `Authorization: Bearer` header; the token is compared in constant time; repeated failures lock the API for a minute.
- Defenses against other websites and rebinding: only a `Host` of `127.0.0.1:PORT` or `localhost:PORT` is served; an `Origin` that is not the server's own, and any `Sec-Fetch-Site: cross-site`, are refused; there are no CORS headers and no preflight is answered; there are no cookies.
- A message is accepted only if the existing strict parser accepts it, as JSON, at most 256 KiB; it is handed to the controller and the call returns at once. Responses carry no-store, no-sniff, no-referrer and frame-denial headers; pages carry a strict content security policy.
- `mittr serve` (in the existing command) starts it: the same configuration file, environment keys, trusted-folders decision, and shared controller as the terminal host, one session per process. It prints the URL once and stops cleanly on Ctrl-C or a termination signal (stops the reply, saves the conversation, stops MCP servers, closes the streams).
- The web UI itself, TLS, remote access, accounts, and several sessions are not part of this change.

## Capabilities

### New Capabilities
- `local-server`: who can reach the server and how, what the endpoints accept and return, the headers, one session, and how it ends.

### Modified Capabilities
- `cli-host`: the `mittr serve` command.

## Impact

- New: `packages/server` (sources, tests), two dependencies (`hono`, `@hono/node-server`), a workspace entry, lock file.
- Changed: `packages/cli` (the `serve` subcommand and its arguments, a dependency on `@mittr/server`).
- Docs: `docs/architecture.md` (the server section replaces the sketch), README (using the server, with the security notes).
- No change to `packages/core`, `packages/protocol`, `packages/host`, `apps/extension`, `apps/webview-ui`.

## Out of scope

- The web UI (the next change): its bridge, build, and the browser-side token handling.
- TLS, binding to other addresses, remote or shared access, accounts, saved tokens, and more than one session per process.
- Any new message type or change to what the controller sends.
- Windows.
