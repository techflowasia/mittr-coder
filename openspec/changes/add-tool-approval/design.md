# Design

## Context

See proposal.md for motivation. What exists today, read from the code:

- Core has an `ApprovalPort` and protocol has `ApprovalRequest`, but the loop never calls the port, `Tool.risk` has no effect, and the request shape (`{ id, risk, summary, call }`) was written before any use. The `approval_response` command exists only in a protocol type that is not connected to the webview.
- `prepareCall(registry, call)` turns a call into `{ summary, run(context) }`. `run` already races the cancel signal, so a tool that ignores it cannot hold the turn. `ToolContext` is just `{ signal }`.
- `read_file` refuses secret-looking names inside its `run`, before the host is asked for anything (tests pin that).
- `PanelState` holds the transcript, `running`, setup issues and chips. Tool cards come from `applyToolEvent`, shared by the host and the UI.
- The webview `Composer` swaps Send for Stop while a turn runs but leaves the text box enabled. `ChatPanel` creates the tab and refreshes on view-state changes; it has no way to show the tab title or a notification.
- Providers hide the base URL they resolved, so nothing can tell the user where text goes.
- Constraints from `openspec/config.yaml`: core and protocol never import `vscode`; tool output is untrusted data and never approves anything; every behavior needs a test using fakes where possible.

## Goals / Non-Goals

**Goals:**
- One mechanism for "the assistant needs the user", used by approval now and by `edit_file`, `write_file` and `run_command` later, with nothing sensitive able to run when the host cannot ask.
- The only path that can answer a request is a validated message from the chat UI for the request open right now.
- The user sees what they are agreeing to from facts the host knows, not from text the assistant wrote.

**Non-Goals:**
- Writing files, diffs, running commands, auto-approve, remembering answers, a timeout on requests.
- A native (VS Code modal) approval. See D6.

## Decisions

### D1. A call declares that it needs approval; the loop asks

Options: (a) approval is a property of the tool (`Tool.risk`); (b) each prepared call may carry an approval need.

Chosen (b). The first use is `read_file`, which needs approval only when the name looks secret, so the answer depends on the input. `prepare` may return an invocation with `approval: { kind, summary, path?, refusal }`: `kind` names the sort of request (`secret_read` now), `summary` and `path` are what the host shows, and `refusal` is the text the assistant gets when nobody can be asked. `Tool.risk` stays as documentation of the tool's reach (`'none'` is added for `ask_user`).

### D2. The loop calls the port; it does not emit an event

Before running a call that needs approval, `runChatTurn` calls `approval.request(request, signal)` and waits, racing the cancel signal (the same pattern as D3 of the previous change). Approve runs the call with `approved: true` in the context; reject returns `{ ok: false, code: 'declined', text: 'The user did not allow this: <summary>.' }`; cancel ends the call as cancelled. With no `ApprovalPort`, the call is refused with its `refusal` text and nothing runs (fail closed). `ApprovalRequest` becomes `{ id, callId, kind, risk, summary, path? }` (nothing used the old shape).

The loop does not emit an `approval_request` event: the host learns of the request from the port and decides how to show it, and a second path through events would be a second source of truth for what is pending. The `approval_request` event type stays in the protocol for other hosts.

Defense in depth: `read_file`'s `run` still refuses a secret-looking name unless `context.approved` is true, so a caller that skips the loop cannot read one by accident.

### D3. Questions have their own port, and the tool lives in core

`QuestionPort.ask(question, signal)` returns `{ kind: 'answer', text } | { kind: 'declined' }`. `createAskUserTool(questions)` is a core tool built over that port, so the limits (500 characters for the question, 5 suggestions of 80, 2,000 for the answer, anything over cut and noted) hold for every host. The registry offers `ask_user` only when a port exists. `ToolContext` gains `callId` so a host can tie a request to the card of its call.

Declining a question returns `ok: false, code: 'declined'` (text: the user chose not to answer), so the card says so and the assistant is told plainly, and the turn continues.

### D4. Protocol additions

- `PanelState.pending?: PendingRequest`, where `PendingRequest` is `{ kind: 'approval', id, callId, title, path?, destination? }` or `{ kind: 'question', id, callId, question, options, shortened }`. `destination` is `{ provider, host? }`.
- Webview messages `{ type: 'approval_response', id, decision }` and `{ type: 'question_response', id, answer? }` (no `answer` means declined), validated by `parseWebviewMessage` like the others.
- `ToolCardState` gains `waiting` and `declined`; `ToolResultCode` gains `declined`; `ToolRisk` gains `none`; `applyToolEvent` keeps a `declined` card's reason like a failed one.
- The `waiting` state is set by the host (the card of the call that is pending), not by an event, because the loop does not emit one (D2). The host restores `running` when the request is answered, and the result event then sets the final state.

