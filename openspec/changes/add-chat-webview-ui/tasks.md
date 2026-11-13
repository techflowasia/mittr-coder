# Tasks

## 1. Core and protocol additions

- [x] 1.1 Add `initialMessages` to `ChatSessionOptions` in `packages/core/src/session.ts` (copied in, counted as earlier turns); verify new `session.test.ts` cases for "created from existing messages" (provider receives all four in order, history holds them plus the new reply) and that mutating the input array afterwards does not change the session
- [x] 1.2 Add webview boundary message types (webview → host: `ready`, `send`, `stop`, `new_chat`, `set_model`, `set_attachments`, `fix_setup`; host → webview: `snapshot`, `event`, `status`, `context`) and hand-written guards to `packages/protocol/src`; verify node:test cases that each valid message passes and unknown types, missing fields, and wrong field types fail
- [x] 1.3 Confirm `packages/protocol` still has no dependencies and `core` still has no `vscode` import; verify `pnpm --filter @mittr/core test` (boundary test) and `pnpm run check-types` pass

## 2. Extension host logic without VS Code (specs: api-key-storage, editor-context, chat-panel)

- [x] 2.1 Define `PanelPort`, `SecretsPort`, `EditorPort`, and `SettingsPort` in `apps/extension/src` and an in-memory fake of each; verify a test that the fakes record posted messages and stored secrets
- [x] 2.2 Implement the settings-backed `ConfigSource` and the provider factory (provider id, model, base URL via core `resolveBaseUrl`, key from `SecretsPort`; loopback OpenAI-compatible needs no key); verify tests for each provider, missing key, missing model, missing base URL, and local server without key
- [x] 2.3 Implement key handling: per-provider secret names, set/clear flow functions with masked-input prompt abstraction, status booleans only, and a redactor for the stored key; verify tests for save, per-provider isolation, cancelled and empty input, clear, status contains no key material, and a provider error echoing the key is redacted
- [x] 2.4 Implement the context collector (active file, selection, exclusion list for `.env*`/key/cert files, non-file schemes, outside workspace, untitled, binary; 20,000-character limit with truncation marker; selection wins over file) and the composer that wraps attachments as labeled reference blocks with an escaped delimiter; verify tests for every scenario in `specs/editor-context` including the injection-text file and the truncation marker
- [x] 2.5 Implement `ChatController`: handles `ready` (snapshot), `send` (setup check, compose, run on a seeded `ChatSession`, relay `AgentEvent`s as `event` messages), `stop` (abort), `new_chat`, `set_model` (rebuild provider and seed new session, refused while running), attachment toggles, and `fix_setup`; drops messages failing the guards; verify tests with `FakeProvider` and fake ports for streaming order, error then done, stop keeps partial text, no overlapping sends, switch model keeps history, missing-key guidance sends nothing to the provider, malformed message ignored, and snapshot replay including text received while hidden
- [x] 2.6 Make the controller dispose cleanly (abort running turn, drop session) when the panel closes; verify a test that closing mid-reply aborts the provider stream and a reopened controller starts empty

## 3. VS Code wiring (specs: chat-panel, api-key-storage)

- [ ] 3.1 Add the real `vscode` adapters (webview panel, `context.secrets`, active text editor, workspace configuration) and register commands `mittr-coder.openChat`, `mittr-coder.setApiKey`, `mittr-coder.clearApiKey` in `apps/extension/src/extension.ts`; verify the extension test suite asserts all three commands are registered
- [ ] 3.2 Add the manifest entries in `apps/extension/package.json`: command titles, editor-title button (`$(comment-discussion)`) for the open command, and settings `mittrCoder.provider`, `mittrCoder.model`, `mittrCoder.anthropic.baseUrl`, `mittrCoder.openaiCompatible.baseUrl`; verify `pnpm --filter mittr-coder run check-types` passes and a test reads the settings back with their defaults
- [ ] 3.3 Build the webview HTML with the strict CSP (no inline script, `localResourceRoots` limited to `dist/webview`, `asWebviewUri` for `index.js`/`index.css`); verify a unit test over the HTML builder that asserts the CSP string, the absence of inline scripts, and that only the bundled asset URIs appear
- [ ] 3.4 Reveal the existing panel instead of creating a second, theme-follow handled by CSS variables, and dispose the controller on panel close; verify a `vscode-test` integration test that running the open command twice yields one panel and that the "Mittr Code" title is set

## 4. Webview UI (specs: chat-panel, editor-context)

- [ ] 4.1 Scaffold `apps/webview-ui` (React, Vite with fixed output names into `apps/extension/dist/webview`, Vitest, Testing Library, jsdom) as a pnpm workspace package with `check-types`, `lint`, `test`, and `build` scripts; verify `pnpm --filter webview-ui run build` emits `index.js` and `index.css` and `pnpm run check-types` passes
- [ ] 4.2 Add the injected host-API interface and a reducer that turns `snapshot`/`event`/`status`/`context` messages into view state (deltas append to one message, `message_done` finalizes, `error` shows an error item, `done` re-enables input); verify reducer tests for ordered streaming, empty reply, error then done, and snapshot replacing state
- [ ] 4.3 Build the message list with `react-markdown` (no raw HTML) and a code-block component with a copy button; verify component tests that a fenced block renders with a working copy button and that a script tag and an inline handler in a reply do not render as elements
- [ ] 4.4 Build the composer: Enter sends, Shift+Enter newline, empty ignored, Send becomes Stop while running, no send while running, draft kept via webview state; verify component tests for each rule
- [ ] 4.5 Build the top bar and model controls: New chat button, provider select and model input with suggestions, disabled while a reply runs, initial values from the snapshot; verify component tests for switching, disabled state, and the `set_model` message posted
- [ ] 4.6 Build context chips (file, selection with line range, truncated flag, excluded-file notice, remove action) and chips on sent messages; verify component tests for each chip state and that removing one posts `set_attachments`
- [ ] 4.7 Build the setup guidance banner (missing key with a Set key button, missing model, missing base URL naming the setting) and error display; verify component tests that each setup issue renders its action and posts `fix_setup`
- [ ] 4.8 Style with VS Code theme variables only and no remote assets; verify a test or script that fails the build output if `index.css`/`index.js` contain an `http(s)://` resource load and that the CSS uses `--vscode-*` variables

## 5. Build, docs, and end-to-end check

- [ ] 5.1 Update root scripts so `compile`, `package`, and `test` build the webview before the extension, and update `.vscodeignore` so `dist/webview` ships; verify `pnpm run compile` from a clean checkout and that `pnpm --filter mittr-coder run package` output contains the webview files
- [ ] 5.2 Update `docs/architecture.md` (Phase 1 done criteria, webview and message protocol, D3/D5 decisions) and the README with how to open the tab and set a key; verify the doc describes the commands and settings exactly as in `package.json`
- [ ] 5.3 Run `pnpm run check-types`, `pnpm run lint`, and `pnpm test` from the repo root; verify all pass
- [ ] 5.4 Manual check in the Extension Development Host (F5): open the tab, set a key, chat with Anthropic and with an OpenAI-compatible server (for example Ollama on localhost), stream a long reply, Stop mid-reply, switch tabs mid-reply, switch model between turns, attach a selection, and confirm `.env` is excluded; verify each step behaves as the specs describe and record the result in the PR description

## Workflow follow-up

- Archive this change with `openspec-archive-change` after merge, which also syncs the three new specs and the `chat-agent` delta into `openspec/specs/`.
