## Context

See proposal.md - Why. Facts checked when this was written: the app (`apps/webview-ui`) talks to its host through `HostApi` (`post`, `getState`, `setState`) and gets messages through `window` `message` events; it posts `ready` on start. Its CSS uses 43 `--vscode-*` variables, and the bundle check requires them. The server already serves `/`, `/index.js`, `/index.css` from a `staticDir` under a CSP of `default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:`, and sends a snapshot when a stream connects. The terminal host's setup text names a variable; the UI has only the provider.

## Goals / Non-Goals

**Goals**
- The same app code in both hosts; differences are supplied by the host, not branched on `window` globals.
- A page that works under the existing CSP without changing the server's security rules.

**Non-Goals**
- Anything in the proposal's out-of-scope list.

## Decisions

### D1. The host says what it supports
`HostApi` gains `features: { attachments: boolean; mentions: boolean; editorSetup: boolean }`. The VS Code host sets all true; the web host sets all false. The composer hides the attach chips and the `@` completion, and the banner shows words instead of buttons, from these flags. Alternative: test for `acquireVsCodeApi` in components (hidden coupling, hard to test). Chosen: the flags.

### D2. The setup words need no protocol change
The banner text for the web names the provider (`An API key for anthropic is missing. Set it in the environment where mittr serve runs, then restart it.`), and for a model or base URL names the setting and says it is in the user's config file. The exact variable is in the server's terminal (the existing line). Alternative: add the variable name to `SetupIssue` (a protocol change touching three hosts, for text that is already printed in the terminal). Chosen: words only.

### D3. The token and the connection
The web host takes the token from `location.hash`, calls `history.replaceState` to drop the fragment before anything else runs, and keeps the token in a closure. It sends `Authorization: Bearer` on every call. The stream uses `fetch` and reads the body (`EventSource` cannot set headers); lines starting `data: ` are parsed as JSON and dispatched as a `MessageEvent` on `window`, so the app code is unchanged. A parse failure drops that line only. Alternative: token in a query string (it would reach logs and history) or a cookie (needs CSRF defenses). Chosen: the header.

### D4. Reconnecting
When the stream ends or fails, the host reports `reconnecting` and retries after 1, 2, 4, 8 seconds, then every 10 seconds. A 401 or 429 on connect stops retrying and reports `refused` (401) or `locked` (429). A successful connect resets the delay and reports `connected`. The snapshot the server sends on connect replaces the app's state, so nothing is merged. `post` while not connected fails visibly (the composer's message is kept in the draft) instead of queueing: a queued approval could answer a question that no longer exists. Alternative: queue and replay (unsafe for approvals).

### D5. Connection state shown by a thin wrapper
The web entry renders the app inside a small component that shows a banner while reconnecting and the refusal page for `refused` and `locked`; the app itself does not know about connections. Alternative: put connection state into the reducer (mixes transport into the shared app).

### D6. Theme
`web-theme.css` defines the `--vscode-*` variables the app uses on `:root` for light, and for dark under `prefers-color-scheme: dark`, and sets `color-scheme`. It is a separate file loaded before the app's stylesheet in the web build only. A test reads the app's stylesheet and fails if a variable it uses is not defined in the web theme. Alternative: rewrite the app's CSS onto its own variables (a large change in a shared file for no gain).

### D7. Build and where the page lives
A second Vite config (`vite.web.config.ts`) with the HTML entry `web/index.html` and the web entry, writing `index.html`, `index.js`, `index.css` with fixed names into `packages/server/web/` (ignored by git). `pnpm run build` builds the web page after the editor bundle. `mittr serve` looks for `web/index.html` next to the server package and passes the folder as `staticDir`; if it is missing it says so on standard error and the built-in page is served. The bundle check is parameterized by folder and by whether `--vscode-` variables are required (the web theme defines them, so it still is). Alternative: build into the CLI package (the server owns static serving, so it owns the files).

### D8. Storage
`getState`/`setState` use `sessionStorage` (wrapped in try/catch, memory fallback), keyed for the draft only. No `localStorage`, no cookies.

## Risks / Trade-offs

- [The browser behavior is not tested in a real browser] -> component and unit tests with fakes, the built files checked, a curl check of the served page, and the PR says what was not seen.
- [`crossorigin` attribute or absolute paths in the built HTML could break under the CSP] -> the build output is checked by a test that parses it and a curl check of the loaded files; the page's script and style are same-origin files.
- [A reconnect after a long outage shows a long conversation snapshot] -> the same snapshot the editor gets on open.
- [Hiding controls leaves the composer shorter] -> accepted; no new features here.

## Open Questions

- None that change the specs or the tasks: opening the browser automatically from `mittr serve` is deferred by choice (out of scope).
