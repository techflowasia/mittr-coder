# Tasks

## 1. Verify the gateway leg and extend the protocol

- [x] 1.1 Verify against the real gateway, on both the Anthropic route and the OpenAI-compatible route, that a request carrying an assistant tool call plus its tool result gets a text continuation, and that a user text message right after tool results is accepted; record the outcome by resolving the first Open Question in design.md; verify with a one-off script whose output shows a continuation on both routes (the script is not committed)
- [x] 1.2 Extend `packages/protocol`: `toolCalls?` on `ChatMessage`, `ToolResultMessage` and `HistoryMessage`, a stable `code` on `ToolResult` (for example `refused`, `cancelled`), `summary` on the `tool_call` event, and `tool` and `notice` transcript items; verify with type-level and shape tests in the protocol package and `pnpm --filter @mittr/protocol test`

## 2. Provider contract and test doubles

- [x] 2.1 In core, add `ToolDefinition` and `ChatRequest.tools`, widen request messages to `HistoryMessage`, and let `FakeProvider` script tool-call steps and record the tools it was offered; verify with tests in the testing module for scripted calls, text before a call, and recorded tools
- [x] 2.2 Anthropic adapter: send tool definitions only when given, accumulate streamed input fragments into one complete call, treat unreadable input as a call with no input, and translate history (calls as tool-use parts, consecutive results in one user message with the failure flag, following user text joined to that message, no empty text part, `{}` for a call with no input); verify with mock-fetch tests for every scenario in the `llm-providers` delta, including that a text-only request body is unchanged
- [x] 2.3 OpenAI-compatible adapter: the same behaviors with indexed streamed calls, one tool message per result, and the `Error: ` prefix on failed results; verify with the same scenario matrix against mock fetch
- [x] 2.4 Extend the provider contract tests so both adapters run through the same tool scenarios and yield identical chunk sequences; verify with `pnpm --filter @mittr/core test`

## 3. Core tools

- [x] 3.1 Move `isSecretFileName` into core and have the extension's context module import it; verify that the moved unit tests and the existing editor-context tests pass unchanged
- [x] 3.2 Add the path policy (relative only, no NUL, no parent-folder climbing, `/` normalization), a small glob matcher (`*`, `**`, `?`), and the `.gitignore` matcher (comments, negation, directory-only, anchoring, nested files, `.git` always hidden); verify with table-driven tests for each supported syntax case, Windows separators, and a case for each documented unsupported feature behaving as documented
- [x] 3.3 Add the tool interface (`risk`, `describe`, `run`), the registry, hand-written input validators, and the per-result size cap; reshape `FileSystemPort` as in design D6; add `FakeFileSystem` to the testing module; verify with tests for unknown tool, invalid input, a thrown error, and an oversized result being cut and marked
- [x] 3.4 Implement `read_file` (whole file, line range, range past the end, cut at the per-call limit with a how-to-continue hint, missing file, binary, secret-looking names refused with a stable code, outside-workspace messages); verify with a test for every scenario in the `workspace-read-tools` delta, including `config/.env.production` and `server.pem`
- [x] 3.5 Implement `list_files` (root default, folders marked, stable order, 500-entry cap with how many more, not-a-folder, secret-looking names listed); verify with tests for each scenario
- [x] 3.6 Implement `search_files` (case-insensitive literal, optional glob, hits with file and line, 50-hit cap with "more exist", no-hits is not a failure, long lines cut, secret-looking files excluded through the exclude predicate); verify with tests for each scenario

## 4. The loop and the session

