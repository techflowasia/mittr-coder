## Context

See proposal.md - Why. Facts checked when this was written: the controller handles `mention_search` (it asks a `FileListPort`, ranks with `rankPaths`, and posts `mention_results`), `mention_add` (checks the path and caps at 5) and `mention_remove`; `createNodeController` passes a lister that returns an empty list; the editor's lister uses a scan limit of 2,000 files and a 5-second cache; the Node `FileSystemPort.list(dir)` resolves real paths inside the root, honors `.gitignore` files, and reports a folder it may not enter as an error; the web host's `features.mentions` is false and the app already shows the picker and chips when it is true; the terminal's `/add` sends `mention_add` with the exact text typed, and its renderer ignores `mention_results`.

## Goals / Non-Goals

**Goals**
- One lister for every Node host, with the same boundary and ignore rules as the read tools.
- A terminal way to find a file that reuses the controller's search instead of a second one.

**Non-Goals**
- Anything in the proposal's out-of-scope list.

## Decisions

### D1. Walk through the file system port
The lister takes a `FileSystemPort` and walks it breadth first from the root, using `list(dir)`. It inherits the root boundary, real-path checks and ignore files for free, and has no Node built-ins of its own, so it can live in the shared layer and be tested with the in-memory fake file system. Alternative: `fs.readdir` directly (a second implementation of the boundary and ignore rules, which is exactly what the port exists to avoid). It does not walk `node_modules` or `.git` (they are never offered anyway).

### D2. Limits
At most 2,000 files (the editor's limit), 2,000 folders, depth 12, and about 2 seconds of walking; hitting any of them stops the walk and marks the list incomplete. A folder that cannot be entered (outside the root through a link, no permission) is skipped, not fatal. Depth and folder counts also end a link cycle. The result is cached for 5 seconds (the editor's value) so typing does not walk the tree on every keystroke; a time source can be injected for tests. Alternative: no cap on time (a huge network folder would stall the picker).

### D3. Where it is wired
`createNodeController` builds the lister over the same file system it gives the read tools and passes it as the mentions' file list. The terminal and the server then both have it with no further wiring. The lister's output is only paths; reading, checking and attaching a chosen file is unchanged.

### D4. The terminal's `/add`
The REPL decides by asking the controller, not by a search of its own: `/add TEXT` sends `mention_search` and reads the answer the renderer kept from `mention_results`. An exact match of TEXT to a returned path is added through `mention_add`; one match is added; several are printed, numbered and sanitized; none is said so. The numbers refer to the latest printed list, which is cleared when another list is printed, on `/new`, and when the message is sent. A bare number is a choice only while such a list exists; otherwise it is a name. Alternatives: tab completion (touches the terminal's input handling, the riskiest part for escape sequences, and was not chosen); a new message type (the existing ones suffice). With no match: if the host's list was incomplete (a very large folder), the text is still sent to `mention_add` as a path, as before, so `/add src/app.ts` keeps working there; otherwise a name the host would refuse (a secret file, a binary) is explained with the host's own notice, and any other text gets "No file matches" with nothing attached (sending an unknown path to the host would attach a file that does not exist).

### D5. The browser
Only the web host's `features.mentions` changes to true. The app, the controller and the server already carry the messages (`mention_search`, `mention_results`, `mention_add`, `mention_remove` are in the protocol and pass the strict parser). `attachments` stays false.

## Risks / Trade-offs

- [A huge repository gives an incomplete list] -> the limits, the incomplete flag, and the exact-path fallback in the terminal.
- [A slow disk stalls the first search] -> the time limit and the cache.
- [Paths shown in the terminal could hold control characters] -> every path is passed through the terminal's `visible` and `stripControl` helpers, with a test.
- [The picker is not tested in a real browser] -> the picker's component tests exist; an end-to-end test sends `mention_search` through the server's HTTP calls and checks the answer; the PR says the page was not seen in a browser.

## Open Questions

- None that change the specs or the tasks.
