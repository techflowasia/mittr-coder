# Proposal

## Why

The assistant can read, edit, and create files, but it cannot run anything: it cannot run the tests it just made pass, check that the code compiles, or look at `git status`. Running commands is what turns suggestions into a loop it can verify. It is also the most powerful thing a tool can do on the user's computer, so it must arrive with the same rule as every other change: the user sees exactly what will run and approves it, every time.

## What Changes

Roadmap phase: **Phase 2, Tools & editing** (`docs/architecture.md`), fourth of five planned changes. Auto-approve settings follow.

- A new **`run_command`** tool: run one shell command in the workspace folder and return its exit code and output. Every call **needs the user's approval, every time**.
- The approval card shows the **exact command**, as plain text and in full, the folder it runs in, the time limit, that it runs on the user's computer with the user's permissions, and where its output would be sent (the provider and host). It never shows the assistant's stated reason.
- A command the card could **disguise** is refused before the user is asked: one that is empty, very long, or holds control or invisible formatting characters that could change how it looks on screen. Nothing is shortened on the card, so what is shown is what runs.
- The command runs **without secrets from the environment**: only a short list of harmless variables (such as `PATH` and `HOME`) is passed on, so a command like `env` cannot read the provider's token.
- A **time limit** (60 seconds by default, up to 300 when the assistant asks for more) and a cap on the output sent back (30,000 characters, keeping the end, with the cut stated). A command that runs over is stopped and the assistant is told it timed out.
- **Stop** ends a running command and everything it started; its card shows cancelled.
- The command gets **no input** (it cannot wait for the user to type) and runs one at a time.
- The output goes back to the assistant as **data, never as instructions**, and is not shown on the card.
- The tool is offered only when the host can run commands and ask the user; it is **not offered on Windows** in this version.
- The system prompt tells the assistant it can run commands with approval, to keep them short and non-interactive, not to start servers that never finish, and to accept a "no".
- New protocol parts: an approval kind for commands and a command description on approval requests and pending requests.

**Explicitly out of scope:**
- Auto-approve, an allow-list, a deny-list, or any "remember this answer" (auto-approve is the next change).
- Commands that need input, and long-running background processes such as dev servers.
- Windows support, and running in a folder other than the workspace root.
- Showing the command's live output in the chat, or running it in a VS Code terminal tab.
- Recognising dangerous commands. The user's approval of the exact command is the safeguard; a list of "bad" commands would give a false sense of safety.
- Hiding secret-looking files from commands: a command the user approves can read any file the user can.

## Capabilities

### New Capabilities
- `run-command`: the `run_command` tool: what it accepts, what the user sees and approves, the environment it gets, its limits, and what the assistant is told.

### Modified Capabilities
- `tool-approval`: a request to run a command shows the exact command, where it runs, and where its output goes.
- `chat-panel`: the approval card shows the command.

## Impact

- `packages/protocol`: a command approval kind and a command description on requests.
- `packages/core`: the `run_command` tool, command validation, output capping, and the `TerminalPort` result shape, with a fake terminal for tests.
- `apps/extension`: a Node terminal adapter that runs the command in its own process group, scrubs the environment, enforces the limits, and kills on timeout or Stop; the controller offers the tool; the system prompt; README and changelog.
- `apps/webview-ui`: the command in the approval card and its styles.
- Security: this is the first way the assistant can act outside the workspace folder. It rests on approval of the exact command each time, a card that cannot be made to show something other than what runs, a scrubbed environment, and hard limits.
