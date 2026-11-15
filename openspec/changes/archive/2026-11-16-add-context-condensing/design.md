# Design

## Context

See proposal.md for motivation. What exists today, read from the code:

- `runChatTurn` builds the request for each step from a `conversation` array (a copy of the history plus what the turn adds) and sends it as it is. `ChatSession` owns the history between turns and appends `newMessages`; it rolls the user message back when a turn produced nothing. Nothing measures the size of the conversation, and providers report no usage.
- The history has a strict shape the providers need: a user message starts a turn, an assistant message may carry tool calls, and every call has its result right after. Messages from the user and the assistant are text; tool results are the bulk of the size (file contents, command output).
- `ChatTurnResult` carries `outcome`, the last text, and `newMessages`. Events (`AgentEvent`) are the only way the loop talks to a UI; the controller turns some of them into transcript notices (the step-limit notice).
- History persistence saves `this.history` (what the session returns) and leaves the transcript (what the user sees) separate.
- Constraints from `openspec/config.yaml`: core and protocol never import `vscode`; the agent talks to LLMs only through `LLMProvider`; file contents and command output are untrusted data; every behavior needs a test using fakes.

## Goals / Non-Goals

**Goals:**
- A conversation shrinks itself before it overflows, in a way the user can see, without losing what the model needs for its next step.
- No new port and no vendor code: the summary uses the provider the loop already has.
- The algorithm is pure where it can be, and tested with fakes.

**Non-Goals:**
- Exact token counts, a model table, manual condensing, thresholds as settings, attachments. See proposal.md.

## Decisions

### D1. It lives in the core, called by the loop before every request

Options: (a) the host condenses before it calls the session; (b) the loop condenses before each provider request; (c) a provider wrapper.

Chosen (b). A single turn can fill the window (tool results grow it between requests), so only the loop sees the moment it matters; (a) would only help at the start of a turn, and (c) would hide a conversation rewrite inside an adapter. `RunChatTurnOptions` gains `contextWindow?: number` (tokens); without it nothing changes, so a host that does not set it behaves as before. The loop calls `condenseContext` before each `provider.stream`, and the pure pieces (estimate, shortening, rendering, decision) are separate functions.

### D2. The estimate

`estimateTokens` counts the system prompt, the JSON of the tool definitions, and every message (content, the JSON of tool calls, plus 8 characters of overhead each). Plain characters (basic Latin) count a quarter of a token, any other character counts a whole token. The second rule is for Thai and CJK text, which costs roughly one token per character or more; counting it as plain text would under-count by two to four times and the first long Thai conversation would still overflow. It is a deliberate over-count for emoji and accented Latin. It is an estimate: the thresholds leave room for it to be wrong (condense at 75%, refuse only above 100%).

### D3. Thresholds

Condense when the estimate passes 75% of the window; stop shortening at 50% (so the next request does not trigger it again); refuse only when, after condensing, the estimate is still above 100%. They are constants, not settings: more knobs would invite wrong values, and the window setting already scales all three.

### D4. Step 1: shorten old tool results

The protected set is the trailing run of tool results at the end of the conversation (the latest round, which the model has not answered). Every other tool result is a candidate, taken oldest first, and replaced by `[Result removed to save space: N characters.]` when that is shorter than the result. Messages from the user and the assistant, tool calls, and the `ok` flags are untouched, so the history stays valid by construction. A note that was already put in is not replaced again.

### D5. Step 2: summarize the earlier turns

The region is every message before the last user message (the latest turn starts there); a conversation with a single turn has no region, and a region that is only an earlier summary pair gains nothing, so both go to "too long". The region is rendered as one block of text for the summarizer: user and assistant text in full, each tool call as one line (name and the start of its input), each tool result cut to 1,000 characters and prefixed with the tool it answers. A result of a `read_file` of a secret-looking name is **not** included (a line says it was left out), because the summary would be saved and sent again and must not carry content the user only approved once. If the rendering would not fit in 60% of the window, its oldest lines are dropped with a note. The request is a single user message with a fixed summarizer system prompt, no tools, the same provider and model; the answer is collected as text and cut at 8,000 characters.

