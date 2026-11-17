## 1. The setup

- [x] 1.1 Add `playwright-core` 1.64.1 (exact) as a dev dependency of `packages/cli`, and the helper that finds Chrome, launches it headless with a fresh profile, makes a context per test that blocks and records any request outside the server's address, and collects console errors, page errors and policy violations; tests of the skip rule: no Chrome and no setting fails with the message, `MITTR_SKIP_BROWSER=1` skips with a notice, and the same setting with `CI` set fails (found while applying: playwright's type definitions need DOM types, so the CLI package's `tsconfig` gets `skipLibCheck`, as the server package already has for hono)
- [x] 1.2 The load test: the page opens at the printed address, the app renders (title, composer), no policy violation, no console or page error, no request to another origin, the token is gone from the address and from the history entry's URL, and the conversation area (not the refusal page) is shown

## 2. The behaviors

- [x] 2.1 Conversation: type and send, the reply streams in order; an edit shows its approval card, the file on disk is unchanged until Approve is clicked and changed after; Reject keeps it; Stop ends a running reply
- [x] 2.2 The picker: typing `@` and part of a name lists files (an ignored file and a secret-looking one are not offered), choosing one shows a chip, and the next message carries the file's text to the provider
- [x] 2.3 Refusal and replacement: a wrong token shows the refusal page and makes no further calls; with a good page, stopping the server shows the reconnecting notice, and after a server with a new token starts on the same port the refusal page appears and the page stops retrying
- [x] 2.4 Storage: the typed draft survives a reload and nothing else is stored (`localStorage`, `indexedDB` and cookies are empty, no token or key in `sessionStorage`) (found while applying: a plain reload of the page has no token any more because the address was cleaned, so the page shows the refusal explanation; the draft comes back when the printed address is opened again in the same tab. A test now documents this.)
- [x] 2.5 Theme: with the browser set to dark the page background is dark, with light it is light, and nothing is requested from another origin

## 3. Proof, docs and checks

- [x] 3.1 Mutation checks: break the page three ways locally (drop `script-src 'self'` from the policy, stop removing the fragment, hide the approval card) and verify each makes the named test fail; restore and verify they pass; run the suite 10 times in a row and verify every run passes
- [x] 3.2 Update the README and the docs (`docs/phase-5-other-hosts.md`, `docs/architecture.md`) to say the page is now checked in Chrome and what is not covered (other browsers, visual design); remove "not tested in a real browser" where it appears
- [x] 3.3 Run `pnpm run check-types`, `pnpm run lint` and `pnpm test` from the repo root and verify all pass; `openspec validate add-browser-tests --strict` and `openspec validate --strict --all`
- [x] 3.4 Verify the CI run on the pull request is green with the browser tests running on the Linux runner (and, if Chrome is not on the image, add and record the install step); record the run link and the added time (the first CI run found one flaky selector in the picker test on the Linux runner, fixed by looking inside the mentioned-files group; the second run is green, 3 minutes, the browser tests passed there and Chrome was already on the runner image, so no install step was needed: https://github.com/techflowasia/mittr-coder/actions/runs/44062583009)