- [x] 4.1 Extend `runChatTurn` with `tools` and `maxSteps`: offer tools each step, run requested tools one at a time in order, emit tool events with the summary and result, return failures as failed results, skip the empty message when a step only asks for a tool, run the final step's tools and then stop at the limit with `done: step_limit`, and keep a no-tools turn identical to today; verify that every existing turn test passes unchanged and with new tests for each scenario in the `agent-tools` delta and the `chat-agent` stream scenarios, including an injection-text file causing no action
- [x] 4.2 Cancellation: pass the abort signal to the running tool, stop between calls, and record a cancelled result for every call without one; verify with tests for cancel while a tool runs, between two requested tools, and while waiting for the provider, each followed by a successful next message on a fake provider that rejects histories with a call lacking a result
- [x] 4.3 `ChatSession`: append assistant messages that carry calls even without text, append tool results, keep completed steps on cancel or provider failure, roll back only when nothing in the turn completed, and keep the next turn's own step count; verify with tests for tool calls kept in the next request, failure after tools ran, cancel after earlier steps, continue after the step limit, and a check that every tool call is followed by a result at every point
- [x] 4.4 Verify the whole core suite and the boundary test (core imports no `vscode`) with `pnpm --filter @mittr/core test` and `pnpm --filter @mittr/core check-types`

## 5. Extension host

- [x] 5.1 Implement the Node file-system adapter for a workspace root: jail via real paths including link escapes, binary detection, the 2 MB read cap, listing with ignore rules and `.git` hidden, bounded search (1 MB per file, 5,000 files, hit limit, abort); verify with tests against a temporary directory with real files, links (skipped where the platform cannot create them), nested ignore files, and each cap
- [x] 5.2 Implement the editor-buffer port, its adapter over open documents, and the overlay that serves open text first; verify with a fake buffer port that unsaved text wins for `read`, other calls delegate, and an open `.env` is refused before the port is asked
- [x] 5.3 Add the `mittrCoder.maxSteps` setting to the extension manifest, `getNumber` to the settings port and its adapter, and the tool-use system prompt constant; verify with tests for default 25, invalid values falling back, and assertions that the prompt states read-only tools, data-not-instructions, secret files unreadable, and no editing or commands yet
- [x] 5.4 Controller: register the three tools over the overlay, pass `maxSteps` and the prompt, turn tool events into card items (running, done, failed, refused, cancelled with only the reason as detail), show a notice for `step_limit`, show no error for a user stop, replay cards in the snapshot, clear them on New chat; verify with controller tests on fakes for every scenario in the `chat-panel` delta
- [x] 5.5 Wire the adapters in activation: root is the first workspace folder, and with no folder open the tools fail with "no workspace is open"; verify with the activation test and a test for the no-workspace message

## 6. Webview

- [x] 6.1 Build the tool card (summary, state, reason for failed and refused, never the tool output) and the notice, styled with theme variables only; verify with component tests for each state, that no file text appears, and that the existing style test (theme variables, no remote loads) still passes
- [x] 6.2 Make the UI state handle tool events during streaming and in snapshots, in order between messages; verify with state tests for events arriving while streaming, while hidden, and after New chat

## 7. Live verification, docs, and checks

- [x] 7.1 Extend the opt-in live test: a turn on a temporary workspace asks about a fixture file and the answer must contain a marker only in that file, for each provider chosen by `MITTR_PROVIDER`; verify by running it with `MITTR_LIVE=1` for both `anthropic` and `openai-compatible`
- [x] 7.2 Update `docs/architecture.md` (Phase 2 status split, tool table now and later, the `FileSystemPort` shape, the loop in the data flow), the README (what the assistant can read, the privacy note that tool content goes to the provider, the `mittrCoder.maxSteps` setting), and the CHANGELOG; verify that the setting name and default in the docs match `package.json`
- [x] 7.3 Run `pnpm run check-types`, `pnpm run lint`, and `pnpm test` from the repo root; verify all pass
- [x] 7.4 Manual check in the Extension Development Host (F5): ask a question that needs two files and watch the cards, press Stop during tool use, set `maxSteps` to 2 and trigger the notice, ask it to read `.env` and see the refused card, edit a file without saving and confirm the assistant sees the unsaved text; verify each step behaves as the specs describe and record the result in the PR description

## Workflow follow-up

- Archive this change with `openspec-archive-change` after merge, which syncs `agent-tools` and `workspace-read-tools` as new specs and applies the `chat-agent`, `llm-providers`, and `chat-panel` deltas.
- After archiving, reword the `chat-agent` Purpose by hand: it still says "one text-only chat turn" and a sync does not touch an existing Purpose.
- Next change in Phase 2: approval, diff, and the edit tools (`add-edit-tools-approval`), which also turns the refusal of secret-looking files into a question to the user.