### D5. A pending-request manager in the extension, without `vscode`

`PendingInteractions` is a small class holding a first-in-first-out queue (tools run one at a time, so it holds one in practice, but the queue makes "second only after the first" a property of the class). It exposes `approve(request, signal)` and `ask(question, signal)` (the two ports), `respond(message)`, and notifies the controller when what is pending changes.

`respond` is the whole answering surface: it ignores a message unless the kind matches the pending request and its `id` equals the pending request's id, so a stale, duplicate, wrong-kind, or no-request message changes nothing. Answer text is capped at 20,000 characters as a safety limit before the core's own 2,000-character cut. An aborted signal removes the request and resolves it as cancelled. Ids come from the controller's id generator (a random UUID in production), so one cannot be guessed from the transcript.

### D6. Approval is a card in the chat, not a native dialog

Options: (a) a card in the chat; (b) a VS Code modal (`showWarningMessage` with `modal`); (c) a notification.

Chosen (a), confirmed in discussion. The next change must show diffs and `ask_user` needs a text box, which (b) and (c) cannot do, and only (b) cannot be imitated by text the assistant writes. The card cannot be imitated either, for reasons that hold in the code: markdown is rendered without raw HTML (no buttons), the page has a strict content security policy (no scripts), and the card comes only from `PanelState.pending`, which the host builds. Measures that make a misclick or a trick less likely: Reject is first and holds the focus, the message box is disabled while a request is open, the details are computed by the host, and a response must name the open request.

### D7. Showing where the text would go

Adapters report `endpoint`: the host (plus the port when it is not the scheme's default) of the base URL they resolved, taken with `new URL(base).host`, which leaves out credentials, path, and query. The controller reads it from the provider it built for the turn and puts `{ provider, host }` into the approval card. This is correct whatever the source of the base URL (setting, environment, default). If a host cannot be worked out, the card says the provider without a host rather than guessing.

### D8. Waiting while the tab is behind

`PanelPort` gains `waiting(count)`. The `ChatPanel` implementation sets the tab title to `Mittr Code (1)` while a request is pending and back to `Mittr Code` when it ends, and, when the count goes from 0 to 1 while the panel is not the active one, shows a non-blocking notification with a "Show" button that reveals the tab. The decision about when to notify and the title text are small pure functions with tests; the rest is thin wiring.

### D9. The system prompt changes

The prompt (a constant in the extension) is updated: reading a file that may contain secrets needs the user's approval each time and should be requested only when needed; a "no" is final and must not be worked around; the assistant must never ask the user for a secret; `ask_user` is for questions it needs answered to do the task. The test that checks the prompt names every registered tool is extended to `ask_user`.

### D10. No timeout

A request waits until the user answers or stops the turn. A timeout would either approve or reject on the user's behalf, and rejecting silently could look like a failure. The alert in D8 is the answer to "nobody noticed".

## Risks / Trade-offs

- [Approval fatigue makes the user click Approve without reading] → per-call requests with no "remember", Reject as the default focus, and details the host computes; the next change keeps diffs short and exact.
- [The assistant tries to talk the user into approving] → its stated reason is never shown on the card (spec), and the card names the destination.
- [An answer typed to `ask_user` is a secret the assistant talked the user into giving] → instructions forbid asking, the card says the answer goes to the model; it cannot be prevented completely because the user types it. Recorded as a known limit.
- [A hidden tab leaves a turn waiting for a long time] → title count and a notification; Stop still ends it.
- [Rejecting makes the assistant retry again and again] → each retry is a new request and the step limit bounds the loop.
- [A host forgets to supply an `ApprovalPort`] → the loop refuses calls that need approval; nothing sensitive runs by default.
- [Approving a secret read sends its text to the provider] → the request says so; the README privacy note is extended.

## Migration Plan

No data or settings migration. `ApprovalRequest` changes shape and `ToolContext`, `PreparedCall`, `PanelState`, and `PanelPort` gain optional parts; every user is in this repository and changes together. A host without the new ports keeps working: secret-looking files are refused as before and `ask_user` is not offered. Rollback is reverting the change.

## Open Questions

- Whether the title count and notification should also appear when the VS Code window itself is not focused. The notification is shown either way; whether the operating system surfaces it is outside this change.
