# Proposal

## Why

Phase 5 of docs/architecture.md runs the same assistant outside VS Code: first a CLI, then a local server with a web UI. Everything those hosts need already exists, but it lives in `apps/extension`: the chat controller, modes, checkpoints, history, mentions, the MCP host, auto-approve, and the Node adapters for files, commands and MCP. Only three extension files import `vscode` (`extension.ts`, `chat-panel.ts`, `vscode-adapters.ts`); the other 23 source files, about 3,700 lines, talk to the editor only through ports. A new host cannot reuse code that is packaged inside the extension, so the code has to move to a package both can depend on before any new host is written. This is the first change of Phase 5 and it adds no behavior.

## What Changes

- A new workspace package `@mittr/host` (`packages/host`, private) holds the host logic that does not need an editor:
  - the ports-based layer: the controller, ports, modes, checkpoints, history store, mentions, auto-approve, pending requests, context building, provider factory, key store, MCP host and MCP settings reader, the overlay file system, and the agent configuration helpers;
  - a `node` layer for what needs Node: the disk file system, the command runner, the history files, the MCP stdio transport, and the workspace tool set.
- The files move with `git mv` so history follows them. Their code is not edited, with two small seams made so the ports-based layer has no Node import: the environment allow-list functions move to a plain file, and the MCP host takes its transport factory from the caller instead of importing the stdio transport.
- `apps/extension` keeps only what is VS Code specific: activation, the webview panel and its HTML, the tab alert, and the VS Code adapters. It depends on `@mittr/host` and wires the adapters in.
- The tests that do not need VS Code move to the host package and run with plain mocha, so they no longer start an editor. Tests that need VS Code stay. Two mixed test files are split.
- A layering check keeps the rule true: nothing in `@mittr/host` imports `vscode`, and nothing outside its `node` folder imports a Node built-in.
- **No behavior changes.** The built extension behaves as before.

## Capabilities

### New Capabilities
None. This is a refactor; it declares `skip_specs` and changes no requirement.

### Modified Capabilities
None.

## Impact

- New: `packages/host` (package.json, tsconfig, tests, public index and a `testing` entry for the fakes the extension's own tests still use).
- Changed: `apps/extension` imports from `@mittr/host`; its tests shrink to the VS Code specific ones; `chat-panel.ts` passes the MCP stdio transport factory.
- Changed: the root `eslint.config.mjs` (a layering rule), `docs/architecture.md` (layout, dependency direction, host section), `README.md` (development), and the constraint list in `openspec/config.yaml` (the new package must not import `vscode`).
- No change to `packages/core`, `packages/protocol`, `apps/webview-ui`, settings, messages, or what users see.

## Out of scope

- Any new host (CLI, server, web UI) and any new feature.
- Renaming `ChatController`, `PanelPort`, `WebviewToHost` and the other names that say "panel" or "webview"; that is a later change.
- Moving `webview-html.ts` and `attention.ts` (both are about the VS Code tab) and `vscode-adapters.ts`.
- Publishing the package; it stays private.
- Splitting the host package further, and changing the build tool.
