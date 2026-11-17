## 1. The lister

- [x] 1.1 `FileSystemLister` (in the ports layer, `packages/host/src/file-lister.ts`: it uses only the file system port, so it needs no Node built-ins) over a `FileSystemPort` as designed (breadth first, limits, incomplete flag, skipping a folder it cannot enter, 5-second cache with an injectable clock); tests with the in-memory fake file system: files and nested folders listed with `/` paths, `.gitignore` honored, `node_modules` and `.git` not walked, the file limit, the folder limit and the depth limit each mark incomplete, a folder that throws is skipped, the cache is reused and then expires
- [x] 1.2 Tests against the real Node file system in a temporary folder: a link to a folder outside the workspace is not followed, a link cycle ends, a secret-looking file name is not offered through the ranking
- [x] 1.3 Wire it into `createNodeController` over the same file system the read tools use; a test that a controller built by it answers `mention_search` with real files and that `mention_add` of a result attaches it to the next message

## 2. The terminal

- [x] 2.1 The renderer keeps the latest `mention_results`; `/add` as designed (exact path, one match, several numbered, none, a number with no list, the list cleared on a new list, `/new` and send); tests with the fake controller and a real one: each case, plus that a path with control characters is shown safely (refinement made while applying: with no match, the exact fallback to the host's path handling applies only when the host's list was incomplete; a name the host would refuse is explained with the host's own notice; otherwise "No file matches")
- [x] 2.2 Update the help text and the README line for `/add`; check `mittr --help` still lists it correctly

## 3. The browser

- [x] 3.1 Turn `features.mentions` on in the web host; a test that the web host reports it and that the app shows the picker and chip for it (and still no attach chips)
- [x] 3.2 End to end: spawn `mittr serve` in a temporary folder, send `mention_search` through the HTTP calls and read `mention_results` from the stream (files found, an ignored file absent), then `mention_add` and a message, and check the provider received the file's text as reference material

## 4. Docs and checks

- [x] 4.1 Update `docs/architecture.md`, `docs/phase-5-other-hosts.md` (known limits) and the README; remove "no `@` completion" from the lists of what is not built
- [x] 4.2 Run `pnpm run check-types`, `pnpm run lint` and `pnpm test` from the repo root and verify all pass; `openspec validate add-node-mentions --strict` and `openspec validate --strict --all`; verify the CI run on the pull request is green (CI run 44041732259 green: https://github.com/techflowasia/mittr-coder/actions/runs/44041732259)
- [x] 4.3 Manual check from a terminal with a real `mittr` session in a temporary folder (pty, no window): `/add` with part of a name, several matches, a number, no match, an exact path; and curl against `mittr serve` for a `mention_search`; record what was seen and that the browser picker was not seen in a real browser
