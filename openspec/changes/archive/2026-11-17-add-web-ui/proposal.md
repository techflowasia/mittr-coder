# Proposal

## Why

Phase 5 of docs/architecture.md (other hosts) ends with a web UI: the same chat app the editor shows, in a browser tab, talking to the local server that `mittr serve` now runs. The server speaks the controller's messages over an event stream and a message call, and it serves static files from a folder, but there is no page for it to serve. The React app already talks to its host only through a small interface and receives messages the way a webview does, so the work is a browser bridge for that interface, a build that produces the page, and the few places where the app assumes an editor.

## What Changes

- A web host for the app: it reads the token from the address fragment and removes it from the address at once, opens the event stream (reconnecting with a short back-off and getting a fresh snapshot each time), and sends the app's messages to the message call with the token. A refused token (401) or a lock (429) is shown as a page of its own with what to do.
- The app learns what its host supports. In the browser there is no editor, so the attach-file and attach-selection controls and the `@` file completion are not shown. The setup banner, whose buttons act in the editor, shows words instead: which key or setting is missing and that it is set where `mittr serve` runs, then restarting it.
- A theme for the browser: the app's colors come from editor variables, so a small stylesheet defines the same variables for light and dark from the browser's own setting, loaded before the app's styles.
- A build for the web: an HTML page and the same bundle with fixed file names, written into the server package; `mittr serve` serves it, and falls back to the built-in page when it is not built. The existing bundle check also runs on the web build.
- The draft text the app keeps is kept for the tab only (session storage), and nothing else is stored in the browser: no token, no key, no conversation.
- Docs: the architecture and README describe how to open the page.

## Capabilities

### New Capabilities
- `web-ui`: what the browser page does: how it gets and protects the token, how it connects and reconnects, what it shows when it cannot, what it hides because there is no editor, and what it stores.

### Modified Capabilities
- `cli-host`: `mittr serve` serves the web page when it has been built.

## Impact

- New: a web entry in `apps/webview-ui` (bridge, page, theme, host features), tests; a web build script.
- Changed: `apps/webview-ui` (the host interface gains the supported features; the banner and composer use them), `packages/cli` (`serve` finds the page), the root build, `.gitignore`.
- No new dependencies. No change to `packages/core`, `packages/protocol`, `packages/host`, `packages/server`'s security rules, or the extension's bundle and behavior (the extension keeps its output folder and `--vscode-*` theme).
- Phase: 5, the last part (`docs/architecture.md`, section 8).

## Out of scope

- A test in a real browser (Playwright or similar): the page is checked with component tests, a fake stream, the built files and curl. Anything that needs a real browser is reported as not verified.
- Remote access, TLS, accounts, more than one session, saved tokens or cookies.
- Opening the browser automatically from `mittr serve`.
- New features for the app (file attachments or `@` completion in the browser, settings screens).
- A new message type or any change to the protocol.
- Publishing the web files as a package.
