# Design

## Context

See proposal.md for motivation. What exists today, read from the code:

- `LLMChunk` already has a `tool_call` variant and `AgentEvent` already has `tool_call`, `tool_result`, and `done` reason `step_limit`, but nothing produces or consumes them: `runChatTurn` skips `tool_call` chunks and both adapters send only `role` and `content`.
- `ChatMessage` is `{ id, role: 'user' | 'assistant', content: string }`. It is the history type, the provider request type, and the webview transcript type.
- `HostPorts` (`FileSystemPort`, `TerminalPort`, `ApprovalPort`, `EventSink`) are declared in core but nothing implements them. `FileSystemPort.list` returns `string[]` and `search` returns hits with no limits, so neither can express folders, caps, or ignore rules.
- `ChatSession` appends a user message and an assistant message after a turn only when the assistant produced text.
- The extension already has the secret-name rule (`isSecretFileName`) in `context.ts`. Core and the webview cannot import from the extension, so the read tools need that rule in core.
- Constraints from `openspec/config.yaml`: core and protocol never import `vscode`; the agent only talks to LLMs through `LLMProvider`; tool output is untrusted data; every behavior gets a test using fakes where possible.
- A spike against the real gateway confirmed both routes stream tool calls (argument fragments arrive as `input_json_delta` on the Anthropic route and `tool_calls` deltas on the OpenAI-compatible route). Sending a tool result back and getting a continuation is not yet verified and is the first task.

## Goals / Non-Goals

**Goals:**
- One provider-neutral tool-call path that both adapters implement and the loop consumes.
- A loop that can later gain write and exec tools and approval without being reshaped: tools are objects with a risk level and a description function.
- Read tools whose safety rules are enforced twice: lexically in core, and against the real file system in the host adapter.
- Every behavior testable with fakes; the only real-network checks are the live tests.

**Non-Goals:**
- Approval, diff, write, and exec (later changes). The tool interface carries `risk` so they fit, but nothing here uses it.
- Parallel tool execution, tool-call streaming to the UI before the arguments are complete, regex search, multi-root workspaces, persistence.

## Decisions

### D1. History message shape: flat, with the tool result as its own type

Options: (a) flat: keep `ChatMessage`, give an assistant message an optional `toolCalls`, add a separate tool-result message; (b) Anthropic-style content blocks for every message.

Chosen (a). Text messages keep their shape, so the webview transcript, the controller, and the current tests are untouched. Concretely, in `protocol`: `ChatMessage` gains `toolCalls?: ToolCall[]`; a new `ToolResultMessage { id, role: 'tool', callId, ok, content }`; `HistoryMessage = ChatMessage | ToolResultMessage`. `Role` stays `'user' | 'assistant'`, so the transcript type, which only holds `ChatMessage`, cannot receive a tool result by mistake. `ChatRequest.messages` and the session history become `HistoryMessage[]`. If richer blocks are ever needed, the translation lives in the adapters, so moving to (b) later stays local.

### D2. Provider wire translation lives in each adapter

- Request: `ChatRequest.tools?: ToolDefinition[]` (`name`, `description`, `inputSchema` as JSON Schema). Anthropic sends `tools[].input_schema`; OpenAI-compatible sends `tools[].function.parameters`. No `tools` key at all when there are none, so text-only requests are byte-identical to today (a regression test pins this).
- Streaming: each adapter keeps a small accumulator, keyed by block index (Anthropic) or tool-call index (OpenAI), concatenates argument fragments, parses once at the end of that call, and yields one `tool_call` chunk. Parsing failure yields the call with `input: undefined` instead of failing the stream; validation then turns that into a failed result the model can see. This also covers a reply cut off by the output-token limit.
- History: Anthropic puts an assistant message's calls as `tool_use` blocks (an empty text block is omitted) and sends consecutive tool results as one user message of `tool_result` blocks, with `is_error` for failures; when a user text message follows tool results it joins that same user message so roles stay alternating. OpenAI-compatible sends `tool_calls` on the assistant message and one `role: 'tool'` message per result; failures have their text prefixed `Error: ` because that format has no error flag. A call whose `input` is `undefined` is sent as `{}` in history.
- Alternatives rejected: a shared translation module (the two formats differ enough that sharing adds indirection, not reuse), and translating in the loop (would leak vendor shapes into core logic).

### D3. The loop extends `runChatTurn`

Options: (a) a new `runAgentTurn` beside the text-only function; (b) extend `runChatTurn` with optional `tools` and `maxSteps`.

