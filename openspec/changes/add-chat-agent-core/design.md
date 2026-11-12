# Design

## Context

`@mittr/core` currently holds only interfaces: host ports (`ports.ts`) and `LLMProvider` / `ChatRequest` / `LLMChunk` (`provider.ts`). `@mittr/protocol` already defines `ChatMessage` (`id`, `role`, `content`) and `AgentEvent` (`message_delta`, `message_done`, `error`, `done`, plus tool/approval events unused here). The package compiles with `tsc` to CommonJS and tests run with `node --test dist`. See proposal.md for motivation and scope; behavior is specified in `specs/chat-agent` and `specs/llm-providers`.

Constraints from `openspec/config.yaml`: `core` must not import `vscode`; the agent reaches LLMs only through `LLMProvider`; API keys never appear in logs or errors.

## Goals / Non-Goals

**Goals:**
- A tested chat turn that depends only on an `LLMProvider` and an `EventSink`.
- Two real adapters that pass the same contract tests.
- Zero new runtime dependencies in `core`.

**Non-Goals:**
- Tool calling, approvals, retries, token accounting, persistence, and any UI or VS Code wiring.
- A general-purpose HTTP client abstraction.

## Decisions

### D1. Both providers from day one
**Options:** Anthropic only; Anthropic + OpenAI-compatible.
**Chosen:** both. The `LLMProvider` interface is the same, the OpenAI-compatible adapter covers Ollama and OpenRouter (local and cheap testing), and building two early keeps the interface honest instead of shaped around one vendor.

### D2. In-process core, no server
**Options:** extension calls `core` directly; extension talks to a Hono server.
**Chosen:** in-process. The `AgentEvent` stream and `EventSink` already give a clean seam, so the Hono server (Phase 5) can wrap the same entry point later without changing it. A server now adds a process, auth token, and lifecycle with no MVP benefit.

### D3. Plain `fetch`, no vendor SDKs
**Options:** official SDKs (`@anthropic-ai/sdk`, `openai`); global `fetch` plus a small SSE parser.
**Chosen:** `fetch`. Both APIs are one POST with an SSE response, so the surface we need is small. This keeps `core` dependency-free, keeps the extension bundle small, and makes behavior identical across hosts (VS Code, CLI, web). Adapters accept an injectable `fetch` so tests use mocked streams. The cost is owning the SSE parsing and error mapping, covered by tests; revisit if we later need features the SDKs handle for us (for example automatic retries or tool-call helpers).

The SSE parser is shared. It decodes with a streaming `TextDecoder` (so multi-byte characters split across reads survive), splits events on blank lines, and ignores comment lines and unknown fields.

### D4. Session history representation
**Options:** history owned by the caller and passed per turn; a `ChatSession` object owning history in memory.
**Chosen:** a small `ChatSession` class holding `ChatMessage[]` in memory, built on a stateless `runChatTurn(provider, request, events, signal)` function. The class owns the rules from the spec (append on completion, roll back on early failure, one turn at a time); the function stays trivially testable. Persistence is out of scope, so the class exposes `history` as a read-only copy that a later persistence layer can serialize.

History is a flat list of `ChatMessage` values with alternating roles. Message ids come from an injectable generator (default `crypto.randomUUID()`) so tests are deterministic.

### D5. Turn outcomes and history rules
| Outcome | Events | History |
|---|---|---|
| Completed | deltas, `message_done`, `done(completed)` | user + assistant appended |
| Completed with an empty reply | `message_done` (empty), `done(completed)` | unchanged (user message rolled back) |
| Cancelled with partial text | `message_done` (partial), `done(cancelled)` | user + partial assistant appended |
| Cancelled, no text | `done(cancelled)` | unchanged (user message rolled back) |
| Failed with partial text | `error`, `done(error)` | user + partial assistant appended |
| Failed, no text | `error`, `done(error)` | unchanged (user message rolled back) |

An empty reply is not stored: Anthropic rejects empty assistant content, so keeping it would break the next turn. Rolling back the user message when nothing came back keeps roles alternating, which both vendor APIs accept without surprises, and avoids a dangling question the user already saw fail. Partial text is kept because the UI has already shown it.

The loop ignores `tool_call` chunks; adapters in this change never send tool definitions, so none arrive.

### D6. Cancellation
The caller passes an `AbortSignal`. The loop passes it to `provider.stream` and checks `signal.aborted` after each chunk and when the stream throws. A thrown error while the signal is aborted is treated as cancellation, not failure, because `fetch` rejects with an abort error. Adapters pass the signal to `fetch`, which closes the connection.

