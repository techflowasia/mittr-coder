# Proposal

## Why

Finding something in a project often means reading many files. Each file the assistant reads stays in the conversation, so a few searches can use most of the context window and trigger condensing, which loses detail. A sub-agent can do that reading in its own conversation and hand back only a short summary, so the main conversation stays small and focused. This is the second change of Phase 4 in docs/architecture.md; checkpoints came first, the MCP client follows, and the Mastra runtime is deferred.

## What Changes

- A new `delegate` tool lets the assistant hand a research task to a sub-agent: it runs its own conversation with only the read tools (`read_file`, `list_files`, `search_files`, `get_diagnostics`), and returns a summary as the tool result. The sub-agent's own messages are not kept in the main conversation.
- The sub-agent cannot edit files, run commands, ask the user, or delegate again. It has at most 10 steps, and at most 5 delegations are allowed per user message.
- The user sees the work: the delegate card shows the task in one line, and each tool call the sub-agent makes appears as an indented card under it.
- Anything the sub-agent needs the user to approve (reading a secret-looking file) goes through the same approval card as today, marked as asked by a sub-agent. Auto-approve never covers it. Stop cancels the sub-agent.
- `delegate` is offered in every mode, since it can only read.
- Saved conversations keep the nesting of the cards.

## Capabilities

### New Capabilities
- `sub-agents`: what a sub-agent is, what it may use, its limits, what comes back, what the user sees, and how it ends.

### Modified Capabilities
- `agent-modes`: every mode offers `delegate`.
- `tool-approval`: a request raised by a sub-agent says so, and does not show the task text.
- `chat-panel`: the sub-agent's tool cards are nested under the delegate card.
- `chat-history`: a saved conversation keeps which cards belong to which sub-agent.

## Impact

- `packages/protocol`: an optional `parentCallId` on the `tool_call` event and on tool transcript items; an optional `subAgent` flag on approval requests and pending approvals.
- `packages/core`: the `delegate` tool, which runs `runChatTurn` for the child; a fake for tests.
- `apps/extension`: the controller builds the tool per turn (provider, model, approval, events), a sub-agent system prompt, the prompt paragraph and mode table entry, history parsing of the new field.
- `apps/webview-ui`: indented child cards and the "asked by a sub-agent" line on the approval card.
- Docs: `docs/architecture.md`, extension README and CHANGELOG.

## Out of scope

- Sub-agents that edit files, run commands, or ask the user questions.
- Delegation inside a sub-agent, parallel sub-agents, or a different provider or model for sub-agents.
- Token or cost tracking, and a setting for the step or delegation limits.
- Custom sub-agent roles, and the MCP client and Mastra runtime (other Phase 4 items).
