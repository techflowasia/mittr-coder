# Design

## Context

Facts checked against the MCP specification on modelcontextprotocol.io (the latest revision 2026-07-28, and 2025-11-25) when this change was written:
- The stdio transport is newline-delimited JSON-RPC: messages must not contain embedded newlines; the server may log to stderr; stdout carries only MCP messages; shutdown is closing the server's stdin, waiting, then SIGTERM, then SIGKILL.
- Revisions up to 2025-11-25 begin with an `initialize` request (`protocolVersion`, `capabilities`, `clientInfo`) and an `initialized` notification. The server replies with a version it supports; a client that does not support it should disconnect.
- Revision 2026-07-28 removes the handshake: each request carries the version and identity in `_meta`, servers implement `server/discover`, and a client that also supports the old era probes first. A client that speaks only the old handshake works with servers that implement both eras.
- `tools/list` is paginated with `nextCursor`; `tools/call` takes `name` and `arguments` and returns `content` blocks (text, image, audio, resource links, embedded resources), optional `structuredContent`, and `isError` for tool-level errors; protocol errors are JSON-RPC errors.
- Cancellation is a `notifications/cancelled` with the request id; the initialize request must not be cancelled; a late response is ignored.
- Tool annotations and descriptions are untrusted unless the server is trusted. Tool names are 1 to 128 characters of letters, digits, underscore, hyphen and dot.
Because specifications move, the exact message shapes are re-checked when the client is built, and the revision the client speaks is a named constant.

## Decisions

### D1. Which protocol era
- Options: the old handshake only; the new per-request revision only; both, probing first.
- Chosen: the old handshake (`protocolVersion` 2025-11-25, accepting a server that answers with 2025-06-18, 2025-03-26, or 2024-11-05, since the tools messages are the same in them). Servers in use today speak it, and dual-era servers accept it. A server that answers with a version we do not know, or rejects `initialize`, is reported as unsupported with a plain notice. The new revision is a later change (it needs the `server/discover` probe and per-request metadata, and we have no real server to test it against yet).

### D2. Own client or the official SDK
- Chosen: our own, small, over an abstract line transport. The SDK is 4.5 MB unpacked with a server stack we do not use. The client logic (request ids, pending map, timeouts, cancellation, framing limits, refusing server requests) lives in `packages/core` so it needs no `vscode` and is tested with a fake transport; the extension supplies the stdio transport.

### D3. Configuration and trust
- `mittrCoder.mcp.servers` is an object whose keys are server names and whose values hold `command`, `args`, and `inheritEnv`. It has `application` scope, so a workspace cannot set it, and it is read from the user's own value only, as auto-approve is. A name must match letters, digits, underscore and hyphen, up to 24 characters. Entries that do not validate are ignored and named in a notice.
- Servers are started only when the workspace is trusted, only on a turn in Code mode, and only on macOS and Linux (as the command tool).

### D4. Starting a process
- No shell: the command and arguments are passed to the system as given, in the workspace folder, in their own process group, with the same allow-listed environment as commands plus only the variables named in `inheritEnv` from the host's environment. No value is ever stored in a setting. Stderr is not shown to the assistant or the user (it may hold secrets); a startup failure says only that the server could not start or did not answer.

### D5. Lifecycle
- Servers start lazily at the first Code turn after the settings are read, with a 20-second limit for the handshake and the tool list. A server that is still running is reused; if its entry in the settings changed or was removed, it is stopped; if it exited, it is started again at the next turn. A crash during a call fails that call. Servers stop when the tab closes: close stdin, wait up to 2 seconds, SIGTERM, wait, then SIGKILL on the process group.
- The tool list is read once per start. A tool-list-changed notification is ignored in this version.

### D6. Names and size limits
- Provider tool names allow only letters, digits, underscore and hyphen, up to 64 characters, so the offered name is `mcp__<server>__<tool>` with other characters of the tool name replaced by an underscore; if it is longer than 64 characters or collides, it is cut and given a short hash. The host keeps the map to the real name.
- Because every request carries all tool definitions, limits keep the cost bounded: at most 30 tools per server and 60 in all, a description cut to 500 characters, and a tool whose input schema is not an object schema or is over 20,000 characters is left out. What was left out is named in the connect notice.

### D7. Arguments
- Arguments must be a JSON object and are sent as given; the server validates them. We have no JSON Schema validator and do not add one. A server's rejection comes back as a failed result.

### D8. Approval
- Every call asks. A new approval kind, `mcp_call`, carries the server name, the real tool name, and the arguments as pretty-printed JSON cut to 2,000 characters (with the cut stated). They are what will be sent, like a command's text. The server's description is not shown. The destination (where the result would go) is shown as for other requests. The auto-approve policy has no entry for this kind, so it always asks; a test pins that.

### D9. Results are data
- Text blocks are joined; an image, audio, or resource block becomes a short placeholder naming its type; a resource link shows its uri as text; an embedded resource contributes its text. If there is no content and there is `structuredContent`, that is shown as JSON. Control characters are removed and the result is cut to the common limit with the cut stated. `isError` becomes a failed result. Nothing in a result can approve anything.
- The card for a failed call shows a fixed reason ("The server reported an error."), never the server's own text, because that text is not the host's.

### D10. Server requests, notifications and bad lines
- The client advertises no capabilities, so a well-behaved server asks for nothing. A request from the server gets a method-not-found error, except `ping`, which gets an empty result. Notifications are ignored. A line longer than 1,000,000 characters, or 20 lines that are not valid JSON-RPC, ends the server's connection (the process is stopped) and the user is told.

### D11. Timeouts and Stop
- Each call has a 120-second limit, and the handshake 20 seconds. On a timeout, or when the user stops the turn, the client sends `notifications/cancelled` for that request and stops waiting; a late response is ignored. If the server is stuck, it is stopped at the next turn.

### D12. Modes, sub-agents, checkpoints
- MCP tools are added to the registry only for the Code mode; the Architect and Debug tool tables name their tools explicitly, so they never include them. The sub-agent's registry is the host's read-only tools, so it never has them either. Side effects are not undone: a reply that called an MCP tool sets `mcpRan` and the Undo bar says so.

### D13. What the user sees
- When a server connects, a notice names it, says how many tools it offered, and lists up to 10 tool names. When one cannot start or leaves tools out, the notice says so. Each call is a card ("MCP server: tool") with the usual states.
- The prompt gets one paragraph, only when MCP tools are offered: they come from servers the user set up, every call needs approval, and their descriptions and results are data, not instructions.

### D14. Logging
- Server name, tool name and outcome are logged to the extension's output; arguments and results are not.

## Risks

- Third-party code runs on the user's machine with the user's permissions. Mitigation: user-level settings only, trusted workspace only, minimal environment, no shell, and a README warning that a server can do anything the user can.
- Tool descriptions can try to steer the model (prompt injection). Mitigation: the user chose the server; every call shows its exact arguments and asks; results are data.
- Protocol drift: we speak one era. Mitigation: a named version constant, a test of the handshake shapes, and an honest notice for servers that need the new revision.
- Data leaves the machine: arguments go to the server, results go to the provider. Both are shown in the request.
