# Mittr Coder — Architecture & MVP Plan

AI Coding Assistant Platform: Chat, Code Context, Tool Calling, Multi-Agent, Code Editing, multi-provider LLM.
Start with a working MVP (single agent in VS Code), then grow into agentic coding in the style of Cline / Roo Code.

Stack: TypeScript, VS Code Extension API, React + Vite (webview), Hono (local server), Mastra (later phase).

## 1. Design principles

1. **Core is host-agnostic.** `core` never imports `vscode`. Everything it needs from the outside world (files, terminal, approval UI) comes through interfaces. This is what lets the same agent run in VS Code, a CLI, or a web app.
2. **Ports and adapters.** `core` defines ports (`FileSystemPort`, `TerminalPort`, `ApprovalPort`, `EventSink`). Each host implements them.
3. **One event stream.** The agent emits typed events (message delta, tool call, approval request, error, done). UIs only render events and send commands. No UI holds agent state.
4. **Human in the loop by default.** Every write or command goes through `ApprovalPort`. Auto-approve is an explicit, per-tool setting.
5. **Provider-neutral.** Agent code talks to a `LLMProvider` interface, never to a vendor SDK.
6. **MVP first.** Phase 1 uses a hand-written agent loop. Mastra is introduced only when multi-agent and workflows need it, behind the same `AgentRuntime` interface.

## 2. Repository layout (pnpm workspace)

```
mittr-coder/
├─ packages/
│  ├─ core/            # agent loop, providers, tools, context, session (no vscode import)
│  ├─ protocol/        # shared message/event types + zod schemas (used by core, ui, server)
│  ├─ server/          # Hono app exposing core over HTTP/SSE (CLI + web + extension share it)
│  └─ cli/             # later: terminal host
├─ apps/
│  ├─ extension/       # VS Code host: adapters, commands, webview provider
│  └─ webview-ui/      # React + Vite chat UI, runs inside the webview
└─ docs/
```

The current root-level extension (`src/`, `esbuild.js`) moves into `apps/extension` when the workspace is introduced. Dependency direction is one-way:

```
webview-ui ─┐
extension ──┼─► protocol ◄── core ◄── server
cli ────────┘
```

`protocol` has no dependencies on other packages. `core` depends only on `protocol`.

## 3. Components

### 3.1 Core (`packages/core`)

| Module | Responsibility |
|---|---|
| `agent/` | `AgentRuntime` interface and the loop: build prompt → call LLM → run tool calls → feed results back → repeat until done, cancelled, or step limit hit |
| `providers/` | `LLMProvider` interface plus adapters (Anthropic, OpenAI-compatible, Ollama). Normalizes streaming, tool-call format, usage, errors |
| `tools/` | Tool registry. Each tool: name, zod input schema, `risk` level, `execute(input, ctx)` |
| `context/` | Builds the prompt context: open files, selection, diagnostics, `@file` mentions, workspace tree, token budgeting |
| `session/` | Conversation history, persistence interface, summarization when over budget |
| `ports/` | Host interfaces (below) |

Ports:

```ts
interface FileSystemPort {
  read(path: string): Promise<string>;
  list(dir: string): Promise<string[]>;
  search(query: string, glob?: string): Promise<SearchHit[]>;
  applyEdit(edit: FileEdit): Promise<void>;       // host decides how to show a diff
}
interface TerminalPort { run(cmd: string, opts?: RunOpts): Promise<RunResult>; }
interface ApprovalPort { request(req: ApprovalRequest): Promise<"approve" | "reject">; }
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

| Tool | Risk | Notes |
|---|---|---|
| `read_file` | read | Size-capped, line ranges |
| `list_files` | read | Respects `.gitignore` |
| `search_files` | read | Ripgrep-style |
| `edit_file` | write | Search/replace blocks, not whole-file rewrites; shown as a diff and approved before applying |
| `write_file` | write | New files only |
| `run_command` | exec | Always requires approval; timeout; output truncated |
| `ask_user` | none | Agent asks a clarifying question |

Later: `diagnostics` (read LSP errors), `git_*`, MCP client tools, browser.

### 3.3 Code editing

Edits are expressed as **search/replace blocks** (exact match required, fail loudly on mismatch) rather than full-file output. This keeps diffs small, cheap, and reviewable. The VS Code adapter applies them through `WorkspaceEdit` and shows a diff editor for approval, so undo works natively.

### 3.4 Extension host (`apps/extension`)

- `ChatPanel` — the single **Mittr Code** editor tab (a `WebviewPanel` opened beside the editor). Opening again reveals it; closing it ends the conversation and aborts a running reply.
- `ChatController` — owns the conversation, the running turn, and what the UI shows. It is written against small ports (`PanelPort`, `SecretsPort`, `SettingsPort`, `EditorPort`) and never imports `vscode`, so it is tested with fakes. The webview is only a view: on load it sends `ready` and the host replies with a `snapshot`; live text arrives as `event` messages and the host re-sends `state` at each boundary.
- Provider switching — the controller builds the provider for each turn from settings and the stored key, and seeds a new `ChatSession` from the history (`initialMessages`), so provider or model can change between turns without losing the conversation.
- Context — the active file or selection is attached as removable chips, composed after the user's words inside labeled `<reference>` blocks that tell the model they are data, not instructions. Cap: 20,000 characters; secret-looking files, files outside the workspace, untitled and binary documents are never attached.
- Secrets — API keys in `ExtensionContext.secrets` (`mittr-coder.apiKey.<provider>`), set through masked prompts. The webview only learns whether a key exists; errors are redacted before display or logging.
- Commands — `mittr-coder.openChat`, `mittr-coder.setApiKey`, `mittr-coder.clearApiKey`. Settings — `mittrCoder.provider`, `mittrCoder.model`, `mittrCoder.anthropic.baseUrl`, `mittrCoder.openaiCompatible.baseUrl`.
- Later phases add the file/terminal/approval adapters and commands such as explain/fix/refactor selection.

### 3.5 Webview UI (`apps/webview-ui`)

React + Vite, built to fixed file names (`index.js`, `index.css`) in `apps/extension/dist/webview` and loaded under a strict CSP (`default-src 'none'`, scripts and styles only from the extension, no inline script). Model output is rendered with `react-markdown` without raw HTML. State is derived from host messages. Screens now: chat with streaming, code blocks with copy, context chips, setup banner, provider/model picker. Planned: tool-call cards with approve/reject, diff preview, auto-approve settings, history.

The UI talks only via `postMessage` using the `protocol` types (`WebviewToHost`, `HostToWebview`; inbound messages are validated by `parseWebviewMessage`), so the same UI can later talk to `server` over SSE. The guards are hand-written for now; revisit zod when the message set grows in Phase 2.

### 3.6 Server (`packages/server`, Hono)

Wraps `core` behind HTTP:

- `POST /sessions`, `POST /sessions/:id/messages`
- `GET /sessions/:id/events` (SSE)
- `POST /approvals/:id`

In the MVP the extension can call `core` directly in-process, so the server is **not on the critical path**. It exists so CLI and web hosts reuse the same contract. It binds to `127.0.0.1` only, with a per-launch token.

## 4. Data flow (one user turn)

```
User types in webview
  → webview posts {type: "user_message"} to extension
  → extension calls runtime.send(sessionId, message)
  → core: ContextBuilder gathers editor context → LLMProvider.stream
  → deltas  → EventSink → webview renders live
  → tool_call(edit_file) → ApprovalPort → diff shown → user approves
  → FileSystemPort.applyEdit → tool_result back into history
  → loop until the model stops calling tools → "done" event
