# Phase 4: Multi-agent & MCP

Status: **done and archived** (the Mastra runtime was deliberately left out, see section 5). All three changes are merged and their specs are synced to [`openspec/specs/`](../../openspec/specs/). The source of truth for behavior is those specs; this page is a readable summary of what was built, the safeguards, and the known limits.

Roadmap context: [architecture.md](../03-contributing/architecture.md), Phase 4. Exit criterion: **the assistant can delegate to a sub-agent, and MCP tools are usable.** Checkpoints came first because they make the other two safer to try.

## 1. The three changes

| # | Change | What it added | Specs |
|---|---|---|---|
| 1 | `add-checkpoints` | The newest reply's file changes can be undone: a bar lists the files and what Undo does for each; a file changed since is never overwritten | `change-checkpoints`, `chat-panel` |
| 2 | `add-sub-agents` | The `delegate` tool hands a research task to a read-only sub-agent that returns a short summary; its tool calls show as nested cards | `sub-agents`, `agent-modes`, `tool-approval`, `chat-panel`, `chat-history` |
| 3 | `add-mcp-client` | The user's own stdio MCP servers (`mittrCoder.mcp.servers`) offer tools in Code mode; every call asks with the exact arguments | `mcp-client`, `tool-approval`, `auto-approve`, `agent-modes`, `change-checkpoints` |

## 2. How the three fit together

```
                 Code mode only           every mode
 +-----------------------------+   +------------------------+
 | edit_file write_file        |   | read_file list_files   |
 | run_command                 |   | search_files           |
 | mcp__<server>__<tool> ...   |   | get_diagnostics        |
 +--------------+--------------+   | ask_user  delegate ----+--> sub-agent: read tools only
                |                  +------------------------+
   checkpoints record the file writes; Undo puts them back
   (commands and MCP tools are not undone, and the bar says so)
```

## 3. Safeguards, in one place

- Checkpoints: in memory only (last 10 replies, size-capped); undo writes back only if the file still has what the assistant left, deletes a created file only if its text is unchanged; no delete exists on the core file port, so no tool can delete a file; file text never goes to the chat UI.
- Sub-agents: only the read tools (depth 1 by construction), 10 steps, 5 delegations per message; the summary is data; a secret-file read still asks and is marked as a sub-agent's, with the task text never shown in an approval.
- MCP: user-level settings only, trusted workspace only, no shell, own process group, minimal environment plus only named variables, stderr discarded; every call asks with the server, tool and exact arguments, never the server's description; no auto-approve; results are data; failed cards never show server text; no client capabilities, server requests refused; oversized or non-MCP output stops the server; the server is stopped when the tab closes.

## 4. Settings added in this phase

| Setting | Default | Purpose |
|---|---|---|
| `mittrCoder.mcp.servers` | `{}` | MCP servers to start as local programs (user settings only) |

## 5. Decisions worth knowing

- **Mastra was not adopted.** The hand-written loop handled sub-agents, modes and MCP without it, and adopting it would mean re-proving approval, cancellation and valid-history guarantees behind a new dependency. It stays deferred until a concrete limit of the loop needs it.
- **The MCP client is our own, not the SDK.** The official SDK is 4.5 MB unpacked with a server stack we do not use; the client logic is small, lives in core, and is tested with a fake transport and with real processes.
- **One MCP revision.** The client speaks the initialize handshake of revision 2025-11-25 (earlier revisions with the same tool messages are accepted). The newest revision (2026-07-28) removes the handshake in favor of per-request metadata and `server/discover`; a server that speaks only that is reported as needing a newer revision. This was checked against modelcontextprotocol.io when the client was built.

## 6. What was checked

Unit and integration tests in every package, real-process tests of the stdio transport (handshake, no shell, environment, crash, junk output, group kill), and opt-in live tests with both providers (`MITTR_LIVE=1`): undo after a real edit, a sub-agent used by the real model, and a real MCP server process called by the real model. Manual checks in a real editor window covered undo, a delegation, and an MCP call. Not seen by eye: Reject on a sub-agent's or an MCP request, a server that stops by itself, a delegation reopened from History, and a file with unsaved changes during undo (tests only).

## 7. Known limits

- Undo is lost after New chat, opening a saved conversation, or closing the tab; commands, MCP tools, and empty folders a created file needed are not undone.
- Every delegation costs up to 10 extra provider requests and nothing tracks tokens; the cap of 5 per message bounds it. A summary can be wrong, so the assistant is told to check important details.
- A sub-agent is read-only: it cannot edit, run commands, or use MCP tools.
- MCP: stdio servers only (no HTTP, SSE or OAuth), macOS and Linux only, the newest protocol revision is not spoken, resources, prompts and sampling are not used, a change to a server's tool list is not noticed until it is restarted, and a server is third-party code that runs with the user's permissions.
- `process.execPath` in the editor is Electron, not Node: an MCP `command` must be a real program (an absolute path or `npx`), and it is looked up on the editor's `PATH`.

## 8. Where the code is

| Area | Where |
|---|---|
| Checkpoints | `packages/host/src/checkpoints.ts`, `packages/host/src/node/node-fs.ts` (`remove`), `packages/host/src/overlay-fs.ts` |
| Sub-agents | `packages/core/src/tools/delegate-tool.ts`, `packages/host/src/modes.ts` (`SUB_AGENT_PROMPT`) |
| MCP client | `packages/core/src/mcp/` (`client.ts`, `tools.ts`) |
| MCP host | `packages/host/src/mcp-host.ts`, `mcp-config.ts`, `node/node-mcp-transport.ts` |
| UI | `apps/webview-ui/src/components/` (`CheckpointBar`, `ToolCard`, `PendingCard`) |
