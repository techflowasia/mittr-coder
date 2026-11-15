# Proposal

## Why

The assistant can read the workspace, but two things still stop it from being safe to give more power. First, a secret-looking file such as `.env` is refused outright, which blocks legitimate requests the user would gladly allow ("check my `.env.example` against `.env`"). Second, there is no way for the assistant to ask the user anything, and no way for a tool call to wait for the user's decision. Every later tool that can change files or run commands needs that wait. This change builds it once, proves it with the one safe use that already exists (reading a secret-looking file), and adds the `ask_user` tool, before any tool is allowed to write anything.

## What Changes

Roadmap phase: **Phase 2, Tools & editing** (`docs/architecture.md`), second of four planned changes. The edit tools follow in `add-edit-tools`.

- A tool call can **need the user's approval**. The agent loop asks the host and waits before running it. Approve runs it; reject (or no way to ask) means it does not run, and the assistant is told so and carries on.
- Reading a **secret-looking file now asks the user**, one call at a time, instead of refusing. The question shows the full path and where the text would be sent (provider and host name). There is no "remember this answer".
- A new **`ask_user` tool**: the assistant asks a question with optional suggested answers, and the user answers in the chat or declines to answer.
- The chat tab shows a pending question or approval as a card with the details, a **Reject button that has the focus by default**, and a disabled message box while it is open. Waiting survives hiding the tab. Stop, New chat, or closing the tab ends a pending request.
- When the assistant is waiting and the tab is not in front, the tab title shows a count and a non-blocking notification offers to bring the tab back.
- Only a valid response from the chat UI for the request that is open right now can answer it. Tool output, file text, and model text can never approve anything.
- Providers expose the host name they send data to, so the question can say where a file's text would go.
- The system prompt tells the assistant that reading secret-looking files needs the user's approval and that it must never ask the user for secrets.
- New card states `waiting` and `declined`. `refused` stays for a refusal with no way to ask.

**Explicitly out of scope:**
- Editing or writing files and showing diffs (`edit_file`, `write_file`): the next change, `add-edit-tools`.
- `run_command` and auto-approve settings (later changes).
- Remembering an answer across calls or sessions.
- More than one request open at a time (tools already run one at a time).
- Asking the user to approve the first read of a whole folder or any other policy; only secret-looking file names ask.

## Capabilities

### New Capabilities
- `tool-approval`: how a tool call that needs the user's approval waits for it, who can answer, what the user is shown, and how a pending request ends.
- `ask-user-tool`: the `ask_user` tool that lets the assistant ask the user a question during a turn.

### Modified Capabilities
- `workspace-read-tools`: a secret-looking file is read only after the user approves that call, instead of being refused.
- `agent-tools`: cancelling also ends a call that is waiting for the user.
- `chat-panel`: tool cards gain waiting and declined states; pending requests are shown, answered, and survive hiding the tab; the box is disabled while one is open; the user is alerted when the tab is behind.
- `llm-providers`: an adapter reports the host name it sends data to.

## Impact

- `packages/protocol`: pending-request and response shapes, two webview messages with validation, two card states, a `declined` result code, a `none` risk level, the approval request shape.
- `packages/core`: an approval step in the loop (with a safe default when the host cannot ask), a question port, the `ask_user` tool, the secret-file approval in `read_file`, the call id in the tool context, the provider `endpoint`.
- `apps/extension`: a pending-request manager, controller wiring and state, the attention signal (tab title and notification), the system prompt, the endpoint shown in the question.
- `apps/webview-ui`: approval and question cards, disabled composer, focus handling, new card states.
- Docs: `docs/architecture.md` (Phase 2 status, tool table, security section), extension README (a privacy and approval note), CHANGELOG.
- No new runtime dependencies.
