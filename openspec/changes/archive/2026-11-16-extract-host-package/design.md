# Design

## Context

Measured on the current tree: `apps/extension/src` has 26 source files; three import `vscode`. The controller, its helpers, and the Node adapters import only `@mittr/core`, `@mittr/protocol`, each other, and (for the adapters) Node built-ins. The extension's tests run inside a real VS Code through `@vscode/test-cli`, which is slow and unnecessary for logic that has no editor. `packages/core` and `packages/protocol` are built with `tsc` to `dist`, consumed through workspace dependencies, and bundled into the extension by esbuild.

## Decisions

### D1. One package, two layers
- Options: one flat package; two packages (ports-based and Node); one package with a `node` folder.
- Chosen: one package `@mittr/host` with `src/` (no Node built-ins, no `vscode`) and `src/node/` (Node allowed). A second package adds build and versioning cost for no gain while there are only two consumers soon. The folder boundary is enforced (D6).

### D2. What moves and what stays
- Moves to `src/` (ports-based): `agent-config`, `auto-approve`, `checkpoints`, `condense-notice`, `context`, `controller`, `history-store`, `keys`, `mcp-config`, `mcp-host`, `mentions`, `modes`, `overlay-fs`, `pending`, `ports`, `provider-factory`, and a new `environment` file (D4).
- Moves to `src/node/`: `node-fs`, `node-history-files`, `node-mcp-transport`, `node-terminal`, `workspace-tools`.
- Stays in `apps/extension/src`: `extension`, `chat-panel`, `vscode-adapters` (import `vscode`), `attention` and `webview-html` (about the VS Code tab and its CSP, not the host logic).
- Tests move with their code, except the ones that need VS Code.

### D3. Moves keep history and code
- `git mv`, then only import paths are edited. A reviewer can read the diff as renames (`git diff -M`). The two seams in D4 and D5 are the only edits to moved code, and each is covered by existing tests that move with it.

### D4. Environment functions leave the Node files
- `commandEnvironment` (the allow-list for commands) lives in `node-terminal.ts` and `serverEnvironment` (it plus named variables) in `node-mcp-transport.ts`. Both are plain functions over an environment object. They move to `src/environment.ts` so the MCP host, which uses `serverEnvironment`, has no Node import. The Node files import them back. Names and behavior are unchanged.

### D5. The MCP host gets its transport from the caller
- `McpHost` imports `StdioMcpTransport` as its default transport. The default moves out: `makeTransport` becomes required, and `chat-panel.ts` passes `(server, cwd, env) => new StdioMcpTransport(...)`. Every test already passes its own factory. A future host passes the same.

### D6. The layering is checked, twice
- A unit test reads every file under `packages/host/src` and fails if one imports `vscode`, or imports a Node built-in (`fs`, `path`, `child_process`, `os`, `string_decoder`, anything starting `node:`) outside `src/node/`. An ESLint `no-restricted-imports` rule says the same in the editor. The package also does not depend on `@types/vscode`, so a `vscode` import would not compile either.

### D7. Tests run with plain mocha in the host package
- The moved tests use mocha's TDD interface already (`suite` and `test`). The host package runs them with `mocha --ui tdd` over the compiled files, with no VS Code. Two files mix both kinds and are split: `agent-config.test.ts` (the settings-reading and prompt tests move; the manifest and `settingsAdapter` tests stay) and `overlay-fs.test.ts` (the overlay tests move; the `EditorBuffers` tests stay as `editor-buffers.test.ts`).
- Nothing may be lost: the list of test titles before the move is compared with the union of the host and extension titles after it. The live tests move with the controller and are run from the host package.

### D8. What the package exports
- `src/index.ts` exports what the extension and the next hosts need: the controller and its deps, the ports, the key store, the checkpoint store, the MCP host and settings reader, the node adapters, the modes and prompt helpers. A `./testing` entry exports the fakes (`FakePanel`, `FakeSecrets`, `FakeSettings`, `MemoryFiles`, `MemoryWorkspace` and the others) because tests in the extension and in later hosts need them.

### D9. Names stay
- `ChatController`, `PanelPort`, `PanelState` and the webview message names keep their names even though they are not specific to a webview any more. Renaming touches the protocol and the UI and is worth its own change.

### D10. The extension is still one bundle
- esbuild bundles `@mittr/host` from its compiled output as it does `@mittr/core`. The `.vsix` contents and size stay about the same.

## Risks

- A missed Node import in the ports-based layer: caught by the layering test and the type check.
- Lost tests: caught by the title comparison.
- The extension bundle breaking in a way unit tests do not show: covered by building the `.vsix`, running the live tests from the new location, and a manual check in the Extension Development Host (a message, a tool approval, an undo).
- Import cycles after the move: the move does not add edges; a cycle would fail the build.
- Review size: the diff is large but almost all renames; the real edits are listed in D3.
