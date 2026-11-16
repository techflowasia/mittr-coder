# Proposal

## Why

Today the assistant always has every tool: it can edit files and run commands even when the user only wants a plan or a diagnosis. Users who want to think before changing code, or to investigate a failure without any edits, have to ask the model to hold back, and a prompt is a request, not a limit. Modes give the user a clear, enforced choice of what the assistant may do in a conversation. This is the last change of Phase 3 in docs/architecture.md ("Modes (Code/Architect/Debug)").

## What Changes

- Three modes: **Code** (today's behavior: all tools), **Architect** (reads and plans: read tools, `get_diagnostics`, `ask_user`; no edits, no commands) and **Debug** (investigates: read tools, `get_diagnostics`, `run_command`, `ask_user`; no edits).
- A mode is enforced by the host: the tools a mode does not allow are not offered to the provider, so a call to one fails as an unknown tool, and the call is never prepared or asked about. The system prompt also describes the mode and lists only the tools it has.
- A mode picker in the chat panel next to the provider and model pickers. The mode is host state, can be changed only while no reply is running, defaults to Code, and returns to Code on New chat.
- The mode is saved with the conversation and restored when it is opened from History.
- Approval and auto-approve are unchanged: a mode can only remove tools, never add approval or loosen a rule.

## Capabilities

### New Capabilities
- `agent-modes`: which modes exist, which tools each allows, how the limit is enforced, and how the assistant is told its mode.

### Modified Capabilities
- `chat-panel`: the mode picker and its rules (locked while running, resets on New chat).
- `chat-history`: a saved conversation keeps its mode; older files without one open in Code.

## Impact

- `packages/protocol`: `ModeId`, `PanelState.mode`, a `set_mode` message with strict parsing.
- `apps/extension`: new `modes.ts` (the mode table and the per-mode prompt), controller offers tools by mode, history store saves and restores the mode.
- `apps/webview-ui`: a mode picker in the composer area.
- `packages/core` needs no change: the loop already treats any tool that is not registered as unknown.
- Docs: `docs/architecture.md`, extension README and CHANGELOG.

## Out of scope

- User-defined custom modes and a settings entry for the default mode.
- The assistant switching modes by itself, or a tool that asks for a mode change.
- Per-mode model or provider choice.
- Any change to approval, auto-approve, condensing or mentions.
