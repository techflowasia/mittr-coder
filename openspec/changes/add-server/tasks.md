## 1. The package

- [x] 1.1 Create `packages/server` (private `@mittr/server`; dependencies `@mittr/host`, `@mittr/protocol`, `hono`, `@hono/node-server` pinned to versions at least two weeks old; mocha like the other packages; scripts for build, check-types, lint, test) and install

## 2. The checks, one by one

- [x] 2.1 The token: creation, the fragment URL, the constant-time compare, and the failure counter with the one-minute lock; unit tests (wrong length, wrong content, the right token while locked, the lock ending, the counter not growing without bound)
- [x] 2.2 The request gate: the Host, Origin and Sec-Fetch-Site rules, 403 with a fixed body, and the 405 for OPTIONS; unit tests with a table of allowed and refused values (including `null`, other ports, other names, mixed case, a trailing dot)
- [x] 2.3 The response headers and the content security policy, and the static allow-list (only the three files, no path built from the request); unit tests including traversal attempts and encoded paths

## 3. The routes

- [x] 3.1 The broadcaster panel: keeps the newest state, sends every message to each stream, caps the queue per stream and drops a slow one, at most 5 streams
- [x] 3.2 `GET /api/events` (snapshot on connect, comments every 15 seconds, ends with the client) and `POST /api/message` (content type, size, JSON, strict parser, 202, errors logged without the body); `GET /` and the static files
- [x] 3.3 `startServer`: build the app, listen on 127.0.0.1 only, return the URL, the port and a `close` that ends the streams and the listener
- [x] 3.4 Real HTTP tests with a controller that uses a fake provider: a streamed conversation in order, an approval and a rejection through the API, Stop, a second client, invalid and oversized bodies, wrong content type, a flood of bad tokens, forged Host and Origin headers (made with `node:http`), no key or token in any message, headers on every response

## 4. The command

- [x] 4.1 Argument parsing for `serve` (`--port`, the shared options, an unknown option or a bad port is a usage error with exit code 2, no option for another address); tests
- [x] 4.2 `mittr serve`: the shared configuration, keys and trust decision, the controller from `createNodeController` with the broadcaster, print the URL once, signals (Ctrl-C and termination stop the listener and the streams and close the session), exit codes; tests
- [x] 4.3 End to end: spawn `mittr serve`, read the URL, drive it with `fetch` and the token (send a message, read the stream, approve an edit), SIGTERM with a reply running and an MCP server started, and check the exit code, the saved conversation and that no server process is left

## 5. Docs and checks

- [x] 5.1 Update `docs/architecture.md` (the server section: what it is now, the security model, one session) and the README (using the server, with the security notes: loopback only, the token in the URL fragment, do not share the URL)
- [x] 5.2 Run `pnpm run check-types`, `pnpm run lint`, `pnpm test` from the repo root and verify all pass; `openspec validate add-server --strict` and `openspec validate --strict --all`
- [x] 5.3 Live check for both providers through the HTTP calls (a real answer streamed on `/api/events`), using the repository's `.env` in a subshell
- [x] 5.4 Manual check from a terminal with curl (no browser, no window): the URL and token, a message and the stream, the same calls without the token, with a wrong Host, with a foreign Origin, with `Sec-Fetch-Site: cross-site`, an oversized body, an OPTIONS request, a path outside the list, and Ctrl-C; record what was seen and what was not in the PR description
