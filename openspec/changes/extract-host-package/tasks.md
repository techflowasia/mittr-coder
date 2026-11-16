## 1. Record the starting point

- [ ] 1.1 Save the list of test titles and the pass counts of every package (protocol, core, webview, extension) from a full run before anything moves, to compare with at the end

## 2. The package

- [ ] 2.1 Create `packages/host` (package.json as a private `@mittr/host` with dependencies on `@mittr/core` and `@mittr/protocol`, mocha and its types as dev dependencies, scripts for build, check-types, lint and test; tsconfig like core's; the `.` and `./testing` exports) and install
- [ ] 2.2 Add the layering rule to the root `eslint.config.mjs` and the layering test (nothing imports `vscode`; no Node built-in outside `src/node`), and see the test fail on a deliberate bad import before removing it

## 3. Move the code

- [ ] 3.1 `git mv` the ports-based files listed in the design into `packages/host/src`, and the Node files into `packages/host/src/node`; fix relative imports only
- [ ] 3.2 Make the two seams: `src/environment.ts` with `commandEnvironment` and `serverEnvironment` (imported back by the Node files); `McpHost` takes a required `makeTransport`
- [ ] 3.3 `src/index.ts` and the `testing` entry (fakes and the in-memory helpers)
- [ ] 3.4 Build the host package; it must compile with no `vscode` types and no Node built-in outside `src/node`

## 4. Move the tests

- [ ] 4.1 `git mv` the tests that do not need VS Code, with the fakes, to `packages/host/src` (next to the code, or in a `test` folder as they are now), fix imports; run them under mocha with the TDD interface
- [ ] 4.2 Split `agent-config.test.ts` and `overlay-fs.test.ts` as designed; the VS Code parts stay in the extension
- [ ] 4.3 Compare the test titles with the starting list: every title appears exactly once, in the host or the extension, and the total passing count is the same (live tests still skipped without `MITTR_LIVE`)

## 5. The extension

- [ ] 5.1 `apps/extension` depends on `@mittr/host`; `extension.ts`, `chat-panel.ts`, `vscode-adapters.ts`, `attention.ts`, `webview-html.ts` import from it; `chat-panel.ts` passes the stdio transport factory to the MCP host
- [ ] 5.2 Remove the moved files from the extension; its type check, lint and remaining tests pass; the esbuild bundle builds
- [ ] 5.3 Build the `.vsix` and compare its file list and size with the last release (about the same; no new files)

## 6. Docs, config and checks

- [ ] 6.1 Update `docs/architecture.md` (repository layout, dependency direction, where the host logic lives), `README.md` (development: where tests run and how to run the live ones), and the hard-constraint list in `openspec/config.yaml` (`packages/host` must not import `vscode`)
- [ ] 6.2 Run `pnpm run check-types`, `pnpm run lint`, `pnpm test` from the repo root and verify all pass; `openspec validate extract-host-package --strict` and `openspec validate --strict --all`
- [ ] 6.3 Run the live tests for both providers from `packages/host` and the extension's remaining tests; the counts match the starting point
- [ ] 6.4 Manual check in the Extension Development Host with the window targeted exactly (relative clicks, window-only screenshots, the chat box confirmed to take input; if the window takes no input, say so and do not claim the check): send a message, approve an edit, undo it, and see an MCP or sub-agent card if time allows; record what was seen and what was not in the PR description
