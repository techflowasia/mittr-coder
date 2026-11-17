# Proposal

## Why

The browser page was built and archived with a standing caveat: it has never been seen in a real browser engine. Its checks are component tests in a simulated DOM, a fake stream and curl, so nothing yet proves that the page loads under the real content security policy, that the token really disappears from the address bar, that the picker, the approvals and the reconnect notice work when a browser runs the page, or that dark mode applies. Every pull request since has repeated the caveat. A headless Chrome, driven from a test, closes it.

## What Changes

- A browser test suite that starts `mittr serve` against a fake provider, opens the page in a headless Chrome with a fresh profile, and checks what a person would see and what the browser enforces: the page loads with no policy violations and no request to another origin; the token is gone from the address and the history entry yet the page is connected; a conversation streams, an edit waits for approval and is made when the page's Approve button is clicked, and Stop works; the `@` picker finds files and a chosen file becomes a chip; a wrong token shows the refusal page; a stopped server shows the reconnecting notice and, once a server with a new token is back, the refusal page; the draft survives a reload while local storage and cookies stay empty; the colors follow the browser's light or dark setting.
- The library is `playwright-core` (no dependencies, no browser download) driving the Chrome that is installed. It is pinned to an exact version that is more than two weeks old.
- The suite runs in `pnpm test` and in CI. If no Chrome can be found it fails with a clear message; skipping needs an explicit `MITTR_SKIP_BROWSER=1`, which prints a loud notice and is refused in CI.
- The README and the docs stop saying the page was not seen in a browser, and say what the suite does and does not cover.

## Capabilities

### New Capabilities
- none

### Modified Capabilities
- `continuous-integration`: the checks include the web page in a real browser, and a missing browser is never skipped silently.

## Impact

- New: `packages/cli/src/test/browser.e2e.test.ts` and its helper, `playwright-core` as a dev dependency of `packages/cli`.
- Changed: README and docs (the "not tested in a real browser" limits), the CI run gains about half a minute.
- No change to the page, the server, the command, or the extension.
- Phase: not one of the numbered phases of docs/architecture.md; it closes the main "not verified" item left by Phase 5.

## Out of scope

- Browsers other than Chrome (Firefox, Safari), phones, and visual design judgements or screenshot comparison.
- Running the live provider tests in a browser.
- Browser tests for the editor's webview (it runs inside VS Code and has its own tests).
- Any change to the page or the server to make them easier to test.
