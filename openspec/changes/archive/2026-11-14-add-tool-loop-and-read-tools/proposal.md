# Proposal

## Why

The Mittr Code tab can only talk: the assistant cannot look at any file the user did not attach by hand, so it cannot answer questions about the wider project. Phase 2 of the roadmap turns the chat into an agent that can use tools. This change lays the tool plumbing (provider tool calls, the agent loop, step limit, cancellation) and proves it with read-only tools, the lowest-risk way to exercise all of it before any tool can modify files or run commands.

## What Changes

Roadmap phase: **Phase 2, Tools & editing** (`docs/architecture.md`), first of four planned changes.

- Providers: both adapters send tool definitions, read streamed tool calls, assemble the argument fragments into one complete call, and translate tool calls and tool results in the conversation history into each vendor's wire format. Verified against a real gateway on both routes (streamed tool call returned with `stop_reason: tool_use` and `finish_reason: tool_calls`).
- Conversation history can carry an assistant message's tool calls and the matching tool results, without changing how plain text messages look to the UI.
- The turn becomes a loop: the assistant may ask for tools, the tools run one at a time in order, their results go back to the assistant, and the loop repeats until the assistant answers without asking for a tool, the step limit is reached, the user cancels, or the provider fails. A turn with no tools behaves exactly as before.
- A configurable step limit (setting `mittrCoder.maxSteps`, default 25) ends a runaway loop with a clear notice. Cancelling closes any tool call that has no result so the history stays valid for the provider.
- Three read-only tools: `read_file`, `list_files`, `search_files`, with workspace-only paths, size caps, binary and symlink handling, and a rule that secret-looking files (such as `.env`) are never read by a tool. For now they are refused; a later change turns that refusal into a question to the user.
- The chat tab shows each tool use as a read-only card (what was read or searched, and whether it is running, done, failed, refused, or cancelled), and shows a notice when a turn stops early.
- The extension supplies the system prompt for tool use. The core still never adds one.

**Explicitly out of scope** (planned for later changes in Phase 2 unless noted):
- Writing or editing files (`edit_file`, `write_file`) and diff previews.
- `run_command`.
- Any approval step and the `ask_user` tool; asking the user before reading a secret-looking file arrives with approval support.
- Auto-approve settings.
- Regex search, multi-root workspaces (only the first workspace folder is used), conversation history persistence, `@file` mentions, diagnostics (Phase 3), sub-agents and MCP (Phase 4).

## Capabilities

### New Capabilities
- `agent-tools`: how the assistant uses tools in a turn: the tool registry and result handling, ordered execution, error handling, the step limit, and cancellation.
- `workspace-read-tools`: the `read_file`, `list_files`, and `search_files` tools and the safety rules that bound what they can reach.

### Modified Capabilities
- `chat-agent`: a turn can contain several assistant messages and tool activity; history carries tool calls and results; cancellation closes unfinished tool calls; host independence now names the file-system capability that tools use.
- `llm-providers`: adapters accept tool definitions, yield complete tool calls, and translate tool history.
- `chat-panel`: shows tool activity cards and a notice when a turn ends early.

## Impact

- `packages/protocol`: history message types, `tool_call` event gains a human-readable summary, transcript items for tool cards and notices.
- `packages/core`: provider contract (`tools`, tool-call chunks), both adapters, a tool module (registry, input validation, path and secret rules, glob matcher), the loop in the turn runner, session history rules, `FileSystemPort` shape, test doubles (fake provider tool steps, fake file system).
- `apps/extension`: a Node file-system adapter (workspace jail, listing that honors `.gitignore`, bounded search), an overlay that reads unsaved editor buffers, controller wiring, system prompt, the `mittrCoder.maxSteps` setting, and the secret-file check moves from the context module into core so both use one rule.
- `apps/webview-ui`: tool cards and notices.
- Docs: `docs/architecture.md` (Phase 2 status, tool table, ports), README, CHANGELOG.
- Privacy note: content a tool reads is sent to the configured provider, the same as attached context.
- No new runtime dependencies.
