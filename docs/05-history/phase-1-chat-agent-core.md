# Phase 1, Change 1: Chat Agent Core

Status: **done and archived** (`openspec/changes/archive/2026-11-13-add-chat-agent-core`); its specs are synced to `openspec/specs/`. Phase 1 is complete; Phase 2 is summarized in [phase-2-tools-and-editing.md](../05-history/phase-2-tools-and-editing.md).

The source of truth is the OpenSpec change [`openspec/changes/archive/2026-11-13-add-chat-agent-core/`](../../openspec/changes/archive/2026-11-13-add-chat-agent-core/). This page is a readable walkthrough of it. If the two ever disagree, the OpenSpec artifacts win; update this page.

Roadmap context: [architecture.md](../03-contributing/architecture.md), Phase 1 (MVP chat). Phase 1 is split into three changes:

| # | Change | Scope |
|---|---|---|
| **1** | `add-chat-agent-core` (this page) | Text-only agent loop and two LLM provider adapters in `packages/core` |
| 2 | webview chat UI | Streaming chat UI, API keys in VS Code SecretStorage, VS Code settings source for base URL |
| 3 | editor context | Selection and active file sent as context |

## 1. Goal

Make `@mittr/core` able to hold a conversation with a real LLM, with no VS Code, no UI, and no tools. After this change a host can create a session, send a user message, and receive the reply as a stream of events. Everything is testable with fakes and no network.

## 2. Scope

**In scope**
- A text-only agent loop that streams one assistant reply per user message.
- Cancellation through an `AbortSignal`.
- In-memory conversation history.
- Two provider adapters behind the existing `LLMProvider` interface: Anthropic and OpenAI-compatible (covers Ollama and OpenRouter).
- Base URL resolution from several sources.
- Test doubles: a fake provider and an event collector.

**Out of scope**
- Tools, tool calling, approvals, code editing (Phase 2).
- Multi-agent, modes, context condensing (Phase 3+).
- Webview UI, VS Code wiring, SecretStorage (changes 2 and 3).
- Editor context and `@file` mentions.
- Session persistence.
- The Hono server.
- Retries, rate-limit handling, cost or token accounting.

## 3. How a turn works

```
host                    ChatSession               LLMProvider            vendor API
 │  send("Hi", signal)       │                          │                     │
 │──────────────────────────►│  history + "Hi"          │                     │
 │                           │─────────────────────────►│  POST (stream)      │
 │                           │                          │────────────────────►│
 │  message_delta "Hel"      │◄── text "Hel" ───────────│◄── SSE chunk ───────│
 │◄──────────────────────────│                          │                     │
 │  message_delta "lo"       │◄── text "lo" ────────────│◄── SSE chunk ───────│
 │◄──────────────────────────│                          │                     │
 │  message_done "Hello"     │◄── done ─────────────────│◄── end of reply ────│
 │  done(completed)          │                          │                     │
 │◄──────────────────────────│                          │                     │
```

The core depends only on two things from the host: an `LLMProvider` and an `EventSink`. It does not need the file system, terminal, or approval ports yet.

### Event order

A normal turn emits, in order:
1. zero or more `message_delta` events (all with the same message id),
2. one `message_done` event with the full reply,
3. one `done` event with reason `completed`.

### Outcomes and history

The conversation is a flat list of `ChatMessage` values (`id`, `role`, `content`) with alternating `user` and `assistant` roles. The full list is sent to the provider on every turn.

| Outcome | Events | History after the turn |
|---|---|---|
| Completed | deltas, `message_done`, `done(completed)` | user + assistant appended |
| Completed with an empty reply | `message_done` (empty), `done(completed)` | unchanged (user message rolled back) |
| Cancelled, some text received | `message_done` (partial), `done(cancelled)` | user + partial assistant appended |
| Cancelled, no text yet | `done(cancelled)` | unchanged (user message rolled back) |
| Failed, some text received | `error`, `done(error)` | user + partial assistant appended |
| Failed, no text yet | `error`, `done(error)` | unchanged (user message rolled back) |

Why roll back the user message when nothing came back: an empty assistant message would be rejected by Anthropic on the next turn, and rolling back keeps roles alternating, which both vendor APIs accept without surprises, and it avoids a dangling prompt that already visibly failed. Partial text is kept because the UI has already shown it.

Other rules:
- A cancelled turn never emits an `error` event.
- Only one turn runs per session at a time. A second `send` while one is running is rejected and changes nothing.
- The system prompt and model are supplied by the caller and passed through unchanged. The core adds no system prompt of its own.
- `tool_call` chunks are ignored. The adapters in this change never send tool definitions, so none arrive.

## 4. Provider adapters