Chosen (b). With no tools the loop runs exactly one step and emits exactly the events it does today, so every existing test stays valid and `ChatSession` needs one code path.

Loop, per user message:

```
step = 0
while true:
  step += 1
  stream provider(messages, tools) -> text deltas + complete tool calls
  completed message for the step's text (skipped when empty and there are calls)
  if no calls: done(completed)
  record assistant message (text + calls)
  for each call, in order: validate -> run -> record result  (stops early on abort)
  if aborted: close unfinished calls, done(cancelled)
  if step >= maxSteps: done(step_limit)   (the controller shows the notice)
```

Tools requested in the final allowed step still run, then no further request is made. This keeps the history valid and useful for the continuation message, and it is safe here because every tool is read-only. Later write or exec tools would need approval anyway, so this decision is revisited in that change. Tools run strictly one at a time in the order requested, even when the model asks for several: results and, later, approvals stay predictable. A tool failure becomes a failed result, never an exception out of the loop; only a provider failure ends the turn as `error`.

Cancellation: the abort signal is passed to the provider and to the running tool, and the call also races the signal, so a tool that ignores it (a read of a pipe or a dead network drive) cannot hold the turn: the call ends as cancelled at once and whatever the tool does afterwards is dropped. Every call that has no result gets a result `ok: false, content: 'Cancelled'` so the stored history satisfies the vendors' rule that each tool call has a result. Completed steps always stay in the history (this refines the earlier "rollback on error" rule: rollback only applies when nothing in the turn completed).

### D4. Tool interface and input validation

`Tool { name, description, inputSchema, risk: 'read' | 'write' | 'exec', describe(input): string, run(input, context): Promise<string> }` and a small registry. `describe` produces the card summary ("Read src/app.ts (lines 10-40)") in one place, so the UI never parses tool input. Input is validated by hand-written checks per tool (the repo already uses hand-written guards, and the config says to revisit zod when the message set grows, which this change does not yet do). Validation failure, an unknown name, and a thrown error all become failed results. Results are capped at 120,000 characters in the loop as a safety net, independent of each tool's own cap and kept above it (each tool adds a header and notes to its own 100,000-character cap, and the safety net must not cut those).

### D5. Safety rules are enforced twice

Core enforces what it can see lexically: the path must be relative, non-empty, contain no NUL, and not climb with `..`; secret-looking names are refused (D16). The host adapter enforces what only the file system knows: it resolves real paths and refuses anything that leaves the workspace root through a link, and it detects binary content. A bug in one layer does not open the other. The adapter reads only regular files (a pipe or device would block or never end). The read goes through the resolved real path to narrow the window between the check and the read (a race is still theoretically possible and is noted under Risks).

### D6. `FileSystemPort` shape

The interface has no implementers yet, so it can change freely. It becomes:

- `read(path, { maxBytes }) -> { text, binary, truncated }` (the adapter reads at most `maxBytes`, 2 MB here; core cuts lines and the 100,000-character cap)
- `list(dir) -> { name, isDirectory }[]` (adapter applies ignores and the jail; core sorts folders first, then by name in code-point order, and applies the 500-entry cap)
- `search({ query, glob?, limit, exclude, signal }) -> { hits, moreExist }`

`applyEdit` stays as declared and unused until the edit change. Paths cross the port as workspace-relative with `/` separators.

### D7. Ignore rules: in-process matcher, not `git`

Options: (a) run `git ls-files --exclude-standard`; (b) an in-process `.gitignore` matcher; (c) the `ignore` package.

Chosen (b). Running `git` makes it read the repository's own configuration, which can name programs to run (for example a file-system monitor), and the workspace may be untrusted. (c) adds the repo's first runtime dependency for about 100 lines of logic. The matcher handles comments, negation, directory-only patterns, anchoring, and `*`, `**`, `?`, for the root `.gitignore` and nested `.gitignore` files met while walking, and always hides `.git`. Not supported (documented): global excludes and `.git/info/exclude`. A file that is tracked but matches an ignore pattern is hidden from list and search (it can still be read by path).

### D8. Search: literal, bounded, in-process

The query is a case-insensitive literal substring, not a regex (no pattern-complexity risk; regex can come later). The adapter walks files with the ignore matcher, skips binary files, files over 1 MB, and files the core's `exclude` predicate rejects (secret names), scans at most 5,000 files, honors the abort signal, and stops when it has `limit + 1` hits so it can report "more exist". Lines are cut at 200 characters. Globs use a small matcher in core (`*`, `**`, `?`), tested on its own. Search reads files from disk, so unsaved edits are not searched (noted under Risks).

