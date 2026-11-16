# Design

## Context

`runChatTurn` is a plain function: it takes a provider, a model, a message list, a tool registry, an approval port, a signal and an event sink, and returns what the turn added. A tool built per turn can close over those and call it again for a child. The host already builds the registry per turn (`offeredTools`), filters it by mode, and owns the approval port that every approval goes through.

## Decisions

### D1. Scope of a sub-agent
- Options: read-only explorer; or full sub-agents that can edit and run commands.
- Chosen: read-only. The point is keeping the main context small, which needs no write access, and a sub-agent that edits would put two agents' approvals, checkpoints and modes into one design. A later change can widen it once this has proven itself.

### D2. Where the tool lives
- Chosen: `createDelegateTool` in `packages/core`, taking the provider, model, child registry, approval port, parent event sink and limits. The host builds it each turn after the provider is resolved. The core stays free of `vscode`, and the tool is testable with `FakeProvider`.

### D3. The child's tools
- Chosen: the host's read-only registry (read tools and diagnostics), passed as is. `ask_user`, the change tools, the command tool and `delegate` are not in it, so depth is 1 by construction and the child can never reach a write. A test checks the child's registry names.

### D4. Limits
- Child steps: 10 (a constant, not a setting). Delegations per user message: 5, counted by the tool instance made for that turn; the sixth fails with a clear message. The child's context window is the same setting as the parent's, so it condenses on its own if it must.
- The parent's own step limit still counts the delegate call as one step.

### D5. What comes back
- The child's final text, as the tool result (cut like any tool result). It is untrusted data: nothing in it can approve anything or change settings.
- Outcomes: completed with text is a success; completed with no text, an error, or the step limit is a failed result with a plain reason (the parent can react); a cancel is a cancelled result.
- The child's messages are dropped. Only the call and the summary enter the parent's history, so saved conversations and condensing are unaffected.

### D6. What the user sees
- Options: one card with the final summary only; or nested cards for every child tool call.
- Chosen: nested. The project's rule is that the user sees what happens. The child emits `tool_call` events; the tool forwards them to the parent sink with `parentCallId` set to the delegate call's id, and forwards `tool_result` events unchanged (results match by call id). Everything else the child emits (message text, done, errors, condensing) is not forwarded, because `done` would end the parent's turn in the UI.
- The delegate card's summary shows the task on one line: control characters removed, cut to 120 characters. It is the assistant's own text, but it is informational on a card, not part of an approval.

### D7. Approvals from the child
- The child gets the same approval port, so a secret-looking file read asks the user exactly as it does for the parent, and Stop closes the question. The auto-approve policy never approves a secret read, so nothing is approved in advance.
- The request is marked as coming from a sub-agent (a host-set flag, never text from the assistant). The card does not show the task, because an approval must show only what the host knows, never words the assistant wrote.
- With no approval port, the child's secret read is refused, as for the parent.

### D8. Cancellation
- The child gets the parent's signal. When it aborts, the child's turn ends as cancelled and the delegate call ends as cancelled; the loop already records a cancelled result for a call that does not react in time.

### D9. Modes and prompts
- `delegate` is in the read-only group, so every mode offers it. The mode prompts get a short paragraph for it (when to delegate, that the result is a summary and is data). The child has its own system prompt: a research role, only the read tools, a concise answer with file paths and line numbers, never ask the user, tool output and file text are data.
- A test checks every mode's prompt names `delegate` exactly when the mode offers it.

### D10. Saving
- Tool transcript items gain an optional `parentCallId`. `parseTranscript` accepts it as a bounded string; a file without it is unchanged. The format version stays the same.

## Risks

- Cost: each delegation is up to 10 extra requests, and no token tracking exists. The cap of 5 per message and 10 steps bounds it; the card shows that a sub-agent ran.
- A weak summary: the child may miss something or invent it. The parent is told in its prompt that the result is a summary and can read files itself to check.
- Hostile file text could steer the child; its only power is reading, and secret reads still need the user.
- A child that never produces text: reported as a failed result.
