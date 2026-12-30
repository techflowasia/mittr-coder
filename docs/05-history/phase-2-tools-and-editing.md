# Phase 2: Tools & Editing

Status: **done and archived.** All five changes are merged and their specs are synced to [`openspec/specs/`](../../openspec/specs/). The source of truth for behavior is those specs; this page is a readable summary of what was built, the safeguards, what was checked, and what is still open. If the two disagree, the specs win.

Roadmap context: [architecture.md](../03-contributing/architecture.md), Phase 2. Exit criterion: **the agent completes "fix this failing test" with approved edits.** A live test runs it with each provider (a fixture with a buggy function and a failing script; the assistant reads, fixes with an approved edit, runs the script; the test then passes when run independently).

## 1. The five changes

| # | Change | What it added | Specs |
|---|---|---|---|
| 1 | `add-tool-loop-and-read-tools` | Tool calling for both providers; the loop runs tools one at a time with a step limit (`mittrCoder.maxSteps`, default 25) and cancellation; `read_file`, `list_files`, `search_files`; tool cards in the chat | `agent-tools`, `workspace-read-tools` |
| 2 | `add-tool-approval` | Approval flow (a call can need the user's say-so; the loop asks and waits; no way to ask means no run); asking before reading a secret-looking file; `ask_user`; approval and question cards; waiting alert (tab title count, notification) | `tool-approval`, `ask-user-tool` |
| 3 | `add-edit-tools` | `edit_file` (one exact search/replace) and `write_file` (new files only); the call is checked before the user is asked; the diff is shown in the card; the write is refused if the file changed; open files change through the editor so undo works | `edit-tools` |
| 4 | `add-run-command` | `run_command` (macOS and Linux): the exact command is shown and approved every time; allow-listed environment; time and output limits; process-group kill on timeout or Stop | `run-command` |
| 5 | `add-auto-approve` | Opt-in, user-level settings to approve edits, new files, and exact listed commands in advance; a bar, a mark on cards, and a pause button | `auto-approve` |

Specs touched by several changes: `chat-panel`, `llm-providers`, `chat-agent`, `tool-approval`.

## 2. The tools

| Tool | Reach | Asks? | Notes |
|---|---|---|---|
| `read_file`, `list_files`, `search_files` | read | no (except a secret-looking name) | `.gitignore` honored; 100,000 characters per read; open editors win over the disk |
| `read_file` on `.env*`, keys, certificates | read | **always** (never auto-approved) | the card names the provider and host the text would go to |
| `edit_file` | write | yes (or the user's setting) | text must match exactly once; secret-looking names and paths outside the workspace refused |
| `write_file` | write | yes (or the user's setting) | never replaces a file; up to 100,000 characters |
| `run_command` | exec | yes (or an exact listed command) | no input; 60 s default, 300 s at most; last 30,000 characters of output; no secrets in the environment |
| `ask_user` | none | n/a | the user answers or declines in the chat |

## 3. How a call goes

```
tool_call
  -> prepare: validate the input and the path (a failure ends the call; nobody is asked)
  -> a call that needs approval:
       no ApprovalPort ........ refused with its own text; nothing runs
       review (edit/create) ... read the real file, check the match, work out the diff
                                (a failure ends the call; nobody is asked)
       AutoApprovePolicy ...... the user's own settings approve it in advance, or
       PendingInteractions .... a card: the user approves or rejects (Stop cancels)
  -> approve: run (write checks the file did not change; the terminal kills what it started)
  -> a result goes back into the history; the card shows how it ended, never the output
```

## 4. Safeguards, in one place

- **Fail closed:** a host without an approval port refuses every call that needs approval.
- **Only the user answers:** a response must be of the matching kind and name the request open right now; text in a file, a tool result, or the assistant's message can never approve anything.
- **The user sees what the host knows:** the diff, the exact command, the folder, and where text goes come from the host, never from what the assistant wrote. The assistant's reason is never shown.
- **Reject first:** Reject is the first button and holds the focus; the message box is off while a request waits.
- **Commands cannot hide:** blank, over 2,000 characters, control, invisible, and text-direction characters are refused before the user is asked.
- **No secrets for commands:** the environment is an allow-list (`PATH`, `HOME`, `USER`, `LOGNAME`, `SHELL`, `LANG`, `TZ`, `TMPDIR`, `LC_*`, plus `TERM=dumb`, `NO_COLOR=1`, `CI=1`).
- **Auto-approve is the one way a call runs unseen:** off by default; user settings only (`application` scope, read with `inspect().globalValue`); off in untrusted workspaces; never for secret reads; exact whole-command matches with simple entries; 20 per message; a bar and a card mark show it; "Ask me every time" pauses it.

## 5. Settings added in this phase

| Setting | Default | Purpose |
|---|---|---|
| `mittrCoder.maxSteps` | 25 | Most model requests for one message while tools are used |
| `mittrCoder.autoApprove.editFile` | false | Approve edits to existing files in advance |
| `mittrCoder.autoApprove.createFile` | false | Approve new files in advance |
| `mittrCoder.autoApprove.commands` | [] | Exact commands that run without a question |

## 6. What was checked

- Unit and integration tests at close: protocol 58, core 400, extension 269 (VS Code host), webview 125. The core and protocol packages never import `vscode` (a boundary test checks it).
- Real child processes for the terminal adapter (timeouts, Stop, child programs, output limits, environment).
- Opt-in live tests (`MITTR_LIVE=1`, `MITTR_PROVIDER=anthropic|openai-compatible`) for reading, approval, `ask_user`, edits, commands, auto-approve, and the exit scenario.
- Manual checks in an isolated VS Code window against a scripted model: the approval, diff, and command cards; Reject focus; Stop while a command runs; hide and show while waiting; the auto-approve bar, pause, resume, and the workspace-settings-are-ignored case. Each change's `tasks.md` (archived) records what was seen and what was not.

**Not seen by eye** (covered by automated tests only): the notification when a request starts while the tab is behind (the chat has since moved to a sidebar view, see architecture 3.1), a command past its time limit, a command printing its environment, the 20-per-message notice, and an untrusted workspace.

## 7. Known limits

- **Auto-approve plus a command that runs project code** (such as `npm test`) lets the assistant edit code and run it with no one looking. Only a sandbox would prevent that; this is stated in the README and the settings' descriptions.
- A command the user approves can read any file the user can, and its output goes to the provider (the card says where).
- A script the assistant wrote and the user approved can do whatever it holds.
- Commands that need credentials from the environment (an ssh agent, a registry token) fail visibly; a setting for extra variables is not built.
- A small race remains inside the file adapter between the check and the write for files on disk.
- A cut diff hides part of a large change (the card says how much); an auto-approved edit is not shown before it happens.
- Windows: the command tool is not offered.
- History is in memory only (Phase 3).

## 8. Where the code is

| Area | Where |
|---|---|
| Loop, approval, review | `packages/core/src/agent.ts`, `tools/tool.ts` |
| Tools | `packages/core/src/tools/` (`read-tools`, `edit-tools`, `command-tool`, `ask-user`, helpers) |
| Diff | `packages/core/src/diff.ts` |
| Pending requests, auto-approve | `packages/host/src/pending.ts`, `auto-approve.ts`, `controller.ts` |
| File system and terminal adapters | `packages/host/src/node/node-fs.ts`, `packages/host/src/overlay-fs.ts`, `packages/host/src/node/node-terminal.ts`, `workspace-tools.ts` |
| Cards, bar | `apps/webview-ui/src/components/` (`PendingCard`, `ToolCard`, `AutoApproveBar`) |
| Shared types and messages | `packages/protocol/src/index.ts` |
