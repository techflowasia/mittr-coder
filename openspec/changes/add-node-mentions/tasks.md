## 1. The lister

- [ ] 1.1 `NodeFileLister` over a `FileSystemPort` as designed (breadth first, limits, incomplete flag, skipping a folder it cannot enter, 5-second cache with an injectable clock); tests with the in-memory fake file system: files and nested folders listed with `/` paths, `.gitignore` honored, `node_modules` and `.git` not walked, the file limit, the folder limit and the depth limit each mark incomplete, a folder that throws is skipped, the cache is reused and then expires
- [ ] 1.2 Tests against the real Node file system in a temporary folder: a link to a folder outside the workspace is not followed, a link cycle ends, a secret-looking file name is not offered through the ranking
- [ ] 1.3 Wire it into `createNodeController` over the same file system the read tools use; a test that a controller built by it answers `mention_search` with real files and that `mention_add` of a result attaches it to the next message

## 2. The terminal

- [ ] 2.1 The renderer keeps the latest `mention_results`; `/add` as designed (exact path, one match, several numbered, none, a number with no list, the list cleared on a new list, `/new` and send); tests with the fake controller and a real one: each case, plus that a path with control characters is shown safely
- [ ] 2.2 Update the help text and the README line for `/add`; check `mittr --help` still lists it correctly

## 3. The browser

- [ ] 3.1 Turn `features.mentions` on in the web host; a test that the web host reports it and that the app shows the picker and chip for it (and still no attach chips)
- [ ] 3.2 End to end: spawn `mittr serve` in a temporary folder, send `mention_search` through the HTTP calls and read `mention_results` from the stream (files found, an ignored file absent), then `mention_add` and a message, and check the provider received the file's text as reference material

## 4. Docs and checks

- [ ] 4.1 Update `docs/architecture.md`, `docs/phase-5-other-hosts.md` (known limits) and the README; remove "no `@` completion" from the lists of what is not built
- [ ] 4.2 Run `pnpm run check-types`, `pnpm run lint` and `pnpm test` from the repo root and verify all pass; `openspec validate add-node-mentions --strict` and `openspec validate --strict --all`; verify the CI run on the pull request is green
- [ ] 4.3 Manual check from a terminal with a real `mittr` session in a temporary folder (pty, no window): `/add` with part of a name, several matches, a number, no match, an exact path; and curl against `mittr serve` for a `mention_search`; record what was seen and that the browser picker was not seen in a real browser
