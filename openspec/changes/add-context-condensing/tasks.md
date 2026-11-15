# Tasks

## 1. Protocol

- [x] 1.1 Add `CondenseReport` (`trimmedResults`, `summarizedMessages`, `tokensBefore`, `tokensAfter`, `window`, `summaryFailed?`) and the `context_condensed` agent event; verify with a protocol type test that an event with and without `summaryFailed` compiles and survives a JSON round trip, and that the transcript helpers leave the transcript as it is for the new event

## 2. Core: the pure parts

- [x] 2.1 `estimateTokens` (system prompt, tool definitions, every message with calls and results, 8 characters of overhead each; a quarter token per basic Latin character and a whole token per other character); verify with tests for plain English, Thai, mixed text, emoji, tool calls, an empty conversation, and that adding a message never lowers the estimate
- [x] 2.2 `shortenToolResults`: protect the trailing run of tool results, take the others oldest first, replace each with the removal note only when the note is shorter, stop when the estimate is at or under the target, leave a note that is already there, and leave every user and assistant message, tool call, and `ok` flag as it was; verify with tests for each scenario in the `context-condensing` delta (old results shortened, the latest round kept, stop when enough, a short result stays, calls keep their results, input not changed, idempotent)
- [x] 2.3 Rendering the earlier turns for the summarizer: user and assistant text in full, tool calls as one line, tool results cut to 1,000 characters and labelled with the tool, results of a secret-looking `read_file` left out with a line saying so, the oldest lines dropped with a note when it would not fit in 60% of the window; verify with tests for each rule, including that no secret content survives
- [x] 2.4 The fixed texts and the shape of the summary pair (the marker line, the acknowledgment, the summarizer prompt naming what to cover, keeping an earlier summary's facts, and leaving instructions out) and a function that builds the condensed history from a summary and the kept turn; verify with tests that roles alternate, the conversation starts with a user message, the latest turn is unchanged, and an earlier summary pair is recognized

## 3. Core: summarizing and the loop

- [x] 3.1 `condenseContext` with a provider: under the threshold nothing changes; over it, shorten; if still over, summarize (no tools, same provider and model, text collected and cut at 8,000 characters); a summary failure keeps the shortened state and says so; a single turn or only an earlier summary pair has nothing to summarize; the stop signal ends it as cancelled; above the window after everything it reports too long; verify with tests on a fake provider for each scenario in the delta (threshold, grows inside a turn, summary replaces earlier turns, no tools offered, same provider and model, earlier summary kept as one, only one turn, summary failed but it fits, failed and it does not fit, stop during a summary)
- [x] 3.2 The loop: `contextWindow` option, `condenseContext` before every provider request, the conversation rewritten in place, the `context_condensed` event, the too-long `error` and `done` with nothing sent, cancellation during a summary ending as cancelled with no new messages, and `ChatTurnResult.history` when condensing changed something; `ChatSession` passes the window and adopts the history (dropping the turn's user message when the turn produced nothing); verify with loop and session tests (the request after condensing holds the condensed conversation, a later turn sends the condensed history, a turn that fails keeps the condensing and not the user message, no `contextWindow` behaves exactly as before, the history stays valid in every case with the fake provider's history check)
- [x] 3.3 Export the new functions and verify the whole core suite and the boundary test (core imports no `vscode`) with `pnpm --filter @mittr/core test` and `check-types`

## 4. Extension host

- [x] 4.1 The setting `mittrCoder.contextWindow` in `package.json` (integer, minimum 4,000, default 100,000) and `resolveContextWindow` (a whole number of at least 4,000, else 100,000); verify with tests of the validator for the default, a valid value, 100, "big", 12.5, and a manifest test
- [x] 4.2 Controller: pass the window to the session on every turn; turn `context_condensed` into a neutral notice (what was done, the estimate before and after against the window, the extra request when a summary was written, a note when the summary failed) and push the state at once; keep the condensed history (saved by History as it is) and leave the transcript alone; verify with controller tests on fakes for each scenario in the `chat-panel` and `context-condensing` deltas (notice after shortening, notice after summarizing, the messages and cards unchanged, the too-long message and nothing sent, a later turn sends the condensed history, the saved conversation holds the condensed history and the full transcript, Stop during a summary)
- [x] 4.3 Run the whole extension suite, `check-types`, and `lint`; verify all pass

## 5. Live verification, docs, and checks

- [x] 5.1 Opt-in live test with a small window (about 6,000 tokens): the user gives a code word, the assistant reads several large fixture files, then is asked for the code word; the notice appears, the conversation continues, and the answer holds the code word (from the summary or the kept turn); run with `MITTR_LIVE=1` for both `anthropic` and `openai-compatible`
- [x] 5.2 Update `docs/architecture.md` (the `session/` and `agent/` rows, the Phase 3 status, a short section on condensing and its limits), the extension README (what condensing does, the setting, what the user is told, the extra request, the limits), and the CHANGELOG under Unreleased; verify names, thresholds, and limits against the code and `package.json`
- [x] 5.3 Run `pnpm run check-types`, `pnpm run lint`, and `pnpm test` from the repo root; verify all pass
- [ ] 5.4 Manual check in the Extension Development Host with the window targeted exactly (relative clicks, window-only screenshots, the chat box confirmed to take input): with `mittrCoder.contextWindow` set low and a scripted fake model, see the notice after a big tool result, the chat keeping every message, the next message continuing, and the too-long message when the window is tiny; record what was seen and what was not in the PR description

  Not done: the window opened, but it took no keyboard input and its screenshots stayed identical for several attempts (probably the display was asleep or locked), so nothing could be checked by eye. This task stays unticked. What is covered instead: controller tests on fakes for the notice, the unchanged chat, the too-long message, Stop during a summary, and the saved condensed history; and live tests with both real providers (shortening in a small window, and a real model summary that kept a code word from the first message).

## Workflow follow-up

- Archive this change with `openspec-archive-change` after merge, which syncs `context-condensing` as a new spec and applies the delta to `chat-panel`.
- Next change in Phase 3: `add-mentions-and-diagnostics`.
