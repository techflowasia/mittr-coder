# Mittr Coder — Architecture & MVP Plan

AI Coding Assistant Platform: Chat, Code Context, Tool Calling, Multi-Agent, Code Editing, multi-provider LLM.
Start with a working MVP (single agent in VS Code), then grow into agentic coding in the style of Cline / Roo Code.

Stack: TypeScript, VS Code Extension API, React + Vite (webview), Hono (local server), Mastra (later phase).

## 1. Design principles

1. **Core is host-agnostic.** `core` never imports `vscode`. Everything it needs from the outside world (files, terminal, approval UI) comes through interfaces. This is what lets the same agent run in VS Code, a CLI, or a web app.
2. **Ports and adapters.** `core` defines ports (`FileSystemPort`, `TerminalPort`, `ApprovalPort`, `EventSink`). Each host implements them.
3. **One event stream.** The agent emits typed events (message delta, tool call, approval request, error, done). UIs only render events and send commands. No UI holds agent state.
4. **Human in the loop by default.** Every write or command goes through `ApprovalPort`. Auto-approve is an explicit, opt-in setting in the user's own settings (never in a workspace), off by default.
5. **Provider-neutral.** Agent code talks to a `LLMProvider` interface, never to a vendor SDK.
6. **MVP first.** Phase 1 uses a hand-written agent loop. Mastra is introduced only when multi-agent and workflows need it, behind the same `AgentRuntime` interface.

## 2. Repository layout (pnpm workspace)

```
mittr-coder/
├─ packages/
│  ├─ core/            # agent loop, providers, tools, session (no vscode import); context builder planned
│  ├─ protocol/        # shared message/event types and hand-written validators (used by core, host, ui, server)
│  ├─ host/            # host logic with no editor: controller, modes, checkpoints, history, mentions, MCP host (src/);
│  │                   # Node adapters for files, commands, history, MCP (src/node/). Must not import vscode
│  ├─ server/          # local HTTP server (Hono): serves the controller's messages over an event stream; used by `mittr serve`
│  └─ cli/             # terminal host (`mittr`): config, trust, renderer, REPL and one-shot mode over packages/host
├─ apps/
│  ├─ extension/       # VS Code host: activation, webview panel, VS Code adapters (everything else comes from packages/host)
│  └─ webview-ui/      # React + Vite chat UI, runs inside the webview
└─ docs/
```

Dependency direction is one-way:

```
webview-ui ───────────────────────────► protocol
extension ─► host ─► core ─────────────► protocol
cli ─► host
cli ─► server ─► host
```