Both adapters turn a vendor's server-sent-events stream into the same provider-neutral stream: text chunks in order, then exactly one `done` marker. Data may arrive split at any byte, including in the middle of a multi-byte character; the result must be identical to unsplit data.

### Anthropic

- `POST {baseUrl}/v1/messages` with `x-api-key` and `anthropic-version` headers (default version `2026-10-21`, overridable).
- Body: `model`, `max_tokens` (required by this API; default 4096, overridable), optional `system`, `messages`, `stream: true`.
- Text comes from `content_block_delta` events that carry a text delta. `message_stop` ends the reply.
- An in-stream `error` event raises a categorized error.
- Connection ending before `message_stop` is an error, not a normal completion.

### OpenAI-compatible

- `POST {baseUrl}/chat/completions`, optional `Authorization: Bearer <key>`.
- Body: `model`, `messages` (system prompt as the first message), `stream: true`.
- Text comes from `choices[0].delta.content`. `data: [DONE]` ends the reply.
- A clean close without `[DONE]` is accepted as completion, because some local servers omit it.
- The API key is optional so unauthenticated local servers (for example Ollama) work.

The Anthropic shapes were checked against Anthropic's current docs during implementation. The OpenAI-compatible shapes were confirmed from secondary sources (OpenAI's own reference page was not reachable) and Ollama's docs, and the adapter tolerates known server differences (chunks with empty `choices` or null `content`, comment lines, a missing `[DONE]`).

### Plain `fetch`, no SDKs

Both APIs are one POST with an SSE response, so the adapters use the global `fetch` and a small shared SSE parser. This keeps `core` free of runtime dependencies and keeps behavior identical across hosts. Adapters accept an injectable `fetch` so tests use mocked streams. The cost is owning the SSE parsing and error mapping; both are covered by tests.

### Error categories

Adapters throw a `ProviderError` with a category and a readable message that includes the vendor's own message when available.

| Condition | Category |
|---|---|
| HTTP 401, 403 | `authentication` |
| HTTP 429 | `rate_limit` |
| Other 4xx | `invalid_request` |
| 5xx | `server` |
| Request cannot reach the service (not an abort) | `network` |
| Anything else | `unknown` |

The agent loop turns any thrown error into a single `error` event using the message only.

### Abort

The caller's `AbortSignal` is passed to `fetch`, which closes the connection. An abort rejection is treated as cancellation, not failure.

## 5. Base URL resolution

`core` cannot read VS Code settings (it must not import `vscode`), so the base URL comes from several sources in priority order. The first non-blank value wins:

| Priority | Source | Notes |
|---|---|---|
| 1 | Explicit `baseUrl` option passed to the factory | Always wins |
| 2 | Host `ConfigSource` | Keys `anthropic.baseUrl` and `openaiCompatible.baseUrl`. The extension will implement it over VS Code settings (change 2); a CLI would use a config file |
| 3 | Environment variable | `ANTHROPIC_BASE_URL` or `OPENAI_BASE_URL`, the names the vendors' own SDKs use |
| 4 | Built-in default | Anthropic only: `https://api.anthropic.com` |

- Values are trimmed and a trailing slash is removed; blank values are treated as unset.
- Anthropic only: a trailing `/v1` is also removed, because the adapter appends `/v1/messages` itself (the OpenAI-compatible adapter appends `/chat/completions`, so its base URL keeps `/v1`).
- The OpenAI-compatible adapter has no default. If no source provides a value, creation fails with an error naming the sources checked.
- The environment is passed in as a parameter (default `process.env`) rather than read inside the adapters, so resolution is a pure function that tests can drive.

The `ConfigSource` interface is small:

```ts
interface ConfigSource {
  get(key: string): string | undefined;
}
```

## 6. Security rules

- **Key handling.** The API key is a plain argument to the factory and appears only in the authentication header. It is never read from or written to storage by `core`.
- **Redaction.** Before an error leaves an adapter, every occurrence of the key is replaced with `[redacted]`, and the raw underlying error is not attached as `cause`. Error messages and logs never contain the key.
- **Transport.** A base URL from any source (explicit, host, or environment) must be HTTPS, except for loopback hosts (`localhost`, `127.0.0.1`, `::1`). A mistyped or injected `http://` URL to a remote host is rejected at creation, before any request is made.
- **Untrusted output.** Model output is only text here. Nothing in this change lets the model trigger an action.

## 7. Planned API surface

Exported from `@mittr/core`. Test doubles are exported separately from `@mittr/core/testing` so they stay out of production bundles.

