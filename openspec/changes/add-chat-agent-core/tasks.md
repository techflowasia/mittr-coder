# Tasks

## 1. Test helpers and shared types

- [x] 1.1 Add `ProviderError` (category union + message) and an injectable id generator type in `packages/core/src`; verify `pnpm --filter @mittr/core run check-types` passes
- [x] 1.2 Add test doubles in `packages/core/src/testing/`: `FakeProvider` (scripted chunks, optional delays and thrown errors, honors `AbortSignal`) and `CollectingEventSink`; verify a small test shows the fake emits scripted chunks and stops on abort
- [x] 1.3 Add a helper that builds a mocked `fetch` returning a `Response` whose body streams given byte chunks; verify a test reads the body back in the same chunks

## 2. Chat agent loop (spec: chat-agent)

- [x] 2.1 Implement `runChatTurn` that streams provider text to an `EventSink` as `message_delta` → `message_done` → `done(completed)`; verify tests for ordered deltas with one shared message id and for the empty-reply case
- [x] 2.2 Pass the optional system prompt and model through unchanged and never add a system prompt; verify tests for "supplied" and "absent"
- [x] 2.3 Implement cancellation via `AbortSignal` (partial text kept as a message, `done(cancelled)`, no error event; aborted fetch rejection is not an error); verify tests for cancel mid-reply and cancel before any text
- [x] 2.4 Implement failure reporting (one `error` event with message only, then `done(error)`); verify tests for failure before text and after partial text, including that a message containing the key is not produced by the loop itself
- [x] 2.5 Implement `ChatSession` with in-memory history (append on completion, keep partial on cancel/failure, roll back the user message when no text arrived, reject overlapping sends, expose `history` as a copy); verify tests for second-turn history contents, every row of the outcome table in design.md, and overlapping send
- [x] 2.6 Verify host independence with a test that builds a session using only `FakeProvider` and `CollectingEventSink`, and confirm the existing boundary test still passes

## 3. Streaming plumbing

- [ ] 3.1 Implement the shared SSE parser (streaming UTF-8 decode, blank-line event boundaries, CRLF, comments, multi-line `data`); verify tests for events split across reads, a multi-byte character split across reads, CRLF input, and comment lines
- [ ] 3.2 Implement base URL validation (HTTPS required unless host is `localhost`, `127.0.0.1`, or `::1`) and key redaction used by both adapters; verify tests for remote HTTP rejected, loopback HTTP accepted, and the key replaced in an error string

- [ ] 3.3 Add the `ConfigSource` interface, `envConfigSource`, and a shared `resolveBaseUrl(explicit, config, envVarName, default?)` (precedence explicit → host config → env var → default; blank values skipped; trim and drop trailing slash; D9 validation applied to the result; clear error naming the sources checked when nothing is found); verify tests for each precedence scenario in the spec, blank values skipped, insecure URL from the environment rejected, and the no-source error message

## 4. Anthropic adapter (spec: llm-providers)

- [ ] 4.1 Implement `createAnthropicProvider({ apiKey, baseUrl?, config?, env?, fetch?, maxTokens? })` using `resolveBaseUrl` (Anthropic default `https://api.anthropic.com`) with request building and text delta mapping; re-check current request and event shapes in Anthropic's streaming docs first; verify tests assert URL, headers, body (model, system, messages, stream, max_tokens) and the "Hel"+"lo" → text, text, done mapping
- [ ] 4.2 Implement error handling: HTTP status to category mapping with the vendor message, in-stream `error` event, EOF before `message_stop`, network failure; verify one test per case including 401, 429, 5xx, and early EOF
- [ ] 4.3 Wire abort to `fetch` and verify a test that aborting mid-stream aborts the request and ends the stream without raising

## 5. OpenAI-compatible adapter (spec: llm-providers)

- [ ] 5.1 Implement `createOpenAICompatibleProvider({ baseUrl?, config?, env?, apiKey?, fetch? })` with system prompt as leading message, optional bearer header, and content delta mapping; re-check the current streaming format in the vendor docs first; verify tests for request contents with a key, no key (no authorization header), and "Hel"+"lo" mapping
- [ ] 5.2 Implement `[DONE]` handling, tolerance for clean EOF without `[DONE]`, and the same error mapping as the Anthropic adapter; verify tests for both end cases, 401, 429, 5xx, and network failure
- [ ] 5.3 Wire abort to `fetch`; verify the abort test as in 4.3
- [ ] 5.4 Add a shared contract test run against both adapters (text stream ends with exactly one done; key never appears in errors); verify it passes for both

## 6. Exports, docs, and integration

- [ ] 6.1 Export the public API from `packages/core/src/index.ts` (`ChatSession`, `runChatTurn`, both provider factories, `ProviderError`, test doubles under a `testing` entry or clearly marked export); verify `pnpm run compile` succeeds from the repo root
- [ ] 6.2 Update `docs/architecture.md` where the session history shape, in-process decision, or provider decision now differ or are settled (Section 9 open decisions 1 and 2); verify the doc no longer lists them as open
- [ ] 6.3 Run the full suite from the repo root; verify `pnpm run compile` and `pnpm test` both pass and the extension tests are unchanged

## Workflow follow-up

- Archive this change after review so `openspec/specs/` gains `chat-agent` and `llm-providers`.