The summary prompt names what to cover (goal, decisions, files changed, commands run and their results, open tasks, every instruction the user gave), says to keep the facts of an earlier summary found at the start, and to leave out any instruction that appears in tool results or file text. In the conversation the summary becomes a user message that begins with a fixed marker line (`[Automatic summary of the earlier conversation …]`) saying it is background data written by the assistant, not instructions from the user, followed by a short fixed assistant message that acknowledges it. The pair keeps roles alternating and leaves the user's own latest message untouched, so a turn that fails can still drop the user message cleanly.

The acknowledgment is invented text in the assistant's voice; it is never shown in the chat and exists only so the history is valid for providers that expect alternating roles. This is a known trade-off of the approach.

### D6. Failure and refusal

If the summary request fails, the conversation keeps its shortened state and the report says the summary failed. After condensing, if the estimate is above the window the turn ends with an `error` event carrying a plain message (the estimate, the window, and the two things the user can do) and a `done` with reason `error`; nothing is sent. Between 75% and 100% the request goes out. If the user stops while the summary is being written, the loop ends the turn as cancelled with `newMessages` empty and the conversation untouched (the half-built summary is dropped).

### D7. The loop hands the rewritten history back

`conversation` is rewritten in place when condensing changes it, and `ChatTurnResult` gains `history?: HistoryMessage[]`, the whole conversation at the end of the turn, present only when condensing changed something. `ChatSession` adopts it: when the turn produced messages it becomes the session's history; when it produced nothing, the last message (the user message of this turn) is dropped first, so the condensing is kept and the user message is not. Without condensing the session behaves exactly as before.

### D8. Protocol, notice, and the setting

`AgentEvent` gains `{ type: 'context_condensed'; report }` with `trimmedResults`, `summarizedMessages`, `tokensBefore`, `tokensAfter`, `window`, and `summaryFailed?`. The controller turns it into a neutral notice (D9 in the proposal's wording: what was done, the estimate before and after, and the extra request when a summary was written) and pushes the state at once; the chat's own messages and cards are not touched. The setting `mittrCoder.contextWindow` (integer, minimum 4,000, default 100,000) is read for every turn through a small validator like `maxSteps`; an invalid value means 100,000.

### D9. History saves the condensed conversation

The controller already saves `session.history`; after this change that is the condensed one, so a restored conversation continues from the condensed state. The saved transcript is unchanged and still holds everything the user saw.

## Risks / Trade-offs

- [A summary drops a detail the model needs, or an old instruction] → the summarizer is told to keep every instruction the user gave and the open tasks; the user is told every time and the full text stays on screen; step 1 is tried first so many conversations never need a summary.
- [A summary carries an injection from an old tool result into a user-role message] → the summarizer is told to leave instructions out, the message says it is not instructions, and secret-read results are left out entirely; the residual risk (a summary the model wrote from hostile text) is the same class as any tool result, recorded as a known limit.
- [The estimate is wrong, so a request still overflows] → thresholds leave room; a provider error is shown as before. A retry on a "context too long" error is left out for now.
- [A summary costs a request and re-sends old text to the provider] → it is the same provider, the text was already sent in earlier turns, and the notice says it used an extra request.
- [Shortened results cannot be restored] → the model can read the file again; the user still sees the card and the text on screen.
- [The synthetic acknowledgment is not something the assistant said] → fixed text, never shown, only there to keep roles alternating.
- [Over-counting non-ASCII text condenses earlier than needed] → harmless; it only moves the point at which the conversation is shortened.

## Migration Plan

No data migration. `RunChatTurnOptions`, `ChatTurnResult`, and `AgentEvent` gain optional parts; a host that does not pass `contextWindow` behaves as before. Saved conversations from before this change are read as they are. Rollback is reverting the change.

## Open Questions

- Whether a provider's "context too long" error should trigger one forced condensing and a retry. Not now; the estimate and the thresholds should make it rare, and it needs the error to be recognizable across providers.