| Item | Role |
|---|---|
| `ChatSession` | Owns in-memory history; `send(text, signal)`; read-only `history` copy; enforces one turn at a time and the rollback rules |
| `runChatTurn(...)` | Stateless function that streams one reply to an `EventSink`; used by `ChatSession` |
| `createAnthropicProvider({ apiKey, baseUrl?, config?, env?, fetch?, maxTokens? })` | Anthropic adapter |
| `createOpenAICompatibleProvider({ baseUrl?, config?, env?, apiKey?, fetch? })` | OpenAI-compatible adapter |
| `ProviderError` | Category plus message |
| `ConfigSource`, `envConfigSource` | Config source interface and environment implementation |
| `FakeProvider`, `CollectingEventSink` | Test doubles |

Message ids come from an injectable generator (default `crypto.randomUUID()`) so tests are deterministic.

## 8. Testing approach

No test touches the network or VS Code.

- **Agent loop:** `FakeProvider` with scripted chunks, delays, and failures, plus `CollectingEventSink`. Covers event order, empty reply, history on the next turn, system prompt pass-through, cancellation (with and without partial text), failure (with and without partial text), overlapping sends, and every row of the outcomes table. A guard test keeps `core` free of `vscode` imports.
- **SSE parser:** events split across reads, a multi-byte character split across reads, CRLF input, comment lines, multi-line `data`.
- **Adapters:** a mocked `fetch` that streams given byte chunks. Asserts URL, headers, and body; text mapping; each error category; early end of stream; abort. A shared contract test runs against both adapters.
- **Base URL and security:** each precedence case, blank values, no-source error, insecure URLs rejected from every source, loopback accepted, key redaction.

## 9. Decisions at a glance

| # | Decision | Chosen | Main reason |
|---|---|---|---|
| D1 | Providers | Both from day one | Same interface; OpenAI-compatible covers Ollama/OpenRouter; two adapters keep the interface honest |
| D2 | Server | In-process, no Hono | The event stream already is the seam; a server can wrap it in Phase 5 |
| D3 | HTTP | Plain `fetch` + small SSE parser | No dependencies, same behavior in every host |
| D4 | History | `ChatSession` over stateless `runChatTurn`, in-memory `ChatMessage[]` | Rules in one place; function stays easy to test |
| D5 | Turn outcomes | Table in section 3 | Alternating roles, partial text preserved |
| D6 | Cancellation | `AbortSignal` passed through; thrown abort while aborted means cancel | `fetch` rejects on abort |
| D7 | Errors | `ProviderError` with categories, key redacted | UI can react by category; no key leaks |
| D8 | Vendor mapping | Section 4 | Matches vendor streaming formats |
| D9 | Key and URL safety | HTTPS unless loopback | Prevents sending a key in clear text |
| D10 | Base URL | Explicit → host `ConfigSource` → env → default | `core` cannot read VS Code settings |

Full rationale and alternatives considered are in [design.md](../../openspec/changes/archive/2026-11-13-add-chat-agent-core/design.md).

## 10. Risks and trade-offs

| Risk | Mitigation |
|---|---|
| Vendor formats drift, or "OpenAI-compatible" servers differ | Mocked-stream tests pin supported formats; parser ignores unknown fields; missing `[DONE]` tolerated |
| Hand-written SSE parsing has edge cases | Dedicated parser tests |
| Rolling back the user message may surprise some users | Isolated in one place; revisit with the UI change |
| No retries or backoff | Normalized error for the UI to show; retry is a later change |
| Error categories may need to grow | A union type in one file; unknown maps to `unknown` |

## 11. Work breakdown

The full checklist with verification steps is in [tasks.md](../../openspec/changes/archive/2026-11-13-add-chat-agent-core/tasks.md).

1. **Test helpers and shared types:** `ProviderError`, id generator, `FakeProvider`, `CollectingEventSink`, mocked `fetch` helper.
2. **Chat agent loop:** streaming, system prompt, cancellation, failure reporting, `ChatSession`, host independence.
3. **Streaming plumbing:** SSE parser, URL validation and key redaction, `ConfigSource` and base URL resolution.
4. **Anthropic adapter:** request and mapping, errors, abort.
5. **OpenAI-compatible adapter:** request and mapping, end-of-stream handling and errors, abort, shared contract test.
6. **Exports, docs, integration:** public exports, update `architecture.md` section 9 (open decisions 1 and 2 are now settled), full `pnpm run compile` and `pnpm test`.

## 12. Done when

- `pnpm run compile` and `pnpm test` pass from the repo root, with the existing extension tests unchanged.
- Both adapters pass the shared contract test.
- A session can be driven end to end with only `FakeProvider` and `CollectingEventSink`.
- `architecture.md` no longer lists the provider and server decisions as open.
- The change is archived so `openspec/specs/` gains `chat-agent` and `llm-providers`.