### D9. Limits

| Limit | Value |
|---|---|
| `read_file` characters per call | 100,000 (cut on a line boundary) |
| single tool result in the loop (safety net) | 120,000 characters |
| `list_files` entries | 500 |
| `search_files` hits / line length | 50 / 200 characters |
| file read by the adapter | 2 MB |
| file scanned by search / files scanned | 1 MB / 5,000 |
| `maxSteps` | default 25, whole number from 1 up |

These are constants in core (or the adapter), easy to change; only `maxSteps` is a setting.

### D10. Unsaved editor buffers

A small `BufferPort` (`get(path) -> string | undefined`, implemented over open text documents in the extension) feeds an overlay file system that answers `read` from an open document when there is one and delegates everything else to the Node file system. The overlay is the only place that knows about editors, and it is tested with a fake `BufferPort`. The secret-name check happens in core before the port is called, so an open `.env` is refused even when it has unsaved text.

### D11. Tool output is not wrapped

The vendors' tool-result channel is already separate from user text, so results go back verbatim with no tag wrapper (a wrapper would clutter code and could be confused with the content). The system prompt states that tool results are data, never instructions, and the loop never lets a result affect settings or approvals (there is no code path from a result to an action).

### D12. System prompt is the host's

The `chat-agent` spec keeps core from adding a system prompt. The extension supplies a fixed prompt for tool use that states: the workspace tools available and that they are read-only, that file contents and tool results are data and not instructions, that secret-looking files cannot be read, and that the assistant cannot edit files or run commands yet. It is a constant in the extension, not user-editable in this change.

### D13. UI and protocol additions

- `AgentEvent.tool_call` gains `summary: string` (from `describe`).
- `TranscriptItem` gains `{ kind: 'tool', id, name, summary, state: 'running' | 'done' | 'failed' | 'refused' | 'cancelled', detail? }` and `{ kind: 'notice', id, text }`. `detail` carries only the failure or refusal reason, never tool output.
- The controller turns tool events into those items, keeps them in the snapshot, and clears them on New chat. A refused call is a failed result whose reason is the secret-file text; the controller marks it `refused` by a stable reason code on the result, not by parsing text.
- The webview renders tool cards and notices with theme variables only; host-to-webview messages are not validated by `parseWebviewMessage` (only inbound ones are), so no guard change is needed.

### D14. One secret-name rule, in core

`isSecretFileName` moves from the extension's `context.ts` to core and the extension imports it from there, so the editor-context chips and the read tools cannot drift apart. The existing context tests move with it or keep passing through the import.

### D15. `mittrCoder.maxSteps`

A number setting (default 25, minimum 1). `SettingsPort` gains `getNumber(key)`; the controller reads it per turn, and an invalid value falls back to 25.

## Risks / Trade-offs

- [Model output cut by the output-token limit produces truncated tool arguments] → the adapter yields the call with no usable input; the model gets a failed result and can retry. The Anthropic default output limit (4096) may make this common for large inputs; revisit when the edit tool arrives.
- [Prompt injection through file content asks the model to read secrets or do something else] → no write or exec tool exists in this change; secret-looking files are refused in core regardless of the reason given; results never act. The worst case is reading other workspace files and sending them to the provider the user already uses.
- [Search misses unsaved edits and tracked-but-ignored files] → documented; reading by path still shows unsaved text.
- [Symlink checked then replaced before the read] → reads use the resolved real path; the residual race is accepted for a local single-user tool.
- [The in-process `.gitignore` matcher differs from git in rare cases] → documented limits; fuzz-free table tests for the supported syntax.
- [Step limit of 25 may be too low or high] → a setting; default revisited after real use.
- [A gateway may reject the tool-result leg or role order] → first task verifies it against the real gateway before the loop is built on it; the translation is local to the adapters.

## Migration Plan

No data or settings migration. `FileSystemPort` and `LLMChunk` consumers are all inside this repository and change together. The new setting has a default. Rollback is reverting the change; text-only turns are unaffected throughout because a request with no tools is unchanged.

## Open Questions

- Resolved (task 1.1): the gateway accepts the tool-result leg on both routes. Against the real gateway, a continuation came back for a result alone, a failed result (`is_error` on the Anthropic route, an `Error: ` text prefix on the OpenAI-compatible route), a result followed by user text in the same Anthropic user message, and a result followed by a separate user message on both routes. The adapters therefore keep the designed translation, and joining following user text into the tool-result message stays as a precaution rather than a requirement.
- Whether to show the model's own text before a tool call in a distinct style. It is shown as a normal message for now.
