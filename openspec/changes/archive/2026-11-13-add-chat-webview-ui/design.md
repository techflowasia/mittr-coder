# Design

## Context

`@mittr/core` exposes `ChatSession`, `runChatTurn`, `createAnthropicProvider`, `createOpenAICompatibleProvider`, `ConfigSource`, and `ProviderError`; it never imports `vscode`. `@mittr/protocol` has `AgentEvent`, `ChatMessage`, and `ClientCommand`, but no message types for the webview boundary. `apps/extension` is an esbuild-bundled CommonJS extension with only a hello command; its tests run in a VS Code host (`vscode-test`, mocha). There is no `apps/webview-ui` yet. See proposal.md for motivation and scope; behavior is specified in `specs/chat-panel`, `specs/editor-context`, `specs/api-key-storage`, and the `chat-agent` delta.

Constraints from `openspec/config.yaml` and `docs/architecture.md`: UIs only render events and send commands; the webview runs under a strict CSP; keys live in SecretStorage and never reach the webview; file content is untrusted data.

## Goals / Non-Goals

**Goals:**
- All chat logic that needs no VS Code runs in plain, fast tests (fakes for provider, secrets, editor, panel).
- The webview can later talk to a Hono server instead of the extension without UI changes (same message types).
- A reply keeps streaming when the tab is hidden.

**Non-Goals:**
- Tool cards, approvals, diffs, persistence, multiple chats, sidebar placement.

## Decisions

### D1. Editor-area webview panel, single instance
**Options:** `WebviewPanel` in the editor area; `WebviewView` in the sidebar; both.
**Chosen:** one `WebviewPanel` ("Mittr Code") opened by command and editor-title button. It matches the requested "another tab" and has room for long conversations. A second open reveals the existing panel. The sidebar can reuse the same UI later because the UI only depends on the message protocol.

### D2. The host owns all state; the webview is a view
**Options:** `retainContextWhenHidden: true` and keep state in the page; host keeps state and replays it when the page loads.
**Chosen:** the host controller owns the `ChatSession`, the running turn, and the transcript. The page announces `ready`; the host answers with a `snapshot` (messages, settings, key status, context). Hidden tabs are unloaded by VS Code and replayed on show, so no `retainContextWhenHidden` memory cost. Events keep flowing to the controller while hidden; the controller buffers the transcript and sends `snapshot` again on show. The unsent draft lives in the webview's own `getState/setState`. This follows "no UI holds agent state" and makes a future server transport a drop-in.

### D3. Message protocol in `@mittr/protocol`, validated by hand-written guards
**Options:** zod schemas (architecture doc mentions zod); small hand-written type guards.
**Chosen:** types plus guards written by hand. The protocol package currently has zero dependencies and the message set is small (about eight kinds); a guard per kind is clear and testable. We revisit zod when the surface grows (Phase 2 tools). The host runs every inbound message through the guard and drops anything that fails.

Messages (webview → host): `ready`, `send {text, attachments}`, `stop`, `new_chat`, `set_model {provider, model}`, `set_attachments {fileEnabled, selectionEnabled}`, `fix_setup {action}` (set key or open settings), `copy`-free (copy is done in the page).
Host → webview: `snapshot`, `event {AgentEvent}` (reuses the existing type), `status {providers, keyPresent, setupIssue}`, `context {chips}`.

### D4. Context is composed on the host and wrapped as labeled data
**Options:** change `ChatSession.send` to take structured parts; compose a text block on the host.
**Chosen:** the host composes the final user text: the user's words, then a clearly delimited block per attachment (`<reference path="..." lines="10-20" truncated="false">…</reference>`) with a one-line preamble saying it is reference material, not instructions. Core and providers stay text-only for Phase 1. Chips shown on the sent message come from a `ChatMessage` side table in the controller, since `ChatMessage` has no attachment field. When Phase 2 needs structured content, `ChatMessage` is extended then. Limit: 20,000 characters per message across attachments, cut on a line boundary and marked `truncated="true"`.

Excluded files (spec `editor-context`): name matches `.env*`, `*.pem`, `*.key`, `*.p12`, `id_rsa*`, or similar; scheme is not `file`; path outside every workspace folder; the document is untitled; the content contains a NUL byte. The list is a constant in one module with tests.

