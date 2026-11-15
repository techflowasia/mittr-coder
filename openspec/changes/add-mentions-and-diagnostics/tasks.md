# Tasks

## 1. Protocol

- [ ] 1.1 Add the UI messages `mention_search` (`id`, `query`), `mention_add` and `mention_remove` (`path`), the host message `mention_results` (`id`, `paths`, `incomplete`), and `PanelState.mentions: string[]`, with validation in `parseWebviewMessage`; verify with protocol tests that valid messages are accepted and that a missing or non-number id, a non-text query, an empty or non-text path, and extra fields (dropped) are handled as the other messages are

## 2. Core: the diagnostics tool

- [ ] 2.1 `DiagnosticsPort` and `DiagnosticItem`, a `FakeDiagnostics` in the testing module (scripted items, recorded requests), and `createDiagnosticsTool`: input checks (`path`, `severity` of `error`, `warning`, or `all`), the path policy and secret-name refusal, dropping items from secret-looking files, severity filtering, sorting (errors first, then by path and position), at most 50 items with the count of the rest, messages cut at 200 characters, a count line, the card summary, and no approval; verify with tests for every scenario in the `diagnostics-tool` delta (one file, whole workspace, nothing wrong, default severity, errors only, everything, an invalid severity, too many, a long message, a secret-looking file asked for and in the workspace result, outside the workspace, no question asked, the summary text)
- [ ] 2.2 Export the tool and verify the whole core suite and the boundary test (core imports no `vscode`) with `pnpm --filter @mittr/core test` and `check-types`

## 3. Extension host

- [ ] 3.1 The pure picker logic (`rankPaths`): drop secret-looking names and common binary extensions, match when the query's characters appear in order (case-insensitive), order by file-name prefix, file-name contains, path contains, then loose, shorter paths first, at most 8, and report whether the scan was incomplete; verify with tests for each scenario in the `file-mentions` delta that concerns the list (best match first, no match, secret-looking names and `node_modules` not offered, an empty query, case, ties, the incomplete flag)
- [ ] 3.2 Mention attachments: check the path text and the secret rule when a mention is added, the limit of 5, duplicates, and read each mentioned file through the same file system as the tools at send time (links, binary content, unsaved text, a missing file), the shared 20,000-character budget after the active context with a cut marked and a chip flag, dropping a mention of the active file already attached, and a notice for every file that was refused or dropped; verify with tests for each scenario (secret-looking, outside the workspace, absolute path, binary, gone, link out of the workspace, sixth mention, shared limit, large file, unsaved text, duplicate with the active file, instructions inside a file stay inside the labelled block)
- [ ] 3.3 VS Code adapters: the file lister over the editor's file search (the editor's excludes plus `node_modules` and `.git`, at most 2,000, cached for a few seconds, workspace-relative paths) and the diagnostics port over `languages.getDiagnostics` (files on disk inside the workspace only, 1-based positions, the four severities, source and code); verify with extension-host tests that create real diagnostics with a `DiagnosticCollection` on a temporary file (one file, whole workspace, a document that is not a file is dropped, a file outside the workspace is dropped, positions and severities) and a lister test on a temporary folder
- [ ] 3.4 Controller: `mention_search` answers with `mention_results` (checked, ranked, the latest id wins), `mention_add` and `mention_remove` keep `PanelState.mentions` and the notice, `send` attaches the mentions with the active context and clears them, New chat clears them, hiding and showing the tab keeps them, and the sent message's chips include the mentioned files; verify with controller tests on fakes for each scenario in the delta (a chosen file becomes a chip, typed but not chosen attaches nothing, remove, same file twice, the provider receives the labelled block, cleared after sending, survive hiding the tab, New chat clears, a path the picker never offered is still checked on the host)
- [ ] 3.5 Register `get_diagnostics` with the other tools and update the system prompt (use it to find errors instead of guessing); extend the tests that check the prompt names every registered tool and states the rules; verify by running them
- [ ] 3.6 Run the whole extension suite, `check-types`, and `lint`; verify all pass

## 4. Webview

- [ ] 4.1 The picker in `Composer`: open on `@` at the start or after whitespace (not inside a word), search after a short pause with an increasing id and ignore stale results, an accessible combobox with listbox and options, arrows, Enter and Tab to choose, Escape to close, a click to choose, the empty and incomplete states, Enter sends only when the picker is closed, choosing inserts `@path ` and posts `mention_add` once; verify with component tests for each scenario in the delta (open and narrow, choose with the keyboard, close with Escape keeping the text, no match, an email address does not open it, Enter with the picker open does not send, Enter with it closed sends, a stale result is ignored, IME composition, the combobox roles and the active option)
- [ ] 4.2 Mention chips above the message box with a remove button that posts `mention_remove`, shown from `PanelState.mentions`; style the picker and the chips with theme variables only; verify with component tests (chips shown, remove posts once, the chips come back after a snapshot) and the style test
- [ ] 4.3 UI state: `mentions` and the search results follow the host's messages and nothing else stores them; verify with state and component tests

## 5. Live verification, docs, and checks

- [ ] 5.1 Opt-in live tests: a mentioned file whose content holds a marker only that file has is described correctly by the assistant, and the sent message shows its chip; with a `FakeDiagnostics` holding known problems in a fixture, the assistant calls `get_diagnostics` and names the real problem; run with `MITTR_LIVE=1` for both `anthropic` and `openai-compatible`
- [ ] 5.2 Update `docs/architecture.md` (the tool table, the host section on mentions and diagnostics, the Phase 3 status), the extension README (the `@` picker, what is attached and how, the limits, `get_diagnostics`, the privacy note), and the CHANGELOG under Unreleased; verify names, limits, and behavior against the code
- [ ] 5.3 Run `pnpm run check-types`, `pnpm run lint`, and `pnpm test` from the repo root; verify all pass
- [ ] 5.4 Manual check in the Extension Development Host with the window targeted exactly (relative clicks, window-only screenshots, the chat box confirmed to take input; if the window takes no input, say so and do not claim the check): type `@` and see the picker, choose a file with the keyboard, see the chip and the `@path` text, send and see the chip on the sent message, remove a chip, an email address opens nothing, `.env` is not offered; make a TypeScript error in a file and ask for its diagnostics; record what was seen and what was not in the PR description

## Workflow follow-up

- Archive this change with `openspec-archive-change` after merge, which syncs `file-mentions` and `diagnostics-tool` as new specs and applies the delta to `editor-context`.
- Next change in Phase 3: `add-modes`.