### D7. Error normalization
Adapters throw a `ProviderError` with `category` (`authentication`, `rate_limit`, `invalid_request`, `server`, `network`, `unknown`) and a message. HTTP status maps to category (401/403 → authentication, 429 → rate_limit, other 4xx → invalid_request, 5xx → server); `fetch` rejections that are not aborts → network. The vendor's own message is included when the response body parses as JSON. Before an error leaves the adapter, every occurrence of the API key is replaced with `[redacted]`, and the raw underlying error is not attached as `cause` (it may contain the key and hosts log errors). The loop turns any thrown error into one `error` event using the message only.

### D8. Vendor mapping details
- **Anthropic:** `POST {baseUrl}/v1/messages`, headers `x-api-key` and `anthropic-version` (default `2026-10-21`, the latest in Anthropic's versioning docs; overridable with `apiVersion`), body `{model, max_tokens, system?, messages, stream: true}`. `max_tokens` is mandatory in this API, so default it (4096) and allow override. Text comes from `content_block_delta` events whose delta is a text delta; `message_stop` ends the reply; an `error` event raises a categorized error; EOF without `message_stop` raises an error. Default `baseUrl` is `https://api.anthropic.com`.
- **OpenAI-compatible:** `POST {baseUrl}/chat/completions`, optional `Authorization: Bearer`, body `{model, messages, stream: true}` with the system prompt as the first message. Text comes from `choices[0].delta.content`; `data: [DONE]` ends the reply; clean EOF without `[DONE]` is accepted because some local servers omit it. The base URL has no built-in default and is resolved as in D10 (it already includes `/v1` for OpenAI, Ollama, and OpenRouter).

The Anthropic shapes were checked against Anthropic's current streaming, errors, and versioning docs when implementing. The OpenAI-compatible shapes were confirmed from secondary sources (OpenAI's own reference page was not reachable) plus Ollama's docs; the adapter tolerates known server differences: chunks with empty `choices` or null `content`, comment lines, and a missing `[DONE]`.

### D9. Key handling and base URL
Adapters take the API key as a constructor argument and keep it only in the auth header. They refuse a non-HTTPS base URL, from any source, unless the host is `localhost`, `127.0.0.1`, or `::1`, so a key cannot be sent in clear text to a remote host by a typo or a stray environment variable. Reading keys from SecretStorage is the extension's job (separate change).

### D10. Base URL resolution from multiple sources
**Options:** a single constructor argument; a fixed list of sources inside `core`; a host-provided source interface plus built-in environment support.
**Chosen:** a small `ConfigSource` interface (`get(key: string): string | undefined`) that the host implements, plus a built-in `envConfigSource`. `core` cannot read VS Code settings (it must not import `vscode`), so the extension will implement `ConfigSource` over its settings in a later change; a CLI would implement it over a config file.

Precedence, first non-blank value wins:
1. Explicit `baseUrl` option passed to the factory
2. Host `ConfigSource`, keys `anthropic.baseUrl` and `openaiCompatible.baseUrl`
3. Environment variable `ANTHROPIC_BASE_URL` / `OPENAI_BASE_URL` (the names the vendors' own SDKs use, so existing setups keep working)
4. Built-in default (Anthropic only: `https://api.anthropic.com`)

Resolution is one shared function used by both factories. Values are trimmed, a trailing slash is removed, and the result passes through the D9 validation. With nothing found, the OpenAI-compatible factory throws an error listing the sources it checked. The environment is read only at creation time, never stored or logged.

Why not read `process.env` directly in the adapters: it would hide a source from tests and make the order implicit. Passing the environment as a parameter (`envConfigSource(process.env)` by default) keeps resolution a pure function.

## Risks / Trade-offs

- [Vendor stream formats drift or differ across "OpenAI-compatible" servers] → Mocked-stream tests pin the formats we support; the parser ignores unknown fields; the missing-`[DONE]` case is tolerated.
- [Hand-rolled SSE parsing has edge cases] → Dedicated parser tests for split reads, split multi-byte characters, comments, CRLF, and multi-line `data`.
- [Rolling back the user message may surprise users who expect failed prompts to persist] → Matches what the UI shows after a failure and is isolated in one place; revisit with the UI change.
- [No retries or backoff] → Surfaced as a normalized error the UI can show; retry policy is a later change.
- [`ProviderError` category set may need to grow] → It is a union type in one file, and unknown cases map to `unknown`.
