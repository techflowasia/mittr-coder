# Proposal

## Why

The assistant can only use the tools built into the extension. Many teams already run MCP (Model Context Protocol) servers for their issue tracker, database, documentation, or internal APIs, and want the assistant to use them without a custom integration for each. An MCP client lets the user plug such servers in. It is also the biggest change to the trust model so far, because a server is third-party software started from the user's settings, its tool descriptions go into the model's prompt, and its tools can have any side effect. This is the third change of Phase 4 in docs/architecture.md; checkpoints and sub-agents came first, and the Mastra runtime is deferred.

## What Changes

- A new user-level setting, `mittrCoder.mcp.servers`, lists MCP servers that are started as local processes (stdio): a command, its arguments, and the names of environment variables to pass through. It is read only from the user's own settings, never from a workspace, and is ignored in a workspace the user has not trusted.
- The extension starts each configured server when it is first needed, speaks the MCP protocol to it over stdin and stdout, lists its tools, and offers them to the assistant under namespaced names (`mcp__<server>__<tool>`). The user is told which servers connected and how many tools each offered.
- Every call to an MCP tool asks the user first. The request shows the server, the tool, and the exact arguments, and where the result would be sent. There is no auto-approve for MCP tools.
- What a server returns is data: text only, cut to the usual limit, never able to approve anything. A server that crashes, hangs, or breaks the protocol loses its tools, and the user is told.
- MCP tools are offered in Code mode only, never to sub-agents. Their side effects are not undone by Undo, and the Undo bar says so when one ran.
- The client speaks the handshake used by protocol revisions up to 2025-11-25, which servers in use today implement. Servers that support only the newest per-request revision (2026-07-28) are reported as not supported yet.
- The stdio server is stopped when the tab closes, by closing its input, then asking it to end, then killing its process group.

## Capabilities

### New Capabilities
- `mcp-client`: how servers are configured, started, and stopped; how their tools are named, offered, called, and limited; what the user sees; how failures end.

### Modified Capabilities
- `tool-approval`: a request for an MCP call shows the server, tool, and exact arguments.
- `auto-approve`: MCP calls are never approved in advance.
- `agent-modes`: MCP tools exist only in Code mode.
- `change-checkpoints`: the Undo bar also says that an MCP tool's effects are not undone.

## Impact

- `packages/protocol`: a new approval kind `mcp_call` with the server, tool, and argument text on the request and on the pending approval; `mcpRan` on the checkpoint view.
- `packages/core`: the protocol client over an abstract line transport (`McpClient`) and the tool wrapper for one server tool, tested with a fake transport.
- `apps/extension`: the settings schema and reader, the stdio transport (spawn without a shell, own process group, allow-listed environment), the host that starts servers and builds the tools, controller wiring, the notices, and the prompt paragraph.
- `apps/webview-ui`: the MCP lines on the approval card and the checkpoint note.
- Docs: `docs/architecture.md`, extension README (including a clear warning about what a server can do) and CHANGELOG.

## Out of scope

- HTTP, SSE, OAuth, and remote servers; the 2026-07-28 per-request revision; Windows.
- MCP resources, prompts, sampling, elicitation, roots, and tasks, and servers that ask the client for anything.
- Auto-approval of MCP calls, per-tool allow lists, and per-tool risk flags.
- Reacting to a server's tool-list-changed notification (the list is read when the server starts).
- Storing server credentials: values come from the user's own environment by name.
- Sub-agents using MCP tools, and the Mastra runtime.
