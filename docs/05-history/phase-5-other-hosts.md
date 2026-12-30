# Phase 5: Other hosts

Status: **done and archived**. All five changes are merged and their specs are synced to [`openspec/specs/`](../../openspec/specs/). The source of truth for behavior is those specs; this page is a readable summary of what was built, the safeguards, and the known limits.

Roadmap context: [architecture.md](../03-contributing/architecture.md), Phase 5. Exit criterion: **the same `core` runs outside VS Code.** It now runs in a terminal (`mittr`) and in a browser tab (`mittr serve`), with the editor extension unchanged in behavior.

## 1. The five changes

| # | Change | What it added | Specs |
|---|---|---|---|
| 1 | `extract-host-package` | The editor-free host logic moved from the extension to `packages/host`, layered so everything outside `src/node/` has no Node built-ins and no `vscode` (a test and an ESLint rule keep it so) | none (pure refactor) |
| 2 | `add-cli` | The `mittr` command: an interactive session and one-shot mode (`-p`), user-level config, folder trust, terminal-safe output | `cli-host` |
| 3 | `extract-node-session` | The config, trust and controller builder shared by every Node host (`createNodeController`), moved from the CLI to `packages/host` | none (pure refactor) |
| 4 | `add-server` | `packages/server` (Hono): one session behind a loopback HTTP server with a token, a request gate and an event stream; `mittr serve` starts it | `local-server`, `cli-host` |
| 5 | `add-web-ui` | The same React app in a browser: a web host, connection handling, a theme, a web build that `mittr serve` serves | `web-ui`, `cli-host` |

## 2. How the hosts fit together

```
 apps/extension (VS Code)      packages/cli (mittr)
   panel: webview                panel: terminal renderer     panel: Broadcaster (event stream)
          \                           |                              |
           \                          v                              v
            +------> packages/host: ChatController, modes, checkpoints, history, MCP host
                     src/node/: config, trust, keys from env, createNodeController
                                         |
                                         v
                              packages/core (agent loop, providers, tools)  ->  packages/protocol

 browser tab  <--- GET /api/events (stream)  --- packages/server (Hono, 127.0.0.1 only) <--- mittr serve
              ---> POST /api/message (token)
```

The controller talks to a `PanelPort` and receives the same strictly validated messages from every host. Only the panel and the adapters differ.

## 3. Safeguards, in one place

- CLI: settings come from one read-only user file that must be owned by the user and not writable by others; API keys come only from the environment and are never stored; a folder must be trusted (a first-run question, or `--trust` for one run) before auto-approve, MCP servers or saved history apply; everything printed is stripped of terminal escape sequences, and approvals show unprintable characters as `\uXXXX`; with no terminal, anything that needs approval is rejected.
- Server: it listens on `127.0.0.1` only, with no option for another address; a random token is made at each start and printed once in the URL fragment, then required as a Bearer header (constant-time compare, ten failures in a minute lock the API); `Host`, `Origin` and `Sec-Fetch-Site` are checked on every request (403), there is no CORS and no preflight; messages must be JSON of at most 256 KiB and pass the strict parser; at most five streams, and a slow one is dropped; a fixed static allow-list; security headers and a content security policy on every response; one session per process; no key, token or message body in any log.
- Web page: the token is read from the address and removed at once, kept in memory, never stored; only the unsent draft is kept, in `sessionStorage`; a refused token or a lock is explained and not retried; a message is never queued across a lost connection, so an approval cannot answer a question that no longer exists; the page loads nothing from another origin and has no inline script or style.
- Shutdown: on Ctrl-C, SIGTERM or SIGHUP the listener and streams close, then the reply is stopped, the conversation saved and every MCP server stopped.

## 4. Decisions worth knowing

