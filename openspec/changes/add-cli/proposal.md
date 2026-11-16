# Proposal

## Why

Phase 5 of docs/architecture.md runs the same assistant outside VS Code. The previous change moved the host logic (the chat controller, modes, checkpoints, history, mentions, MCP host and the Node adapters) into `packages/host`, so a new host now needs only adapters and a way to show and ask. A command-line host is the smallest such host: no editor and no network surface, so it proves the editor-free path before the local server and web UI are built. It also serves people who work in a terminal, over ssh, or in scripts.

## What Changes

- A new private package `@mittr/cli` (`packages/cli`) with a `mittr` binary for macOS and Linux:
  - an interactive session (a line prompt with slash commands) and a one-shot mode (`mittr -p "prompt"`);
  - it drives the same `ChatController` as the extension: the terminal sends the same messages the webview sends and renders what comes back (streamed text, tool cards, notices, approval requests, questions, the Undo offer).
- Configuration comes from one user-level file, `~/.config/mittr/config.json`, that the CLI only reads: provider, model, base URLs, limits, auto-approve, and MCP servers, checked by the same readers the extension uses. A file that other users can write is refused.
- API keys come from environment variables only (`ANTHROPIC_API_KEY`; for an OpenAI-compatible server the variable named in the config, `OPENAI_API_KEY` by default). The CLI never stores or prints a key.
- A folder must be trusted before auto-approve, MCP servers, or saved history apply, as in the extension: a list of trusted folders in the config directory, a first-run question, and `--trust` for one run only.
- Everything printed is made safe for a terminal: escape sequences and control characters from the model, files, tool results and servers are removed, and the approval prompt shows anything unprintable as a visible escape.
- Approvals and questions are asked in the terminal with the same details as the cards; the default is to reject. In one-shot mode with no terminal, anything that needs approval is rejected unless the user's own auto-approve settings cover it.
- A small host change: the system prompt names `get_diagnostics` only when that tool is offered, because a CLI has no editor to report problems.

## Capabilities

### New Capabilities
- `cli-host`: how the command-line host is configured, trusted, run, rendered, and stopped, and what it asks the user.

### Modified Capabilities
- `agent-modes`: the prompt names only tools that are offered, including when the host has no diagnostics.

## Impact

- New: `packages/cli` (sources, tests, `bin`), a workspace entry, lock file.
- Changed: `packages/host/src/modes.ts` and the controller (a `diagnostics` prompt option, passed by the controller from the registry); the extension is unaffected because it offers diagnostics.
- Docs: `docs/architecture.md` (the CLI host, Phase 5 status), README (using the CLI), the layering note.
- No change to `packages/core`, `packages/protocol`, `apps/webview-ui`, or the extension's behavior.

## Out of scope

- Windows, a full-screen terminal UI, Tab completion of `@` paths, diagnostics (no language server), and publishing the package or a global install.
- Writing the config file or storing keys; a keychain integration.
- The server and the web UI (later Phase 5 changes) and any change to the protocol.
- Running several sessions at once, or attaching to a running session.
