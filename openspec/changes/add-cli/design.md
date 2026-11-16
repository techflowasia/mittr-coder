# Design

## Context

`ChatController` (in `@mittr/host`) takes ports and the same messages the webview sends, and pushes `snapshot`, `state` and `event` messages to a `PanelPort`. It already handles providers, modes, approvals, questions, undo, history, mentions, condensing, MCP and sub-agents. A CLI therefore supplies adapters and a renderer. Reused as they are: `NodeFileSystem` through `CurrentWorkspaceFileSystem`, `NodeTerminal`, `NodeFiles` with `ConversationStore`, `StdioMcpTransport` with `McpHost`, `readAutoApproveSettings`, `readMcpConfig`, `KeyStore`.

## Decisions

### D1. Package and layout
- A new private package `packages/cli` that may use Node. It depends on `@mittr/host`, `@mittr/core` and `@mittr/protocol`, and nothing else (the argument parser and the REPL are small enough to write). Files: `bin` (shebang entry), `args`, `config`, `env-secrets`, `trust`, `session` (builds the controller with its ports), `sanitize`, `render`, `repl`, `oneshot`.
- The `bin` is `mittr`; it is built with `tsc` to `dist` and run with `node packages/cli/dist/bin.js` or `pnpm --filter @mittr/cli exec mittr`. It is not published.

### D2. Arguments
- `mittr [options]` for the interactive session, `mittr -p "prompt"` (or `-p -` to read the prompt from standard input) for one shot. Options: `--mode code|architect|debug`, `--provider`, `--model`, `--trust`, `--no-color`, `--help`, `--version`. An unknown option or a bad value prints usage to stderr and exits 2. The workspace folder is the current directory.

### D3. Configuration
- `$XDG_CONFIG_HOME/mittr/config.json` or `~/.config/mittr/config.json`. JSON with the keys the extension's settings have (`provider`, `model`, `anthropic.baseUrl`, `openaiCompatible.baseUrl`, `maxSteps`, `contextWindow`, `history.enabled`, `autoApprove.*`, `mcp.servers`) plus `openaiCompatible.apiKeyEnv`. It is read through a small `inspect`-shaped shim so the existing validators (`readAutoApproveSettings`, `readMcpConfig`, `SettingsPort` reads) apply unchanged, and invalid entries are reported as they are in the extension. A missing file means defaults. A value of the wrong type is treated as unset.
- The file can turn on auto-approve and start programs (MCP), so it is trusted only if it is a regular file owned by the current user that no one else can write; otherwise the CLI refuses to start and says how to fix it. The CLI never writes it.
- Flags override the file for one run (`--provider`, `--model`).

### D4. Keys
- A read-only `SecretsPort` maps the host's secret names to environment variables: `ANTHROPIC_API_KEY` for Anthropic, and for an OpenAI-compatible server the variable named by `openaiCompatible.apiKeyEnv` (default `OPENAI_API_KEY`). Setting or deleting a key is refused. The setup actions print what to set and where the config file is. A key is redacted wherever the host already redacts it, and is never printed.

### D5. Trust
- `trusted.json` beside the config holds `{ "folders": [absolute real paths] }`. The folder is trusted when its real path is listed exactly (not a parent). A first run in an unlisted folder with a terminal asks "Trust this folder? [y/N]" and saves a "y" (the file is created owner-only). `--trust` trusts the folder for that run only and saves nothing. With no terminal and no `--trust` the folder is untrusted and a line on stderr says so.
- Untrusted means the same as in the extension: no auto-approve, no MCP servers, no saved history. Editing and commands still ask every time.

### D6. Rendering from messages
- The renderer implements `PanelPort`. To avoid printing anything twice, it tracks what it has printed: assistant text is written as `message_delta` events stream in, and when a `state` arrives it prints only the part of each message it has not shown, each tool card once when it first appears and once when it ends (or on its first state if it was never seen running), and each notice or error once. Cards of a sub-agent are indented under their delegation. Opening a saved conversation prints its transcript the same way.
- Colors are used only on a terminal and never when `NO_COLOR` is set or `--no-color` is given. The renderer is tested by feeding it the messages a real controller produces with a fake provider.