- **A host package, not a rewrite.** The controller already spoke ports, so the work was moving files with `git mv`, naming the seams, and enforcing the layering with a test and a lint rule.
- **The browser speaks the editor's protocol.** No new message type was added; the web host turns the stream into the same `message` events a webview receives, so the React app is shared. The app asks its host what it supports (`features`) instead of detecting VS Code.
- **A token in the fragment, not a cookie or a query.** A fragment is never sent in a request, log or Referer; a header needs no CSRF defense. The cost is that the address is the secret and must not be shared.
- **Hono with `@hono/node-server`** (the only two new dependencies) rather than hand-written `node:http`, for body limits and header handling; versions were pinned at least two weeks old.
- **No real-browser test.** The page is checked with component tests, a fake stream, the built files and curl; Playwright was left out on purpose.

## 5. What was checked

Unit tests in every package; real HTTP tests of the server with a fake provider (forged `Host` and `Origin` made with `node:http`, a flood of bad tokens, oversized and malformed bodies, approvals, Stop, a second client); end-to-end tests that spawn the built `mittr` (one shot, interactive, `serve`) against a fake OpenAI-compatible server, including SIGTERM with a reply running and an MCP server started; opt-in live tests with both providers (`MITTR_LIVE=1`), for one shot and for an answer streamed through the HTTP calls; and manual curl checks of a running `mittr serve` (refusals, headers, page and files, exit codes). The page is also checked in a real headless Chrome (added after this phase, see `docs/architecture.md`): it loads under the real policy, the token leaves the address, the conversation, approval, picker, refusal and reconnect pages work, only the draft is stored, and the colors follow light and dark. Not seen: other browsers (Firefox, Safari), Ctrl-C typed at a terminal for `serve` (sent as a signal), and the "web page not built" line from a spawned process (a unit test covers it).

## 6. Known limits

- macOS and Linux only. The command refuses to start on native Windows. The supported route is WSL (the Linux build; documented in the README, not run by the project on Windows). What native support would need: the settings folder (`%APPDATA%` instead of `~/.config`) and a permission check that does not rely on Unix mode bits and `uid`, shell commands (cmd or PowerShell semantics and killing the process tree instead of a process group), MCP servers (`npx` is a `.cmd` file that needs a shell on current Node, which conflicts with the no-shell rule), signals (`SIGHUP` and `SIGTERM` do not exist there), line endings in the tests, and a Windows CI job; with no local Windows machine every fix would be checked only by that job.
- `mittr` is not published to a registry. It can be packed into one installable tarball (`pnpm run package:cli`, see the README) that the owner attaches to a release by hand; the package needs Node 22 or newer.
- One session per server process; no accounts, TLS, remote or shared access. The address with its token is a secret for as long as the server runs.
- The terminal has no full-screen UI, no inline `@` completion (`/add` finds a file by part of its name instead), no diagnostics, and no keychain; keys come from the environment.
- The browser page has the `@` picker but no attach-active-file or selection (there is no editor), and the setup notice tells the user what to change in words; it does not change settings.
- The server does not open a browser for you.

## 7. Where the code is

| Area | Where |
|---|---|
| Shared host and Node layer | `packages/host/src/`, `packages/host/src/node/` (`createNodeController`, `config.ts`, `trust.ts`, `env-secrets.ts`) |
| Terminal host | `packages/cli/src/` (`run.ts`, `session.ts`, `repl.ts`, `render.ts`, `sanitize.ts`, `args.ts`) |
| `mittr serve` | `packages/cli/src/serve.ts` |
| Server | `packages/server/src/` (`app.ts`, `token.ts`, `gate.ts`, `headers.ts`, `static.ts`, `broadcast.ts`, `start.ts`) |
| File search for Node hosts | `packages/host/src/file-lister.ts` (`FileSystemLister`, wired in `createNodeController`); terminal `/add` in `packages/cli/src/repl.ts` |
| Web page | `apps/webview-ui/src/web/` (`web-host.ts`, `ConnectionGate.tsx`, `web-theme.css`, `index.html`), `apps/webview-ui/vite.web.config.ts` |
