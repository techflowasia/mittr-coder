# Proposal

## Why

Attaching a file to a message works in the editor by typing `@` and picking from a list of the workspace's files. The terminal and the browser page run the same controller, which already handles the search, the ranking, the checks and the limits, but the Node host gives it an empty file list, so neither can find a file: the terminal needs the exact path (`/add src/app.ts`) and the browser page hides the picker. The missing piece is one thing, a list of the workspace's files for Node hosts.

## What Changes

- A file lister for Node hosts: it walks the workspace through the same file system the read tools use (so it stays inside the folder, follows real paths, and honors `.gitignore`), with a limit on files, folders, depth and time, a short cache, and an "incomplete" flag when a limit stops it. The shared Node controller builder uses it, so the terminal and the server both get it.
- Browser page: the `@` picker and the mention chips are shown (the app and the controller already speak the messages). Attaching the active file or selection stays hidden, because there is still no editor.
- Terminal: `/add` accepts a part of a name. An exact path is added as before. Otherwise the best matches are listed, numbered, and `/add 2` picks one; a single match is added at once; no match is said so. Nothing else about the terminal changes.

## Capabilities

### New Capabilities
- none

### Modified Capabilities
- `file-mentions`: a host without an editor offers the workspace's files too, with limits.
- `cli-host`: finding a file for `/add` by part of its name.
- `web-ui`: the `@` picker is offered; attaching the active file or selection is not.

## Impact

- New: `packages/host/src/node/` file lister and its tests.
- Changed: `packages/host` (the Node controller builder passes the lister), `packages/cli` (`/add` and the renderer keeping the latest matches), `apps/webview-ui` (the web host turns the mention feature on).
- No change to `packages/core`, `packages/protocol`, `packages/server`, or the extension.
- Phase: not one of the numbered phases of docs/architecture.md; it completes what Phase 5 left out ("not built: `@` completion" in `docs/phase-5-other-hosts.md`).

## Out of scope

- Tab completion or any inline `@` handling in the terminal.
- Attaching the active file or a selection (there is no editor), and watching files for changes.
- Better ranking, fuzzy search, or an index; the existing ranking is used as it is.
- A real-browser test of the picker (the picker and its messages are already tested; the page is checked with the same component tests and curl as before).
- Changing how a mentioned file is read, checked or attached, or the limit of 5 mentions.