### D7. Terminal safety
- Two functions. `stripControl` removes ANSI and other terminal escape sequences (CSI, OSC including clipboard writes, DCS, APC, PM, SOS, lone ESC), C0 and C1 control characters except line break and tab, and text-direction override characters. It is applied to everything the model, a file, a tool result, an MCP server or a saved conversation can influence. `visible` is used for approval and question prompts: it replaces anything unprintable by a visible escape such as `\u202E`, so the user can see that something is there and nothing is dropped from what they approve.
- Our own color codes are added after sanitizing, never before.

### D8. Approvals and questions
- When `state.pending` shows a new request, the renderer prints its details (title, path, folder, exact command and limit, diff lines up to 200, MCP server, tool and arguments, where the text would go, "a sub-agent is asking") and asks `Approve? [y/N]`. Only `y` or `yes` approves; an empty line, anything else, end of input, or an interrupted read rejects. One request at a time. A question prints the text and numbered suggestions; a number or text answers, an empty line declines.
- What the model wrote never answers a request: only a line the user typed at that prompt does.

### D9. Slash commands
- `/help`, `/new` (new chat), `/mode [code|architect|debug]`, `/model [provider/]name`, `/add path` and `/drop path` (mentions, re-checked by the host), `/undo` (lists the files and asks `Undo these changes? [y/N]`, then sends the checkpoint's id), `/history`, `/open N`, `/stop`, `/quit`. A line that does not start with `/` is a message. `//` starts a message with a slash.
- Ctrl-C while a reply runs stops it; at an idle prompt it prints how to leave; Ctrl-D or `/quit` leaves.

### D10. One-shot mode
- The reply text goes to standard output as it streams; tool lines, notices, and prompts go to standard error. Exit codes: 0 when the reply completed, 1 on an error or an unfinished turn (step limit, stop), 2 for usage, 130 after Ctrl-C. When standard input is not a terminal, a request for approval is rejected and the tool result says nobody could be asked; only the user's own auto-approve settings (in a trusted folder) approve anything. `-p -` reads the prompt from standard input, after which there is nobody to ask.
- Interactive sessions read lines from standard input whether it is a terminal or a pipe, so they can be scripted and tested; approvals are read from the same lines.

### D11. History and state
- Saved conversations go to `$XDG_STATE_HOME/mittr/<first 16 hex of the SHA-256 of the real folder path>/` (`~/.local/state/...` by default), created owner-only, only when the folder is trusted and `history.enabled` is not false.

### D12. The prompt names only offered tools
- `systemPromptFor(mode, { mcp, diagnostics })` gets a `diagnostics` option (default true, so the extension is unchanged). When it is false the read paragraph names three tools, not four, and drops the diagnostics advice. The controller passes whether `get_diagnostics` is in its registry. Tests check that for every mode the prompt names exactly the tools the host offers.

### D13. Files and mentions without an editor
- The workspace file system is the same overlay with no open buffers, so Undo writes to disk. There is no active-file chip. `/add path` sends `mention_add`; the host re-checks the path and refuses secret-looking or binary files as it does for the picker. There is no file lister, so `mention_search` is never sent.

### D14. Lifecycle
- On exit, and on SIGINT, SIGTERM and SIGHUP, the controller is disposed: a running reply is stopped, the conversation is saved, and MCP servers are stopped, so no process is left behind. On Windows the CLI says it is not supported and exits 1.

### D15. Testing
- Unit tests: the argument parser, the config reader and its permission check, the environment secrets, the trusted-folders file, `stripControl` and `visible` (a corpus of escape sequences), the renderer against messages from a real controller, each slash command, the approval prompt, one-shot behavior with and without a terminal.
- End-to-end: spawn the built `mittr` against a fake OpenAI-compatible server over HTTP, in a temporary folder with a temporary config directory, and check the printed text, the exit code, an approved edit, a rejected edit, an untrusted folder, and that no key appears in the output. A pseudo-terminal run (`script`) is used for the manual check. No window or GUI is needed.

## Risks

- Terminal escape injection: mitigated by D7 and a test corpus.
- A writable config enabling auto-approve or MCP: mitigated by the ownership and permission check.
- Environment keys visible to the process list or to commands: commands already get a minimal environment; the key lives only in the CLI process.
- Double or missing output from the state-versus-event split: mitigated by D6 and tests that replay real controller output.
- Scripting surprises (approvals rejected without a terminal): stated in the help text and the README.