`protocol` has no dependencies on other packages. `core` depends only on `protocol`. `host` depends on `core` and `protocol`, and is layered inside: everything in `src/` outside `src/node/` uses only ports and the shared packages (no Node built-ins, no `vscode`), so a host that is not VS Code supplies its own adapters and reuses it all; `src/node/` holds the Node adapters and what any Node host shares: the user-level configuration file (`config.ts`, `files.ts`, `paths.ts`), keys from the environment (`env-secrets.ts`), the trusted-folders list (`trust.ts`), and `createNodeController`, which builds the controller from them for any panel (the CLI passes its terminal renderer; `mittr serve` passes the server's event stream). A test (`layering.test.ts`) and an ESLint rule keep this true. `extension` adds only what is VS Code specific.

## 3. Components

### 3.1 Core (`packages/core`)

| Module | Responsibility |
|---|---|
| `agent/` | `AgentRuntime` interface and the loop: build prompt → call LLM → run tool calls → feed results back → repeat until done, cancelled, or step limit hit. With a context window set, it first condenses the conversation when it passes 75% of the window (`condense.ts`: estimate, shorten old tool results, summarize earlier turns) |
| `providers/` | `LLMProvider` interface plus adapters (Anthropic, OpenAI-compatible, Ollama). Normalizes streaming, tool-call format, usage, errors |
| `tools/` | Tool registry. Each tool: name, description, JSON input schema, `risk` level, and `prepare(input)`, which validates the model's input by hand and returns a summary plus a `run` function. Also the path policy, glob and `.gitignore` matchers, the secret-file rule, and the read tools |
| `context/` | **Not built as a package:** the extension host builds the prompt context today (active file, selection, `@file` mentions, within a shared 20,000-character budget); diagnostics are a tool, and condensing lives in `condense.ts`. A workspace tree and a real token budget remain future work |
| `session/` | `ChatSession`: conversation history in memory and the call into the loop. Saving and restoring conversations is done by the extension host (see 3.4); when the loop condenses a conversation, the session adopts the condensed history |
| `ports/` | Host interfaces (below) |

Ports:

```ts
interface FileSystemPort {                         // paths are workspace-relative, with "/"
  read(path: string, o: { maxBytes: number }): Promise<{ text: string; binary: boolean; truncated: boolean }>;
  list(dir: string): Promise<{ name: string; isDirectory: boolean }[]>;   // ignored entries left out
  search(q: { query: string; glob?: string; limit: number; exclude(path: string): boolean; signal?: AbortSignal }):
    Promise<{ hits: SearchHit[]; moreExist: boolean; incomplete?: boolean }>;
  write(path: string, text: string, expect: string | null): Promise<void>;   // only if the file is still `expect` (null: must not exist yet), else throws `changed`
}
interface TerminalPort { run(cmd: string, opts: { cwd?: string; timeoutMs: number; signal: AbortSignal }): Promise<RunResult>; }   // RunResult: exitCode (null if killed), output, omitted, timedOut, cancelled
interface ApprovalPort { request(req: ApprovalRequest, signal: AbortSignal): Promise<"approve" | "reject">; }
interface QuestionPort { ask(q: UserQuestion, signal: AbortSignal): Promise<{ kind: "answer"; text: string } | { kind: "declined" }>; }
interface EventSink    { emit(event: AgentEvent): void; }
```

Provider interface (sketch):

```ts
interface LLMProvider {
  id: string;
  stream(req: ChatRequest, signal: AbortSignal): AsyncIterable<LLMChunk>;
}
```

### 3.2 Tools (MVP set)

| Tool | Risk | Status | Notes |
|---|---|---|---|
| `read_file` | read | **done** | Whole file or a line range; at most 100,000 characters per call, cut on a line boundary with a note on how to read on; open editors win over the disk (unsaved text); binary files are refused; a secret-looking name (`.env*`, keys, certificates) is read only after the user approves that exact call |
| `list_files` | read | **done** | One folder, folders first, at most 500 entries; honors `.gitignore` (root and nested) and hides `.git`; secret-looking names are listed (a name is not a secret) |
| `search_files` | read | **done** | Case-insensitive literal text (no regex), optional glob; at most 50 hits, lines cut at 200 characters; skips ignored, binary, large (over 1 MB) and secret-looking files; stops after 5,000 files and says so |
| `get_diagnostics` | read | **done** | The editor's own problems (errors and warnings from language extensions and linters) for one file or the whole workspace, unsaved text included; severity `error`, `warning` (default: errors and warnings), or `all`; at most 50 items, errors first, messages cut at 200 characters; files that look secret, files outside the workspace, and documents that are not files on disk are left out; no approval, the card never shows the result |
| `edit_file` | write | **done** | One search/replace block: the text to find must match exactly once (else it fails and the user is not asked); the user sees the exact diff and approves every call; files over 1,000,000 bytes, binary files, and secret-looking names are refused |
| `write_file` | write | **done** | New files only (never replaces one), up to 100,000 characters, missing folders created after approval; secret-looking names are refused |
| `run_command` | exec | **done** | One shell command in the workspace folder, approved by the user every time with the exact text shown; no input; 60 s default and 300 s at most; output kept to the last 30,000 characters and cleaned of control sequences; an allow-listed environment (no tokens); not offered on Windows; commands with empty text, over 2,000 characters, or holding control, invisible, or text-direction characters are refused before the user is asked |
| `ask_user` | none | **done** | The assistant asks a question (at most 500 characters, up to 5 suggestions of 80), the user answers in the chat or declines; an answer is cut at 2,000 characters; offered only when the host can ask |

Paths are relative to the first workspace folder; absolute paths, `..` escapes, and links that resolve outside the workspace are refused (the core checks the path text, the host adapter checks the real file system). Everything a tool returns is untrusted data and each result is capped at 120,000 characters. A secret-looking file is read only with the user's approval: the call declares that it needs it, the loop asks and waits, and a host that cannot ask refuses the call (it fails closed). See section 6.

Later: `git_*`, browser. (`diagnostics` and the MCP client tools are built.)

### 3.3 Code editing

Edits are expressed as **search/replace blocks** (exact match required, fail loudly on mismatch) rather than full-file output. This keeps diffs small, cheap, and reviewable. A call is checked against the real file **before** the user is asked (`review`), so an edit that cannot apply never becomes a question; the diff comes from the core (`makeDiff`) and is worked out from the file and the call, never from what the assistant said. The write carries the text the diff was made from (`write(path, text, expect)`) and is refused if the file moved since. A file open in an editor is changed through the editor (a `WorkspaceEdit` on the part that differs), so undo works and unsaved text is kept; the file is saved only if it had no unsaved changes. Other files are written to disk by the Node file system, which keeps the workspace boundary (links included) and refuses text that is not valid UTF-8. The diff is shown in the approval card; opening VS Code's own diff editor is a possible later step.

### 3.4 Host logic (`packages/host`) and the extension (`apps/extension`)

The items below are written against ports and live in `packages/host`; `apps/extension` supplies the VS Code adapters (`vscode-adapters.ts`), activation, the chat view and its HTML, and the waiting alert, and passes them in. A CLI or a server would pass its own.

- `ChatViewProvider` (`apps/extension/src/chat-view.ts`) — the chat as a **sidebar view**: a Secondary Side Bar container "Mittr Code" (icon `media/mittr.svg`; `media/icon.png` for the Extensions list) with one `webview` view, `mittrCoder.chat`. One `ChatController` is made the first time the view is shown and lives until the window ends; it talks to a `ForwardingPort`, which forwards to whichever view is attached now and drops messages while none is (the page posts `ready` when it loads and gets the current snapshot, so VS Code may hide, move or recreate the view without losing the conversation). The page is kept while hidden (`retainContextWhenHidden`), so scrolling and open lists survive switching sidebar views. "Mittr Code: Open Chat" runs the view's focus command; closing the sidebar only hides the view and does not cancel a running reply (Stop and New chat do). A waiting request shows as a number badge on the icon, and a notification offering to show the chat appears when the view is not visible. The page is the same React app as in the browser, so it is checked at 320 px and 400 px in the browser suite (no sideways scrolling). The container is contributed to the Secondary Side Bar (`viewsContainers.secondarySidebar`, VS Code 1.146+), so the chat sits beside other AI chats such as Claude Code; users can still drag it to the Primary Side Bar.
- `ChatController` — owns the conversation, the running turn, and what the UI shows. It is written against small ports (`PanelPort`, `SecretsPort`, `SettingsPort`, `EditorPort`) and never imports `vscode`, so it is tested with fakes. The webview is only a view: on load it sends `ready` and the host replies with a `snapshot`; live text arrives as `event` messages and the host re-sends `state` at each boundary.
- Provider switching — the controller builds the provider for each turn from settings and the stored key, and seeds a new `ChatSession` from the history (`initialMessages`), so provider or model can change between turns without losing the conversation.
- Context — the active file or selection is attached as removable chips, composed after the user's words inside labeled `<reference>` blocks that tell the model they are data, not instructions. Cap: 20,000 characters; secret-looking files, files outside the workspace, untitled and binary documents are never attached.
- Secrets — API keys in `ExtensionContext.secrets` (`mittr-coder.apiKey.<provider>`), set through masked prompts. The webview only learns whether a key exists; errors are redacted before display or logging.
- Approval — `PendingInteractions` (no `vscode`) holds the requests the assistant waits on, one open at a time in a queue. It is the only way to answer one: a response must be of the matching kind and name the request open right now, so stale, repeated, mismatched, and unprompted responses change nothing. The controller shows the open request as `PanelState.pending`, marks its call's card `waiting`, ends it on Stop, New chat, or closing the tab, and tells the panel how many are waiting; `ChatPanel` then puts a count in the tab title and, when the tab is behind, shows a notification with a Show button. Adapters report the host they send data to, which the card shows.
- Tools — the controller registers the three read tools, `ask_user`, and (when the host supplies them, which needs the approval path it provides itself) `edit_file` and `write_file` over `CurrentWorkspaceFileSystem`, which looks up the first workspace folder on every call (none open means every tool says so) and layers `OverlayFileSystem` on a `NodeFileSystem`: the overlay serves open editors (so unsaved text is visible) after the real file system has checked the path, and the Node file system enforces the workspace boundary through real paths, flags binary content, and applies `.gitignore` files. The host supplies the system prompt for tool use (the core adds none), and turns tool events into tool cards and a notice when the step limit is reached. Successful tool output is never sent to the UI.
- Commands — `mittr-coder.openChat`, `mittr-coder.setApiKey`, `mittr-coder.clearApiKey`. Settings — `mittrCoder.provider`, `mittrCoder.model`, `mittrCoder.anthropic.baseUrl`, `mittrCoder.openaiCompatible.baseUrl`, `mittrCoder.maxSteps` (default 25).
- Commands — `run_command` is given to the controller with the other change tools, only when the platform is not Windows. `CurrentWorkspaceTerminal` looks up the workspace root on each call and hands over to `NodeTerminal`, which runs `/bin/sh -c` as a child process in its own process group, with input closed and an environment built from an allow-list (`PATH`, `HOME`, `USER`, `LOGNAME`, `SHELL`, `LANG`, `TZ`, `TMPDIR`, `LC_*`, plus `TERM=dumb`, `NO_COLOR=1`, `CI=1`). Output of both streams is read in arrival order and only the last 1,000,000 characters are kept while it runs. A timeout, Stop, or the shell exiting while something it started still holds the output pipes stops the whole group (`SIGTERM`, then `SIGKILL` after two seconds), so a command never outlives its call. The approval request carries the command; `PendingInteractions` adds the folder and the destination of the output, which the tool does not know. A failed command's card shows how it ended (`ToolResult.reason`), never its output.
- Auto-approve — `AutoApprovePolicy` (no `vscode`) decides per request whether the user's own settings approve it in advance, and `AutoApprovingPort` sits in front of `PendingInteractions`: it answers `approve` itself for those requests (the controller marks the card `auto`) and passes the rest on, so the core loop is unchanged and still refuses what needs approval when there is no port. The settings (`mittrCoder.autoApprove.editFile`, `.createFile`, `.commands`) are declared with `application` scope and read only from the user's level (`inspect().globalValue`), so a workspace cannot turn them on; nothing is approved in advance in an untrusted workspace, for `secret_read`, for any kind not listed, while auto-approve is paused (the bar's "Ask me every time"), or after 20 automatic approvals for one message. A command is approved only when its whole text equals an entry, and only simple entries (letters, digits, spaces, `_ . / : = @ % + , -`) are kept. The bar and the card mark keep it visible.
- History — `ConversationStore` (no `vscode`) saves each conversation as `<id>.json` plus an `index.json` in `<storageUri>/conversations/` (the editor's per-workspace storage, outside the repository), through a small files port; `NodeFiles` implements it with atomic writes and only plain `<id>.json` names. The controller saves after every turn, before New chat, and on close, only when something changed, the setting `mittrCoder.history.enabled` is on, a folder is open, and the workspace is trusted. What is saved is made from the live conversation: the result of a `read_file` of a secret-looking name is replaced by a note, every other tool result is cut to 4,000 characters, running and waiting cards become cancelled, and the whole is trimmed to about 1,000,000 characters by dropping the oldest whole turns; at most 50 conversations are kept. Reading is untrusted: `parseConversation` checks version, id pattern (the id is a file name), sizes, roles, and that every tool call has its result; a bad file is skipped, and a lost index is rebuilt from the files. The list is host state (`PanelState.history`), so it survives hiding the chat view; opening is refused while a reply runs, keeps the user's provider and model, and tells the assistant nothing. Known limits: two windows on one workspace can drop an entry from the index (the file stays); the cut results lose the end of long outputs.
- Condensing — the host sets the context window from `mittrCoder.contextWindow` (default 100,000 tokens, minimum 4,000; the model name is free text, so the window cannot be known) and turns the core's `context_condensed` event into a notice. In the core, before every request the loop estimates the conversation (a quarter token per basic Latin character, one per other character such as Thai, plus the system prompt and tool descriptions). Over 75% of the window it replaces old tool results with a short note, oldest first and never the latest round, until it is at 50%; if it is still over 75% it asks the same provider and model, with no tools, for a summary of everything before the latest turn, and replaces those messages with the summary (a user message that says it is background data written by the assistant, not instructions, plus a fixed assistant acknowledgment so roles alternate). Results of reading secret-looking files are left out of what the summarizer sees. Above 100% after that, the turn ends with a plain "too long" message and nothing is sent. The condensed conversation becomes the session's history (so later turns and saved conversations use it); the chat's own messages are untouched. Known limits: the estimate is rough (a provider can still reject a request), a summary can lose detail or carry text derived from hostile tool output into a user-role message (it is labelled and the summarizer is told to leave instructions out), and a provider's "context too long" error is not yet retried.
- Mentions — typing `@` in the message box opens a picker (an accessible combobox in the `Composer`) fed by `mention_search` / `mention_results`: the host lists the workspace through `WorkspaceFileLister` (the editor's file search with `files.exclude`, `search.exclude`, `node_modules` and `.git` excluded, at most 2,000 files, cached for 5 seconds) and `rankPaths` ranks them (file-name prefix, name contains, path contains, loose match; secret-looking names and binary extensions are never offered; at most 8). Only a chosen file becomes a mention chip (`PanelState.mentions`, host state; typed `@text` attaches nothing). On send the host reads each chosen file through the same `FileSystemPort` the tools use (links that leave the workspace, binary content, and unsaved editor text are handled as for the tools), checks every path again, and attaches it as a `<reference>` block after the active context, within the shared 20,000-character budget (the file is cut on a line boundary and marked). At most 5 mentions; a refused or vanished file gets a notice and the rest still goes. Mentions are cleared after sending and by New chat.
- Modes — `PanelState.mode` (`code`, `architect`, `debug`) is host state, set only by the `set_mode` message and only while no reply runs; New chat resets it to Code and a saved conversation keeps it (an optional `mode` field, version unchanged; a missing or unknown value opens in Code). The limit is the tool registry: `packages/host/src/modes.ts` holds a table of allowed tool names per mode (Code: all; Architect: read tools, `get_diagnostics`, `ask_user`; Debug: those plus `run_command`) and the controller offers `filterTools(registry, mode)` on every turn, so a call to any other tool is an unknown tool in the core loop: it is never prepared, never asked about, and never run, and auto-approve cannot widen it. The system prompt is built per mode from sections, so it names only the tools the mode has and states the mode and what to do when a change is needed (describe it and suggest Code). `packages/core` has no concept of modes. History that holds calls to tools a later mode lacks is sent as it is; both providers accept it (live tests).
- MCP client — the user's own MCP servers (`mittrCoder.mcp.servers`, `application` scope, read from the user's value only; entries are `command`, `args` and `inheritEnv` names; invalid entries are ignored and named) are started as local processes and their tools offered in Code mode. `McpClient` (core, no `vscode`) speaks one revision over a line transport: the initialize handshake of 2025-11-25 (a server answering 2025-06-18, 2025-03-26 or 2024-11-05 is accepted, since the tools messages are the same), `tools/list` with pagination, `tools/call`, `notifications/cancelled`, a 120-second call limit and a 20-second handshake limit. It advertises no capabilities, refuses every request from a server except `ping`, ignores notifications, and stops a server that writes a line over 1,000,000 characters or 20 lines that are not MCP. The newest revision (2026-07-28, no handshake, `server/discover`) is not spoken yet: a server that supports only that is reported as needing a newer revision (checked against modelcontextprotocol.io when this was built). `StdioMcpTransport` (extension) runs the command without a shell, in its own process group, with the allow-listed environment plus only the variables named in `inheritEnv`, discards stderr, and ends the server by closing stdin, then SIGTERM, then SIGKILL of the group. `McpHost` starts servers lazily on a Code turn in a trusted workspace (macOS and Linux), reuses, restarts, or stops them as the settings change, retries a failed one after a minute, and tells the user what connected, what was left out, and what failed. Tools are named `mcp__<server>__<tool>` (letters, digits, underscore, hyphen, at most 64 characters, hashed on cut or collision), at most 30 per server and 60 in all, descriptions cut to 500 characters and marked as the server's, input schemas passed through (object schemas only, at most 20,000 characters). Every call asks: the new approval kind `mcp_call` carries the server, the real tool name and the exact arguments (cut at 2,000 characters, with the cut stated), never the server's description; there is no auto-approve for it. Results are data: text, placeholders for media, control characters removed, capped; the card for a failed call shows a fixed reason, never server text. MCP tools exist only in Code mode (the other modes name their tools one by one) and never reach a sub-agent. A reply that called one sets `mcpRan` and the Undo bar says it is not undone. Not built: HTTP, SSE, OAuth, the newest revision, Windows, resources, prompts, sampling, per-tool allow lists, reacting to tool-list changes.
- Sub-agents — `createDelegateTool` (core) runs `runChatTurn` again for a child: its own conversation (starting from only the task), the host's read-only registry as its only tools (read tools and `get_diagnostics`, so no write tool, command tool, `ask_user`, or `delegate`: depth 1 by construction), the same provider, model, approval port and signal, 10 steps, the same context window, and `SUB_AGENT_PROMPT`. The controller builds the tool each turn. Only the child's final text returns, as data (the child's messages are dropped, so history and condensing are unaffected); completed-without-text, error, and step limit are failed results with plain words (a provider's own error text is not passed on), and a cancel is cancelled. At most 5 delegations per user message. Only the child's `tool_call` events (with `parentCallId`) and `tool_result` events reach the parent's sink, so the chat shows the child's cards indented under the delegation and nothing else the child emits (a child `done` would end the parent's turn in the UI). The child's approvals go through the same port with `subAgent: true` set by the host (the request never shows the task, which is assistant-written text); secret reads still ask and are never auto-approved. `delegate` is in every mode's read group. A saved card keeps `parentCallId`, and one whose parent is not earlier in the file opens as an ordinary card. Not built: sub-agents that edit or run commands, parallel or nested ones, a separate model, token tracking.
- Checkpoints — `CheckpointStore` (`packages/host/src/checkpoints.ts`, no `vscode`) keeps, in memory only, what the assistant changed in each reply so the newest reply can be undone. The tools are given `store.wrap(files)`, a `RecordingFileSystem` that notes every successful `write(path, text, expect)`: `expect` is the text before (`null` for a new file) and `text` the text after, so no tool changes. A checkpoint is one reply (a file written twice is one entry; a file that ends as it began is dropped; a stopped or failed reply keeps its changes); the last 10 are kept within about 10 MB of text, the oldest dropped first, and a reply over the cap is reported as too large. Undo (`undo_changes`, only between replies, only for the newest checkpoint's id) writes each file back with the same expected-text check (`write(path, before, after)`, so open files go through the editor and can be redone) and deletes a created file only if its text is still what the assistant wrote; a file that no longer matches is left alone and named, the rest is still undone, and the checkpoint is used up either way. The delete is `remove(path, expect)` on `NodeFileSystem`/`OverlayFileSystem` behind a `RemovePort` that is not part of the core file port, so no tool can delete a file. `PanelState.checkpoint` carries paths and actions only. The next user message carries one host-written `<editor_note>` saying what was put back. New chat, opening a saved conversation, and disposal clear the store. Not undone: commands (the bar says so when one ran), empty folders a created file needed, and anything after the tab closes.
- Diagnostics — `get_diagnostics` is a core tool over `DiagnosticsPort`; `diagnosticsAdapter` reads `languages.getDiagnostics` and returns only files on disk inside the workspace, with workspace-relative paths and 1-based positions. The tool applies the policy (secret-looking files, severity, sorting, limits) so every host gets the same rules.
- Later phases add commands such as explain/fix/refactor selection.

### 3.5 Webview UI (`apps/webview-ui`)

React + Vite, built to fixed file names (`index.js`, `index.css`) in `apps/extension/dist/webview` and loaded under a strict CSP (`default-src 'none'`, scripts and styles only from the extension, no inline script). Model output is rendered with `react-markdown` without raw HTML. State is derived from host messages. Screens now: chat with streaming, code blocks with copy, context chips, setup banner, provider/model picker, tool cards (running, waiting, done, failed, refused, declined, cancelled), a neutral notice when a turn stops early, and the approval and question cards (Reject first and focused, message box off while one is open). Planned: diff preview, auto-approve settings, history.

The UI talks only via `postMessage` using the `protocol` types (`WebviewToHost`, `HostToWebview`; inbound messages are validated by `parseWebviewMessage`), so the same UI can later talk to `server` over SSE. The guards are hand-written for now; revisit zod when the message set grows in Phase 2.

### 3.5a Command-line host (`packages/cli`)

`mittr` (macOS and Linux) drives the same `ChatController` as the extension, in a terminal: an interactive session (a line prompt with slash commands) or one shot (`mittr -p "prompt"`). The terminal sends the same messages the webview sends and a `Renderer` (the controller's `PanelPort`) prints what comes back. The renderer prints each thing once: the assistant's words as they stream, each tool call when it starts and ends (a sub-agent's indented), and every notice, error and request when it first appears in a state; opening a saved conversation prints its transcript. The files:

- `config.ts`, `env-secrets.ts`, `trust.ts` (in `packages/host/src/node`, shared with the next hosts) — settings come from one user-level file (`~/.config/mittr/config.json`) that the CLI only reads, through the same validators the extension uses (an `inspect`-shaped shim); a file that is not a regular file owned by the user or that others can write is refused. API keys come only from environment variables (`ANTHROPIC_API_KEY`; `OPENAI_API_KEY` or the variable named by `openaiCompatible.apiKeyEnv`), never stored. A folder is trusted when its real path is in `trusted.json` (a first-run question, or `--trust` for one run); in an untrusted folder auto-approve, MCP servers and saved history are off, as in the extension.
- `sanitize.ts` — terminal safety: `stripControl` (and a streaming version that holds back a half-arrived escape sequence) removes escape sequences, control characters and direction overrides from everything the model, a file, a tool result or a server can influence; `visible` shows unprintable characters as `\uXXXX` in approvals and questions so nothing a user approves is hidden.
- `repl.ts`, `lines.ts` — the prompts and commands. An approval shows the same details as the editor's card and asks `Approve? [y/N]` (only a typed y or yes approves; Enter, anything else, end of input, or Ctrl-C rejects); a question takes a number, text, or an empty line to decline. Commands: `/help /new /mode /model /add /drop /undo /history /open /stop /quit` (`//` sends a slash). Ctrl-C stops a running reply; at an idle prompt a second Ctrl-C leaves (exit 130).
- `run.ts`, `session.ts` — wiring and lifecycle (`session.ts` is a thin wrapper that gives `createNodeController` the terminal's renderer as its panel): no editor (no active-file chip; `/add` attaches explicit files, which the host re-checks), the overlay file system with no buffers, checkpoints for `/undo`, saved conversations under `$XDG_STATE_HOME/mittr/<hash of the folder>/` (owner-only), MCP servers over stdio. On exit and on SIGINT, SIGTERM and SIGHUP the reply is stopped, the conversation saved and every MCP server stopped.
- One shot: the reply text on standard output and everything else on standard error; exit 0 when the reply completed, 1 on an error or an unfinished reply, 2 for bad usage, 130 after Ctrl-C. With no terminal, a request for approval is rejected (only the user's own auto-approve settings in a trusted folder approve anything); `-p -` reads the prompt from standard input.

Host differences: the prompt names only offered tools (`systemPromptFor(mode, { diagnostics: false })`, and the sub-agent prompt too), because there is no editor to report problems. Not built: Windows, a full-screen UI, inline `@` completion (`/add` takes part of a name, see below), diagnostics, a keychain, publishing the package.

### 3.6 Server (`packages/server`, Hono)

A local HTTP server that puts one `ChatController` behind a browser. It is a library (`startServer`); `mittr serve` runs it. It carries the same messages the editor's webview uses: the strictly validated `WebviewToHost` messages come in, and `snapshot`, `state` and `event` messages go out.

- `GET /api/events` (token) — a `text/event-stream`: one `data:` line of JSON per controller message, a comment every 15 seconds, a fresh snapshot sent on connect. At most 5 streams; a stream that cannot keep up (more than 1,000 waiting messages) is dropped.
- `POST /api/message` (token) — one message, `application/json`, at most 256 KiB, checked by `parseWebviewMessage`; answered 202 at once (the reply arrives on the stream). Errors are logged without the body.
- `GET /`, `/index.html`, `/index.js`, `/index.css` — a fixed allow-list of static files (no token, no path built from the request); with no web page installed, `/` is a small built-in page.

Security model (a local server is reachable from any web page, so the network alone is not trusted):

- It listens on `127.0.0.1` only; there is no option for another address.
- A random token is made at each start, held in memory, and printed once in the URL **fragment** (`http://127.0.0.1:PORT/#token=…`), which a browser never sends in a request or a Referer. The API wants it as `Authorization: Bearer`, compared in constant time; ten wrong tokens in a minute lock the API for a minute (429), even for the right token.
- Every request must have `Host` exactly `127.0.0.1:PORT` or `localhost:PORT` (so a DNS-rebound name is refused), an `Origin` (if any) of the same, and `Sec-Fetch-Site` (if any) `same-origin` or `none`; otherwise 403. There is no CORS and no preflight (OPTIONS is 405).
- Every response is `no-store`, `nosniff`, `Cross-Origin-Resource-Policy: same-origin`, with no referrer and no framing; pages carry a content security policy (`default-src 'none'`, scripts and styles from itself only, `connect-src 'self'`).
- One session per process; the folder trust rules are the CLI's (an untrusted folder has no auto-approve, MCP servers or saved history). No key, token or message body is logged.
- On SIGINT, SIGTERM or SIGHUP the listener and streams are closed, then the reply is stopped, the conversation saved and every MCP server stopped.

Not built: more than one session, accounts, TLS, a remote address.

#### File search for Node hosts

`FileSystemLister` (`packages/host/src/file-lister.ts`, ports layer: it uses only the file system port) is the `FileListPort` that `createNodeController` passes to the controller, so the terminal and the server answer `mention_search` with the workspace's real files. It walks the port breadth first, so it inherits the read tools' rules (inside the folder, real paths, `.gitignore`), skips `node_modules` and `.git`, stops at 2,000 files, 2,000 folders, depth 12 or about 2 seconds (marking the list incomplete), skips a folder it cannot enter, and reuses a finished list for 5 seconds. The ranking, the checks and the limit of 5 mentions are the controller's, unchanged. In the terminal `/add TEXT` asks that search: an exact path or a single match is attached, several are listed numbered (`/add N` picks one, the list is dropped by a new list, `/new` or a message), none says so (with a very large folder the text is still handed to the host as a path), and every path shown is cleaned for the terminal.

#### The installable command (`packages/cli/scripts`)

`pnpm run package:cli` builds the libraries and the page, then `scripts/pack.js` bundles the compiled entry with esbuild into one file (`bin/mittr.js`, about 0.5 MB, no runtime dependencies), copies the page into `web/` beside `bin/` (so the server's `__dirname/../web` lookup is the same as in the repository), writes a package description with no dependencies and no scripts (`name: mittr`, `engines.node: >=22`, `private`, `UNLICENSED`), and runs `npm pack`. `src/package-check.ts` rejects any tarball with a file outside `package.json`, `README.md`, `bin/mittr.js` and `web/*`, or with a key that could run or fetch at install. The version is the extension's, enforced by a test. `scripts/smoke.js` installs the tarball into an empty folder and runs the installed command with the current Node (version, help, `mittr serve`: page and files, 401 without the token, clean stop); CI runs it on Node 24 and then Node 22. The end-to-end tests can be pointed at the bundle with `MITTR_BIN`. Nothing is published or uploaded.

#### Web page (`apps/webview-ui`, `src/web`)

The same React app, with a browser host instead of the editor's. `HostApi` now says what the host supports (`features`: attachments, mentions, editor setup); the editor host sets all true and the web host sets only `mentions` (the `@` picker works there, see the file lister below), so the app hides the attach chips and shows words instead of buttons in the setup banner (it names the provider's key or the setting and says it is set where `mittr serve` runs, then restart).

- `web-host.ts` — reads the token from `#token=`, removes the fragment at once (`history.replaceState`), keeps the token in a closure, sends it as a Bearer header. The stream is read with `fetch` (so the header can be sent), every `data:` line goes to the app as a `message` event, a bad line is dropped. The stream is opened again after it ends, after 1, 2, 4, 8 and then every 10 seconds; the server's snapshot on connect replaces the app's state. 401 (token) and 429 (locked or five pages open) stop retrying and show a page of their own. A message is never queued: while not connected the page is a disabled `fieldset` (a typed draft stays in the box) and `post` does nothing. Only the unsent draft is kept, in `sessionStorage` (memory if blocked); no token, key or conversation is stored.
- `ConnectionGate.tsx` — the notice, the disabled state and the refusal pages around the app.
- `web-theme.css` — the app's colors come from `--vscode-*` variables; the web theme defines them for light and dark from `prefers-color-scheme`, and a test fails if the app uses a variable it does not define.
- Build: `vite.web.config.ts` writes `index.html`, `index.js`, `index.css` (fixed names, no inline script or style) into the git-ignored `packages/server/web`; `pnpm run build:ui` builds it after the editor bundle, and the bundle check also runs on it. `mittr serve` serves that folder when it exists and says on standard error when it does not. The page is checked in headless Chrome by `packages/cli/src/test/browser.e2e.test.ts` (`playwright-core` driving the installed Chrome against `mittr serve` with a fake provider: it loads under the real content policy with no outside request, the token leaves the address, a reply streams, an edit is made only after Approve is clicked, the `@` picker, the refusal and replaced-server pages, draft-only storage, and light/dark). Not covered: other browsers, visual design. A plain reload has no token any more, so the page tells the user to open the printed address again.

## 4. Data flow (one user turn)

```
User types in webview
  → webview posts {type: "user_message"} to extension
  → extension calls runtime.send(sessionId, message)
  → core: ContextBuilder gathers editor context → LLMProvider.stream
  → deltas  → EventSink → webview renders live
  → tool_call(read_file | list_files | search_files)     [done: runs at once, no approval]
      → tool runs → tool_result goes back into the history, the card updates
  → tool_call(read_file on a secret-looking name)         [done]
      → card "waiting" + approval card → user approves or rejects (Stop cancels)
      → approve: the file is read; reject: the assistant is told, nothing is read
  → tool_call(ask_user) → question card → the answer (or "declined") goes back  [done]
  → tool_call(edit_file | write_file)                                     [done]
      → review: read the real file, check the match, work out the diff (a failure ends the call, no question)
      → approval card with the diff (Reject focused) → user approves or rejects
      → approve: FileSystemPort.write(path, text, expect) → result with counts only back into history
  → tool_call(run_command)                                                 [done]
      → validate the text (blank, length, hidden characters) and the limit; a failure ends the call, no question
      → approval card with the exact command, folder, limit, destination of the output (Reject focused)
      → approve: TerminalPort.run → exit code + cleaned output tail back into history (never onto the card)
  → loop (one request per step) until the model stops calling tools, the step limit is hit,
    the user cancels, or the provider fails → exactly one "done" event
```

Tool calls in one assistant message run one at a time, in order. A tool failure goes back to the model as a failed result. The step limit (`mittrCoder.maxSteps`, default 25) counts requests to the provider per user message; the tools of the last allowed step still run, then the turn ends with `done: step_limit`.

Cancellation: webview "Stop" → `AbortSignal` propagates to the provider stream and the running tool. Every tool call without a result gets a "Cancelled." result so the stored history stays valid for the provider on the next message; steps that already completed stay in the history.

## 5. Multi-agent (Phase 3+)

Introduce through `AgentRuntime` so the host does not change:

- **Modes/roles** first (Code, Architect, Debug) — same loop, different system prompt and allowed-tool set. Cheap and delivers most of the value. Built in Phase 3 (`add-modes`); see the Modes bullet in section 3.
- **Sub-agents** — an orchestrator spawns child runs with their own context and a restricted tool set, and receives only a summary back. First step built in Phase 4 (`add-sub-agents`): a read-only research sub-agent; see the Sub-agents bullet in section 3.
- **Mastra** — adopt for workflows, memory, and agent networks once roles outgrow a hand-written loop. Wrap it as another `AgentRuntime` implementation; `core` tools are exposed to it as Mastra tools. Verify Mastra's API and version at adoption time before committing to it.

## 6. Security & safety

- Tool paths are resolved against the workspace root; reject `..` escapes and paths outside the workspace.
- `run_command` and writes require approval unless explicitly auto-approved per tool; show the exact command. Done for commands: every `run_command` call asks (no auto-approve yet), shows the full command as plain text, refuses commands that could be drawn differently from how they run, runs without the editor's secrets in its environment (an allow-list, so tokens are never visible to it), has a time limit, a process-group kill, and capped output that is data and never approves anything. Known limits: a command the user approves can read any file the user can (its output goes to the provider, which the card says), and a script the assistant wrote and the user approved can do whatever it holds. Done for writes: `edit_file` and `write_file` ask every time (no auto-approve yet), show the exact diff, refuse secret-looking names without asking, and write nothing if the file changed after the diff was shown (a small window remains inside the adapter for files on disk).
- Secrets live in VS Code SecretStorage; redacted from logs and never sent to the webview.
- Webview: strict CSP, no remote scripts, `localResourceRoots` limited to the built UI.
- Respect `.gitignore` and a user-defined ignore list (e.g. `.env`) when building context. Done for the read tools: `.gitignore` files are honored, and a secret-looking file is read only after the user approves that call (each time, no "remember"; listing and searching never reveal its content). A user-defined ignore list is not built yet.
- Approval is a card in the chat: Reject is first and holds the focus, the message box is disabled while a request is open, the details (path, provider and host the text would go to) come from the host and never from text the assistant wrote, and only a validated response naming the open request can answer. Text in files, tool results, or the assistant's own messages can never approve anything. With no way to ask, a call that needs approval does not run. The assistant is told never to ask the user for secrets; an answer the user types to `ask_user` is sent to the model, which the card says.
- Step limit and token/cost limit per run; user-visible usage.
- Auto-approve is the one way a call runs without being shown first, so it is off by default, user-level only, off in untrusted workspaces, never for secret reads, limited to 20 per message, exact-match for commands, and always visible and pausable. Known risk: with edits and a command that runs project code (such as `npm test`) both approved in advance, the assistant can edit code and run it with no one looking; only a sandbox would prevent that, so the settings' descriptions and the README say it.
- Prompt injection: file contents and command output are untrusted data; they never auto-approve actions. Nothing a tool or a file says can change the auto-approve settings: they are not in the workspace and no tool reaches them.

## 7. Testing strategy

- `core`: unit tests with a fake `LLMProvider` (scripted chunks) and in-memory ports. This covers the loop, tool errors, cancellation, and approval rejection with no network.
- Tools: tests with an in-memory file system and fake approval and terminal ports (edit mismatch, path escapes, secret-looking names, hidden characters in commands); the Node file system and terminal adapters are tested against a temp directory and real child processes (timeouts, Stop, environment, output limits).
- Providers: recorded-response tests for stream and tool-call normalization.
- Extension: `@vscode/test-cli` integration tests (already set up) for activation, commands, and adapters.
- UI: component tests with Vitest + Testing Library.
- Live: opt-in tests against real providers (`MITTR_LIVE=1`, `MITTR_PROVIDER`) that run the Phase 2 exit scenario and the approval paths; the API keys come from the environment and never from files in the repo.
- Manual: each change's last task is a check in a real VS Code window, with what could not be seen recorded in that change's `tasks.md`.

## 8. Phases

| Phase | Goal | Done when |
|---|---|---|
| **0 — Foundation** | pnpm workspace, `protocol`, `core` skeleton, move extension to `apps/extension` | Existing tests still pass; `core` builds without `vscode` |
| **1 — MVP chat** | Webview chat with streaming, one provider (Anthropic) and an OpenAI-compatible one, API key via SecretStorage, selection/active-file context | You can chat about the open file in VS Code. **Status:** done. Core and chat UI implemented and manually checked in the Extension Development Host; specs synced to `openspec/specs/` |
| **2 — Tools & editing** | Tool registry, read/search tools, `edit_file`/`write_file` with diff + approval, `run_command` with approval, step limit, cancel | The agent completes "fix this failing test" with approved edits. **Status:** done, five changes merged and archived; specs synced to `openspec/specs/`. Tool-call plumbing for both providers, the agent loop with step limit and cancellation, the read tools; the approval flow, asking before reading a secret-looking file, and `ask_user`; `edit_file` and `write_file` with diffs; `run_command` for macOS and Linux; opt-in auto-approve settings. A live test with each provider runs the exit scenario (a failing test the assistant finds, fixes with approved edits, and confirms by running it). Summary, safeguards, known limits: [phase-2-tools-and-editing.md](phase-2-tools-and-editing.md) |
| **3 — Agentic** | Modes (Code/Architect/Debug), context condensing, history persistence, `@file` mentions, diagnostics tool | Multi-step tasks run reliably across a long session. **Status:** done, four changes merged and archived; summary, safeguards, known limits: [phase-3-agentic.md](phase-3-agentic.md). The changes: `add-history-persistence` (done: conversations are saved per workspace and can be opened again), `add-context-condensing` (done: a long conversation is shortened and summarized before it overflows, and the user is told), `add-mentions-and-diagnostics` (done: `@file` mentions and the `get_diagnostics` tool), `add-modes` (done: Code, Architect and Debug modes enforced by the tool set) |
| **4 — Multi-agent & MCP** | Sub-agents, MCP client, checkpoints/rollback (Mastra runtime deferred until a loop limitation needs it) | Orchestrator delegates to sub-agents; MCP tools usable. **Status:** done, three changes merged and archived: `add-checkpoints` (the newest reply's file changes can be undone), `add-sub-agents` (a read-only sub-agent returns a summary), `add-mcp-client` (the user's stdio MCP servers, every call asked). The Mastra runtime was not adopted. Summary, safeguards, known limits: [phase-4-multi-agent-and-mcp.md](phase-4-multi-agent-and-mcp.md) |
| **5 — Other hosts** | Host package, CLI, Hono server, web UI | Same `core` runs outside VS Code. **Status:** done, five changes merged and archived: `extract-host-package` (the editor-free host logic is in `packages/host`), `add-cli` (the `mittr` terminal host, see 3.5a), `extract-node-session` (the shared Node layer), `add-server` (the local server and `mittr serve`, see 3.6), `add-web-ui` (the browser page, see 3.6). Summary, safeguards, known limits: [phase-5-other-hosts.md](phase-5-other-hosts.md) |

Phases 1–2 are the MVP, and they are complete: a single-agent assistant that reads the project, edits files, and runs commands with the user's approval (see [phase-2-tools-and-editing.md](phase-2-tools-and-editing.md)). Phase 3 (agentic: history, condensing, mentions and diagnostics, modes) and Phase 4 (checkpoints, sub-agents, MCP client) are complete too; see [phase-3-agentic.md](phase-3-agentic.md) and [phase-4-multi-agent-and-mcp.md](phase-4-multi-agent-and-mcp.md). Phase 5 (other hosts: a CLI, a local server and a web page) is complete too; see [phase-5-other-hosts.md](phase-5-other-hosts.md).

## 9. Open decisions

1. ~~**First provider**~~ — **Decided:** Anthropic and OpenAI-compatible (covers Ollama/OpenRouter) from day one, since the interface is the same. See [phase-1-chat-agent-core.md](phase-1-chat-agent-core.md).
2. ~~**Server in MVP**~~ — **Decided:** in-process core; Hono arrives in Phase 5 wrapping the same event stream.
3. **Distribution** — private `.vsix` via GitHub Releases, or Marketplace (needs `publisher`)?
4. **License** — none yet; needed before sharing outside the team.
5. **Name of packages** — `@mittr/*` scope assumed.