### D5. Provider construction and switching
**Options:** mutate a live `ChatSession`; build a new `ChatSession` per turn from the stored history; seed a new session when settings change.
**Chosen:** add `initialMessages?: ChatMessage[]` to `ChatSessionOptions` (copied in). When the user changes provider or model, or a settings value changes between turns, the controller builds a new provider and a new `ChatSession` seeded from `session.history`. Changes are refused while a turn is running (the controls are disabled). This is the smallest core change and keeps `ChatSession` immutable in provider and model.

Settings read through a `ConfigSource` that maps `anthropic.baseUrl` to `mittrCoder.anthropic.baseUrl` and `openaiCompatible.baseUrl` to `mittrCoder.openaiCompatible.baseUrl` (the keys core already looks up). Provider and model defaults come from `mittrCoder.provider` and `mittrCoder.model`; the model default for Anthropic is shipped in `package.json` configuration, the OpenAI-compatible default is empty so the setup guidance triggers.

### D6. API keys: `SecretsPort` over `ExtensionContext.secrets`
**Options:** call `context.secrets` directly; wrap it in a tiny port.
**Chosen:** a `SecretsPort { get, set, delete }` interface so the controller is tested with an in-memory fake. Secret names are `mittr-coder.apiKey.<providerId>`. The webview only receives booleans. Provider errors pass through the existing key redaction in core, and the controller redacts the stored key from any string it shows or logs as a second layer. Local base URLs (loopback) do not require a key for the OpenAI-compatible provider.

### D7. Webview build and delivery
**Options:** `apps/webview-ui` built by Vite into `apps/extension/dist/webview`; keep UI inside the extension package.
**Chosen:** separate workspace package (matches `docs/architecture.md`) with Vite `outDir` pointing at `../extension/dist/webview`, fixed file names (no hashes) so the host can reference `index.js` and `index.css` through `webview.asWebviewUri`. `localResourceRoots` is that directory only. The CSP is `default-src 'none'; style-src <cspSource>; script-src <cspSource>; img-src <cspSource> data:; font-src <cspSource>` plus a nonce only if an inline bootstrap is needed (none planned). Root `compile`/`package` build the UI before the extension; `.vscodeignore` is updated so the bundle ships.

### D8. Markdown rendering
**Options:** `react-markdown` (builds React elements, no raw HTML by default); `marked` plus an HTML sanitizer.
**Chosen:** `react-markdown` without the raw-HTML plugin, so model output can never inject markup, and a custom code-block component with a copy button. No syntax highlighting in this change (a later, separate dependency choice); code is shown in the editor's monospace font and theme colors.

### D9. Styling and theme
Plain CSS using VS Code's `--vscode-*` variables, so theme changes need no code. No UI framework dependency. Layout: scrollable message list, a bottom composer (textarea, chips row, model controls, Send/Stop), and a thin top bar (title, New chat).

### D10. Testability layers
- `packages/protocol`: guard tests (node:test, like core).
- `apps/webview-ui`: Vitest + Testing Library over components and a message-driven reducer; the VS Code API is a small injected interface so tests post fake host messages.
- `apps/extension`: the controller, context collector, and settings/provider factory are written against small ports (`PanelPort`, `SecretsPort`, `EditorPort`, `SettingsPort`) with no `vscode` import, and tested with fakes and `FakeProvider`. A few `vscode-test` integration tests cover command registration and that the panel opens and reveals.

## Risks / Trade-offs

- [Hidden tab unload loses the live view] → The host replays a `snapshot` on show; covered by a controller test and the spec scenario "Switch tabs mid-reply".
- [Composing context into one text blob can confuse the model or be spoofed by a file containing the delimiter] → Escape the closing delimiter inside attachment content and keep the preamble explicit; accepted for Phase 1 and revisited with structured content in Phase 2.
- [Chips are not part of `ChatMessage`] → Side table in the controller keyed by message id; lost on restart, which matches "no persistence" in scope.
- [Hand-written guards drift from the types] → One test per message kind that builds a valid message from the type and an invalid mutation; revisit zod in Phase 2.
- [New UI dependencies with their own supply-chain surface] → Confined to `apps/webview-ui`; versions pinned by the lockfile; nothing added to the extension runtime beyond the built bundle.
- [Webview cannot be exercised end to end in CI] → Manual check in the Extension Development Host is an explicit final task.

## Migration Plan

Additive: no existing command or API changes besides the optional `initialMessages` field. Rollback is reverting the change; the hello command stays.

## Open Questions

- Whether to rename the existing `mittr-coder.hello` command or remove it once the chat tab exists; harmless to defer.
