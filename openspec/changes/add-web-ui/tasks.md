## 1. The app learns what its host supports

- [ ] 1.1 Add `features` to `HostApi`; the VS Code host sets them all true; the composer hides the attach chips and the `@` completion and the setup banner shows words (no buttons) when the flags say so; component tests for both settings, and the existing app tests still pass unchanged

## 2. The web host

- [ ] 2.1 The token: read from the fragment, fragment removed at once, kept in memory; tests with a fake location and history (fragment gone, token not in storage)
- [ ] 2.2 The stream: fetch with the header, parse `data:` lines (split across chunks, a bad line dropped), dispatch as window messages; send messages with the header; tests with a fake fetch that streams in pieces
- [ ] 2.3 Reconnecting and refusals: back-off 1, 2, 4, 8 then 10 seconds, reset on success, 401 and 429 stop and report; a post while not connected fails and keeps the draft; tests with fake timers
- [ ] 2.4 The connection wrapper: a notice while reconnecting, and a page for refused and locked that says what to do and makes no further calls; component tests
- [ ] 2.5 Session storage for the draft only, with a fallback when storage throws; a test that no token, key or conversation text is written anywhere

## 3. The page and its build

- [ ] 3.1 The web theme for light and dark, and a test that every `--vscode-*` variable the app's stylesheet uses is defined in it
- [ ] 3.2 The HTML page, the web entry, `vite.web.config.ts` and a `build:web` script writing `index.html`, `index.js`, `index.css` to `packages/server/web/` (ignored by git); the root build runs it; the bundle check runs on it too; check the output exists, loads nothing remote and has no inline script
- [ ] 3.3 `mittr serve` serves the folder when it exists and says on standard error when it does not; an end-to-end test against the built command (page served with the policy, `/index.js` served, and the not-built line when the folder is absent)

## 4. Docs and checks

- [ ] 4.1 Update `docs/architecture.md` (the web UI, the bridge, the theme, the build, what is hidden) and the README (open the printed address in a browser; the security notes remain)
- [ ] 4.2 Run `pnpm run check-types`, `pnpm run lint`, `pnpm test` from the repo root and verify all pass; confirm the extension's bundle and its 39 host tests are unchanged; `openspec validate add-web-ui --strict` and `openspec validate --strict --all`
- [ ] 4.3 Manual check with curl, no browser and no window: the page and files served from a running `mittr serve` with the right headers, the stream and a message through the same calls the page uses; record what was seen and that a real browser was not used
