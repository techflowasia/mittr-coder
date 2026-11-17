# Change Log

All notable changes to the "mittr-coder" extension will be documented in this file.

The format is based on [Keep a Changelog](http://keepachangelog.com/).

## [Unreleased]

## [0.6.0] - 2026-11-17

Follow-ups to Phase 5: the terminal command can now be installed from one file, the terminal and the browser page can find files by name, the browser page is checked in a real browser, and one editor bug is fixed.
### Fixed

- **A message, mode change or undo sent right after a reply finished could be silently dropped.** The chat reported "idle" a moment before it accepted input (while the finished reply's conversation was still being saved), so a fast client could lose a message. Now idle means ready. A person typing could not normally hit the gap; this mostly affects the browser page and scripts.

### Added

- **`mittr` as one installable file (not in the vsix).** `mittr-0.6.0.tgz` installs with `npm install -g ./mittr-0.6.0.tgz` and needs Node 22 or newer on macOS or Linux. It holds the command and the web page, has no dependencies and no install scripts, and is not published anywhere; it is attached to the GitHub release next to the extension.
- **Find a file by part of its name (terminal and browser).** In the terminal, `/add math` lists the matching files, numbered, and `/add 2` attaches one (an exact path or a single match is attached at once). In the browser page the `@` picker now works too. The search honors `.gitignore`, never offers secret-looking files, and stays inside the folder. The editor's own `@` picker is unchanged.
- **Checks on every change.** A GitHub Actions workflow runs the type-check, lint, all test suites, the web build, the OpenSpec validation, and installs and runs the packed command on Node 22 and 24. The web page is now also tested in a headless Chrome (it loads under its real content policy, the token leaves the address, a reply streams, an edit is made only after Approve is clicked, the picker, the refusal pages, draft-only storage, light and dark).

### Known limits

- The terminal and the browser page support macOS and Linux only, are not published to any registry, and the page was checked in Chrome only (not Firefox or Safari). A plain reload of the browser page asks you to open the address `mittr serve` printed again, because the token is removed from the address and kept only in memory.
- No inline `@` completion in the terminal (`/add` is the way); no attach-active-file or selection in the browser.

## [0.5.0] - 2026-11-17

Phase 5 (other hosts): the same assistant now also runs in a terminal and in a browser tab. The editor extension itself behaves as before; the new hosts are built from the repository and are not part of this package.
### Added

- **`mittr` command (from the repository, not in the vsix).** An interactive terminal session and one-shot mode (`mittr -p "prompt"`) with the same assistant, modes, approvals, undo, history and MCP servers. Settings come from a read-only `~/.config/mittr/config.json`, API keys only from the environment, and a folder must be trusted before auto-approve, MCP servers or saved history apply. Everything printed is cleaned of terminal escape sequences.
- **`mittr serve` (from the repository, not in the vsix).** A local server for one session with the chat page in a browser. It listens on this computer only, prints one address with a per-start token in its fragment, checks the token, `Host`, `Origin` and fetch metadata on every request, and has no CORS. Do not share the address while it runs.

### Changed

- The editor's host logic moved into an internal package shared with the new hosts; the extension's behavior and settings are unchanged (its 39 host tests pass unchanged).

### Known limits

- The terminal and the browser page support macOS and Linux only, are not published, and have no installer. One session per server, no TLS or remote access. The browser page has no attach-file or `@` completion and was not tested in a real browser.

## [0.4.0] - 2026-11-16

Phase 4 (multi-agent and MCP): undo, sub-agents, and MCP servers. The Mastra runtime was left out on purpose.
### Added

- **MCP client.** List MCP servers in your user settings (`mittrCoder.mcp.servers`) and the assistant can use their tools in Code mode. Servers are local programs started when a Code turn needs them, in a trusted workspace only (macOS and Linux), with a minimal environment plus only the variables you name in `inheritEnv`. Every call asks you first and shows the server, the tool and the exact arguments; there is no auto-approve for MCP calls. Results are data, never instructions. A server is third-party software that runs with your permissions: list only servers you trust. Supports stdio servers that speak MCP revision 2025-11-25 or earlier; remote servers, OAuth, Windows and the newest revision are not supported yet. Undo does not reverse what an MCP tool did.
- **Sub-agents.** The assistant can hand a research task to a read-only sub-agent (the `delegate` tool) that works in its own conversation with only the read tools and returns a short summary, keeping your main conversation small. It cannot edit, run commands, ask you, or delegate again; it has 10 steps and at most 5 are allowed per message. Its tool calls appear as indented cards under the delegation, a secret-file read it needs still asks you (marked as a sub-agent's, never auto-approved), and Stop ends it. Each delegation costs extra provider requests.
- **Undo the assistant's changes.** After a reply that changed files, a bar lists them and offers **Undo**: edited files get their earlier text back and files the assistant created are deleted. A file you changed afterwards is never overwritten (it is left alone and named; the rest is still undone). It works newest reply first, between replies only; open files are restored through the editor so you can redo; the assistant is told what was undone. Commands are not undone. Changes are kept in memory only (the last 10 replies) and are gone after New chat, opening a conversation, or closing the tab.

### Known limits

- Undo works on the newest reply only, is kept in memory (the last 10 replies) and is lost after New chat, opening a conversation, or closing the tab; commands and MCP tools are not undone.
- Every sub-agent costs up to 10 extra provider requests and nothing tracks tokens (at most 5 per message); a sub-agent can only read.
- MCP: local (stdio) servers only, macOS and Linux only, protocol revision 2025-11-25 or earlier (not the newest); a server is third-party code that runs with your permissions, so list only servers you trust. A server's `command` must be a real program found on the editor's `PATH` (an absolute path or `npx`).

## [0.3.0] - 2026-11-16

Phase 3 (agentic): history was in 0.2.0; this release adds modes, `@file` mentions, diagnostics and context condensing.

### Added

- **Modes.** A picker next to the provider and model chooses Code (every tool, as before), Architect (read and plan only: no edit or command tools) or Debug (read and run commands with approval, no edits). The limit is enforced by the extension: tools a mode does not allow are not offered, so a call to one fails without asking and without running, and auto-approve cannot widen it. The mode changes only between replies, returns to Code on New chat, and is saved with the conversation (older conversations open in Code).
- **`@file` mentions.** Type `@` in the message box to pick a workspace file; it becomes a chip and its content goes with that message as labelled reference data. Only a chosen file is attached, at most 5 per message, sharing the 20,000-character limit with the active file; secret-looking files, binary files, and files outside the workspace are never offered or attached, and the host checks every file again when the message is sent.
- **`get_diagnostics`.** The assistant can read the errors and warnings the editor reports, for one file or the whole workspace, as a read tool with no approval (at most 50, errors first; files that may contain secrets are left out).
- Context condensing: before every request the assistant estimates the size of the conversation and, when it passes 75% of the context window you set (`mittrCoder.contextWindow`, default 100,000 tokens), shortens old tool results and, if needed, asks the model for a summary of the earlier turns (one extra request). A notice tells you what was done every time, the chat keeps every message, and a conversation that cannot fit ends with a plain "too long" message instead of a request that is certain to fail. Saved conversations hold the condensed history.

### Known limits

- The size estimate behind condensing is rough, so a provider can still reject a very long request; a summary can lose detail, so keep important instructions in recent messages.
- The `@` picker lists at most 2,000 files (cached for 5 seconds); an empty `get_diagnostics` result does not prove the code is correct.
- Debug mode can run commands (each one needs your approval); a command that runs project code can do anything your account can.
- Custom modes and a default-mode setting do not exist yet.

## [0.2.0] - 2026-11-16

Phase 2 (tools and editing) and the first part of Phase 3 (conversation history). Details of the safety model are in the README.

### Added

- **Tools.** The assistant can look at your project with `read_file`, `list_files` and `search_files` (the first workspace folder; unsaved editor text is read, `.gitignore` is honored, paths outside the workspace are refused). Each use shows as a card in the chat. `mittrCoder.maxSteps` (default 25) limits how many requests it makes for one message while it uses tools.
- **Approvals.** A file that may contain secrets (`.env*`, keys, certificates) is read only if you approve that exact read; the card names the provider and host the text would go to. Approval cards have Reject first and selected, the message box is off while one waits, the tab title shows a count and a notification appears when the tab is behind. `ask_user` lets the assistant ask you a question with suggested answers.
- **Edits.** `edit_file` (one exact search/replace) and `write_file` (new files only). Every change is shown as an exact diff and needs your approval each time; a change that cannot apply fails without asking; nothing is written if the file changed after the diff was shown; files open in an editor are changed through the editor so undo works. Secret-looking files and paths outside the workspace cannot be changed.
- **Commands.** `run_command` (macOS and Linux). Each command is shown in full and needs your approval every time. Commands run in the workspace folder with no input and without your API keys in their environment, are stopped after 60 seconds by default (up to 300) and by Stop (with everything they started), and commands that could hide what they do are refused. The assistant sees the exit code and the end of the output; the card does not show the output.
- **Auto-approve (off by default).** `mittrCoder.autoApprove.editFile`, `mittrCoder.autoApprove.createFile`, and `mittrCoder.autoApprove.commands` (exact whole-command matches, simple entries only), in your own user settings only. A workspace cannot turn it on, it does nothing in an untrusted workspace, it never covers reading secret-looking files, and it stops after 20 automatic approvals for one message. A bar shows when it is on, with **Ask me every time**, and cards approved this way say "Approved automatically".
- **History.** Conversations are saved per workspace in the editor's own storage and listed under a new **History** button (open, delete, delete all). Keys and the content of secret-looking files are never saved, every saved tool result is cut to 4,000 characters, at most 50 conversations are kept, and saving can be turned off with `mittrCoder.history.enabled`.
- Opt-in live tests (`MITTR_LIVE=1`) for tools, approvals, edits, commands, auto-approve, and the exit scenario of Phase 2 (the assistant finds and fixes a bug so a failing test passes).

### Fixed

- New chat while a reply is running now waits for the reply to end before it clears, so the old reply can no longer reappear in the new conversation's history.

### Known limits

- With edits and a command that runs project code (such as `npm test`) both approved in advance, the assistant can edit code and run it with no one looking; only a sandbox would prevent that.
- A command you approve can read any file you can, and its output goes to the provider.
- Commands that need credentials from your environment (an ssh agent, a registry token) fail; commands are not available on Windows.
- Saved conversations can still hold secrets that you or a command printed (within the 4,000-character cut); use **Delete all**, or turn history off.

## [0.1.1]

### Fixed

- Anthropic base URL that already ends in `/v1` no longer produces `/v1/v1/messages` (HTTP 404).

## [0.1.0]

### Added

- Mittr Code chat tab (React webview) with streaming replies, Stop, model switching, and editor context chips.
- Anthropic and OpenAI-compatible providers; API keys kept in VS Code secret storage.

### Added

- `Mittr Coder: Hello` command that asks for a name and shows a greeting.
- Extension tests covering activation and the hello command.
