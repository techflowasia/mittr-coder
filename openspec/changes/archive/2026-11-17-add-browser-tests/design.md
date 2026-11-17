## Context

See proposal.md - Why. Facts checked when this was written: Google Chrome is installed on the developer's machine and the GitHub-hosted Linux runner image includes Chrome; `playwright-core` is about 14 MB unpacked, has no dependencies, needs Node 20 or newer, and its 1.64.1 release is 34 days old (1.65.1 is 4 days old); the end-to-end rig in `packages/cli/src/test` already starts `mittr serve` against a fake OpenAI-compatible server in a temporary folder and exposes the address; the page is served under `default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:`; the page's states and texts are in `apps/webview-ui/src/web`. Headless Chrome opens no window and a Playwright screenshot is of the page only, so the earlier decision not to capture other windows is respected.

## Goals / Non-Goals

**Goals**
- The page is exercised by a real engine, as a person's first minute with it would be.
- Tests that wait for conditions, never for time, and that do not depend on the developer's own Chrome profile.

**Non-Goals**
- Anything in the proposal's out-of-scope list.

## Decisions

### D1. `playwright-core` with the installed Chrome
`playwright-core@1.64.1`, exact, as a dev dependency of the CLI package; it launches the installed Chrome (`channel: 'chrome'`) headless with a fresh temporary profile, so nothing is downloaded and nothing of the developer's browser state is used. Alternatives: the full `@playwright/test` with its own downloaded browsers (about 150 MB a run in CI and a second test runner next to mocha); driving Chrome with a bare flag (`--dump-dom`: cannot type, click, or read the address). Chosen: the core library with the installed Chrome. The version is the newest that is more than two weeks old when this was written, matching the rule used for other dependencies.

### D2. Where the tests live
`packages/cli/src/test/browser.e2e.test.ts`, mocha like the other end-to-end tests, reusing the rig (the fake provider, the temporary workspace, starting `mittr serve` and reading its address). One browser launch for the suite and a new browser context per test, so no test sees another's storage. Alternative: a new package for browser tests (a second place that needs the rig and the build order). Chosen: next to the other tests of the command.

### D3. No sleeps, and a closed world
Every wait is for a condition on the page (a locator, a text, the address, a request count) with a timeout of 15 seconds; a failing wait names what it was waiting for. The context blocks every request that is not to the server's own `127.0.0.1` address and records it, and a test asserts the record is empty. Console errors, page errors and `securitypolicyviolation` events are collected and asserted empty in the load test and in every other test's teardown.

### D4. What is asserted (and in what form)
Load and policy; token removal (`location.hash` empty, the history entry's URL has no fragment, and the page is connected: the conversation area is shown, not the refusal); a streamed reply and a clickable Approve (the file on disk changes only after the click) and Stop; the picker and chip; refusal for a wrong token; reconnect and replacement (stop the server, the notice appears; start a new server on the same port with a new token, the refusal page appears and the page stops retrying); draft persistence across a reload with `localStorage`, `indexedDB` and cookies empty (the draft is in `sessionStorage`); light and dark by color-scheme emulation, read from the computed background color. A screenshot is taken only when a test fails, written under the temporary folder and its path printed; none is committed or uploaded.

### D5. When no Chrome is found
The suite fails in its first hook with the message "Chrome was not found. Install Google Chrome, or set MITTR_SKIP_BROWSER=1 to skip these tests." With `MITTR_SKIP_BROWSER=1` the suite is skipped and a loud notice is printed; if `CI` is also set the hook fails instead. Alternatives: skip automatically (a silent hole in the checks, the exact thing this change is meant to remove). Chosen: fail unless skipping is asked for, never in CI. Whether the runner really has Chrome is verified by the pull request's own run; if it does not, an install step is added to the workflow and the task says so.

### D6. Time
Starting a Chrome and a server per test is the cost; contexts are cheap and the server is started per test only where the test needs its own (token, restart); expected added time is about 25 seconds in CI.

## Risks / Trade-offs

- [Chrome updates change behavior under a test] -> assertions are on stable page behavior (texts, the address, requests, colors), not on pixels or Chrome internals; CI uses whatever the runner image has, and a failure names the behavior.
- [Flaky timing in the reconnect test] -> it waits for the notice and then for the refusal, never for a delay, and the retry delays are a few seconds; the test allows up to 25 seconds for that one.
- [A developer without Chrome is blocked] -> a clear message and an explicit, loud skip.
- [The suite passes against a page that is silently broken in another way] -> a mutation check at apply time breaks the page in three ways (the policy, the token removal, the approval) and verifies each makes a named test fail.

## Open Questions

- None that change the specs or the tasks.
