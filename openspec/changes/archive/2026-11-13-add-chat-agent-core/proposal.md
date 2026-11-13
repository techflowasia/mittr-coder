# Proposal

## Why

Phase 0 gave us the `@mittr/core` ports and the `LLMProvider` interface, but nothing implements them: there is no agent loop and no real provider, so nothing can talk to an LLM. Every later Phase 1 change (webview chat UI, editor context) needs a working, host-agnostic chat core to build on. Doing the core first keeps it testable without VS Code or a network.

## What Changes

- Add a text-only agent loop to `@mittr/core`: given session history and a new user message, stream one assistant reply and report progress as `AgentEvent`s.
- Support cancellation of an in-flight reply through an `AbortSignal`.
- Add two `LLMProvider` adapters: **Anthropic** and an **OpenAI-compatible** one (also covers Ollama and OpenRouter). Both normalize streamed chunks and errors to the existing `LLMChunk` / `AgentEvent` shapes.
- Add in-memory test doubles (fake `LLMProvider`, collecting `EventSink`) so the loop is tested with no network and no VS Code.
- Record the decisions for both providers from day one, in-process core, plain `fetch` over vendor SDKs, and session history representation (see `design.md`).

Belongs to **Phase 1 — MVP chat** in `docs/architecture.md`. This is change 1 of 3; the others are the webview chat UI with streaming and SecretStorage API keys, and editor context from the selection and active file.

### Out of scope

- Tools, tool calling, approvals, and code editing (Phase 2).
- Multi-agent, modes, and context condensing (Phase 3+).
- Webview UI, VS Code wiring, and SecretStorage (separate Phase 1 changes). Adapters receive the API key as a plain argument and never read or store it; the VS Code settings source for the base URL is wired in the extension later (core only defines the source interface).
- Editor context (selection, active file) and `@file` mentions.
- Session persistence; history lives in memory only.
- The Hono server; the extension will call `core` in-process.
- Automatic retries, rate-limit handling, and cost or token accounting.

## Capabilities

### New Capabilities
- `chat-agent`: Run one chat turn over session history, stream the assistant reply as events, and stop cleanly on cancellation or error.
- `llm-providers`: Provider adapters (Anthropic, OpenAI-compatible) that turn each vendor's streaming API into the provider-neutral chunk stream and normalize failures.

### Modified Capabilities
<!-- None. No specs exist yet. -->

## Impact

- **Code**: new modules in `packages/core/src` (agent loop, two adapters, test helpers); exports added to `packages/core/src/index.ts`. Small additions to `@mittr/protocol` only if the existing event types prove insufficient (none expected).
- **Dependencies**: none added. Adapters use the global `fetch` available in Node 22+ and the VS Code extension host.
- **APIs**: new public surface on `@mittr/core` (`runChatTurn`-style entry point and `createAnthropicProvider` / `createOpenAICompatibleProvider` factories); no existing API changes.
- **Docs**: update `docs/architecture.md` if the session history shape or provider decisions differ from what is written there.
