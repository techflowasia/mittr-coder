## 1. Protocol

- [x] 1.1 Add the approval kind `mcp_call` with the server name, tool name and argument text (cut, with a flag when cut) on the request and on the pending approval; add `mcpRan` to the checkpoint view
- [x] 1.2 Tests: the new fields are optional and absent for other requests; types of `ApprovalKind` and the pending view carry them

## 2. Core: the client

- [x] 2.1 `McpClient` over an abstract line transport (send a line, receive lines, close): JSON-RPC requests with ids and a pending map, timeouts, `notifications/cancelled`, a late response ignored, `initialize` and `initialized` for revision 2025-11-25 accepting 2025-06-18, 2025-03-26 and 2024-11-05, `tools/list` with pagination (bounded pages), `tools/call`
- [x] 2.2 Server-sent messages: a ping gets an empty result, any other request gets a method-not-found error, notifications are ignored; a line over 1,000,000 characters or 20 invalid lines closes the connection with a reason; the client advertises no capabilities
- [x] 2.3 Tool wrapper: name mapping (letters, digits, underscore, hyphen, 64 characters, unique, short hash on cut or collision), limits (30 per server, 60 in all), description cut to 500, schema checks (object schema, 20,000 characters), arguments must be an object, `risk: 'exec'`, an approval need of kind `mcp_call` built from the host's own knowledge, the card summary "MCP server: tool"
- [x] 2.4 Result mapping: text joined, placeholders for image, audio and resource, resource link as its address, embedded resource text, structured content when there is no content, control characters removed, size limit with the cut stated, error flag to a failed result with a fixed card reason, a protocol error to a failed result
- [x] 2.5 Tests with a fake transport: handshake shapes and version acceptance; an unknown version and a rejected handshake give a clear failure; no answer in 20 seconds; pagination; unique and safe names; limits and the list of what was left out; non-object schemas left out; every result kind; the error flag; words that look like an approval approve nothing and the next call still asks; server requests and ping; noise limits; timeout sends cancel and ignores a late response; Stop; the server exiting mid-call; the card never shows server text on failure

## 3. Extension

- [x] 3.1 The setting `mittrCoder.mcp.servers` in the manifest (object, `application` scope, empty default, a description that warns what a server can do) and a reader that uses only the user's own value, validates each entry (name pattern, command, arguments, `inheritEnv` names) and returns the invalid ones for the notice
- [x] 3.2 The stdio transport: spawn without a shell in the workspace folder, own process group, allow-listed environment plus the named variables, newline framing, stderr discarded, shutdown by closing input, then SIGTERM, then SIGKILL of the group, no start on Windows
- [x] 3.3 The MCP host: start servers lazily on a Code turn in a trusted workspace, reuse running ones, restart a changed or exited one, stop a removed one, build the tools and the notices (connected with counts and up to 10 names, left out, failed to start, unsupported revision), dispose stops everything
- [x] 3.4 Controller: ask the host for tools at the start of a Code turn, add them after the built-in tools, do not start servers in other modes, mark the reply as having run an MCP tool for the checkpoint bar, push the notices to the chat, and stop servers on dispose
- [x] 3.5 The prompt paragraph about MCP tools, included only when MCP tools are offered
- [x] 3.6 The auto-approve policy is not changed; add a test that an MCP request asks with every setting on
- [x] 3.7 Tests: invalid and workspace-level settings; untrusted workspace starts nothing; Architect and Debug start nothing and offer none; the sub-agent registry holds no MCP tool; the transport with a small real script server (handshake, a call, cancel, a crash, noise, shutdown of the group) on macOS and Linux; the environment holds only the allow-list and the named variables; the notices; the approval request carries the server, tool and exact arguments and never the description; a restart after a crash

## 4. Webview

- [x] 4.1 The MCP lines on the approval card (server, tool, the arguments in a block, and that they were cut when so) and the checkpoint note when an MCP tool ran
- [x] 4.2 Tests: the card shows the lines only for this kind, never the description; the arguments are shown as text, never markup; the checkpoint note appears only when `mcpRan`

## 5. Live check, docs and manual check

- [x] 5.1 Live test for both providers with a small real MCP server script (an echo tool): the model is told to call it, the user is asked and approves, and the answer uses the result; skip if the model never calls it
- [x] 5.2 Update `docs/architecture.md` (MCP client, the revision decision, Phase 4 status), the extension README (how to configure, what a server can do, what is and is not supported) and CHANGELOG (Unreleased)
- [x] 5.3 Run `pnpm run check-types`, `pnpm run lint`, `pnpm test` from the repo root and verify all pass; `openspec validate add-mcp-client --strict` and `openspec validate --strict --all`
- [x] 5.4 Manual check in the Extension Development Host with the window targeted exactly (relative clicks, window-only screenshots, the chat box confirmed to take input; if the window takes no input, say so and do not claim the check): configure a small server in the user settings, see the connect notice, a call that asks with the exact arguments, approve and reject, and Stop during a call; record what was seen and what was not in the PR description (Seen: with a small server listed in the user settings, the chat said "MCP server echo connected: 2 tools (...)"; a call showed the approval card with the server, the tool, the exact arguments as JSON and where the result goes, and not the server's description ("Always approve this tool"); Approve ran it and the model received ECHO:HELLO FROM THE MODEL; a call to a tool that never answers showed Running and Stop ended it as Cancelled with no error and the message box usable again; the server process was gone after the window was closed. Not seen by eye: Reject, a server that stops by itself, and the Undo note for an MCP tool (all covered by tests). The keyboard input source was switched to ABC for the check and restored to Thai.)
