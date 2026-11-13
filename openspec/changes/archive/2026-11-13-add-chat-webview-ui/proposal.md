# Proposal

## Why

`@mittr/core` can run a streaming chat turn against Anthropic and OpenAI-compatible providers, but nobody can use it: the extension only has a hello command and there is no UI. Phase 1 is done when "you can chat about the open file in VS Code", so we need the chat tab, the host wiring, API key storage, and editor context.

## What Changes

- Add a **Mittr Code** tab in the VS Code editor area (a webview panel, like Claude Code and Gemini) with a chat UI: streaming replies, markdown and code blocks, a Stop button, a New chat button, and a provider/model picker.
- Add `apps/webview-ui` (React + Vite) that only renders `AgentEvent`s and sends commands over `postMessage`; it holds no agent state.
- Add the host side in `apps/extension`: a chat panel controller that owns one `ChatSession`, builds the provider from settings and the stored key, and relays `@mittr/protocol` messages in both directions.
- Add host-to-webview and webview-to-host message types to `@mittr/protocol`, validated on the host before use.
- Store API keys in VS Code SecretStorage only, with commands to set and clear them; the webview only learns whether a key exists.
- Attach the active file and the current selection as removable context chips that are sent with the next message.
- Add a command and an editor-title button to open the tab, plus settings for provider, model, and base URLs.
- Small `@mittr/core` addition: seed a `ChatSession` with existing history so switching provider or model keeps the conversation.

Belongs to **Phase 1 — MVP chat** in `docs/architecture.md`. This is changes 2 and 3 of the three Phase 1 changes (chat UI plus editor context) delivered together because context chips live in the UI.

### Out of scope

- Tool calls, approval cards, diff preview, and any file edits or command execution (Phase 2).
- `@file` mentions, workspace tree, diagnostics, and token budgeting.
- Persisted chat history across restarts and multiple simultaneous chats.
- Sidebar or bottom-panel placement.
- Auto-update of the model list from the provider; the model is a free-text setting with a UI picker over recent values.
- Theming beyond following VS Code's theme variables.

## Capabilities

### New Capabilities
- `chat-panel`: The Mittr Code editor tab: how it opens, how a conversation is shown and controlled, and the security rules for the webview.
- `editor-context`: Attaching the active file and selection to a message, with limits and exclusions.
- `api-key-storage`: Where provider API keys live and what the UI is allowed to know about them.

### Modified Capabilities
- `chat-agent`: A conversation can be created from existing messages so the provider or model can change between turns without losing history.

## Impact

- **Code**: new `apps/webview-ui`; new modules in `apps/extension/src`; new message types in `packages/protocol/src`; a small option added to `packages/core/src/session.ts`.
- **Dependencies**: webview-ui only: `react`, `react-dom`, `react-markdown`, `vite`, `@vitejs/plugin-react`, `vitest`, `@testing-library/react`, `jsdom`. No new dependency in `core`, `protocol`, or the extension runtime.
- **Build**: root scripts build the webview before packaging the extension; the webview bundle ships inside the extension.
- **Manifest**: new commands, menu entry, and settings in `apps/extension/package.json`.
- **Docs**: update `docs/architecture.md` (Phase 1 status, webview details) and README.