```

Cancellation: webview "Stop" → `AbortSignal` propagates to the provider stream and running tools.

## 5. Multi-agent (Phase 3+)

Introduce through `AgentRuntime` so the host does not change:

- **Modes/roles** first (Code, Architect, Debug) — same loop, different system prompt and allowed-tool set. Cheap and delivers most of the value.
- **Sub-agents** — an orchestrator spawns child runs with their own context and a restricted tool set, and receives only a summary back.
- **Mastra** — adopt for workflows, memory, and agent networks once roles outgrow a hand-written loop. Wrap it as another `AgentRuntime` implementation; `core` tools are exposed to it as Mastra tools. Verify Mastra's API and version at adoption time before committing to it.

## 6. Security & safety

- Tool paths are resolved against the workspace root; reject `..` escapes and paths outside the workspace.
- `run_command` and writes require approval unless explicitly auto-approved per tool; show the exact command.
- Secrets live in VS Code SecretStorage; redacted from logs and never sent to the webview.
- Webview: strict CSP, no remote scripts, `localResourceRoots` limited to the built UI.
- Respect `.gitignore` and a user-defined ignore list (e.g. `.env`) when building context.
- Step limit and token/cost limit per run; user-visible usage.
- Prompt injection: file contents and command output are untrusted data; they never auto-approve actions.

## 7. Testing strategy

- `core`: unit tests with a fake `LLMProvider` (scripted chunks) and in-memory ports. This covers the loop, tool errors, cancellation, and approval rejection with no network.
- Tools: tests against a temp directory, including edit mismatch and path-escape cases.
- Providers: recorded-response tests for stream and tool-call normalization.
- Extension: `@vscode/test-cli` integration tests (already set up) for activation, commands, and adapters.
- UI: component tests with Vitest + Testing Library.

## 8. Phases

| Phase | Goal | Done when |
|---|---|---|
| **0 — Foundation** | pnpm workspace, `protocol`, `core` skeleton, move extension to `apps/extension` | Existing tests still pass; `core` builds without `vscode` |
| **1 — MVP chat** | Webview chat with streaming, one provider (Anthropic) and an OpenAI-compatible one, API key via SecretStorage, selection/active-file context | You can chat about the open file in VS Code. **Status:** done. Core and chat UI implemented and manually checked in the Extension Development Host; specs synced to `openspec/specs/` |
| **2 — Tools & editing** | Tool registry, read/search tools, `edit_file` with diff + approval, `run_command` with approval, step limit, cancel | The agent completes "fix this failing test" with approved edits |
| **3 — Agentic** | Modes (Code/Architect/Debug), context condensing, history persistence, `@file` mentions, diagnostics tool | Multi-step tasks run reliably across a long session |
| **4 — Multi-agent & MCP** | Sub-agents, Mastra runtime, MCP client, checkpoints/rollback | Orchestrator delegates to sub-agents; MCP tools usable |
| **5 — Other hosts** | Hono server, CLI, web UI | Same `core` runs outside VS Code |

Phases 1–2 are the MVP: a working single-agent assistant with approved edits.

## 9. Open decisions

1. ~~**First provider**~~ — **Decided:** Anthropic and OpenAI-compatible (covers Ollama/OpenRouter) from day one, since the interface is the same. See [phase-1-chat-agent-core.md](phase-1-chat-agent-core.md).
2. ~~**Server in MVP**~~ — **Decided:** in-process core; Hono arrives in Phase 5 wrapping the same event stream.
3. **Distribution** — private `.vsix` via GitHub Releases, or Marketplace (needs `publisher`)?
4. **License** — none yet; needed before sharing outside the team.
5. **Name of packages** — `@mittr/*` scope assumed.
