# Design

## Context

See proposal.md for motivation. What exists today, read from the code:

- `TerminalPort.run(command, { cwd?, timeoutMs? }) -> { exitCode, output }` exists in the core and nothing implements or uses it. `ToolRisk` already has `'exec'`.
- A prepared call can declare an `ApprovalNeed` (`kind`, `summary`, `path?`, `change?`, `diff?`, `refusal`); the loop asks, waits, and runs with `approved`. `PendingInteractions` turns an `ApprovalRequest` into the `PendingRequest` card and adds the provider and host (`destination`) for reads. Tools that change the workspace are supplied to the controller as `changeTools` and offered together with `ask_user`.
- `PendingCard` shows a path, an optional diff, and, for a read, where the file text is sent.
- The extension host process holds the user's environment, which can include the provider token (the live tests load it from `.env`).
- Constraints from `openspec/config.yaml`: core and protocol never import `vscode`; any command execution needs approval unless the user turned on auto-approve for it; output is untrusted data and never approves anything.

## Goals / Non-Goals

**Goals:**
- The user approves exactly what will run: the full text, shown as it is, with nothing in it that can change how it looks.
- A command cannot read the provider's secrets from its environment, cannot hang a turn, cannot run on after Stop, and cannot flood the model with output.
- All of that is tested without VS Code where possible (core with a fake terminal), and with real child processes for the adapter.

**Non-Goals:**
- Auto-approve, deny/allow lists, recognising dangerous commands, Windows, a live output view, interactive or background processes. See proposal.md.

## Decisions

### D1. Run in a child process of the extension host, not in a VS Code terminal

Options: (a) `child_process.spawn`; (b) a VS Code terminal tab with shell integration.

Chosen (a). The adapter controls the working directory, the environment, the time limit, input (closed), the exit code, and the kill of the whole process group, and it gets the output as a stream it can cap. (b) gives the user a live view but returns output only through shell-integration events that are not available in every shell, gives no reliable exit code or timeout, and shares the user's own shell state and environment (with every secret in it). A live view can be added later on top of (a).

### D2. The terminal port reports a full result and takes a cancel signal

`RunOptions` becomes `{ cwd?, timeoutMs, signal }`; `RunResult` becomes `{ exitCode: number | null, output: string, omitted: number, timedOut: boolean, cancelled: boolean }`. `exitCode` is `null` when the process was killed by a signal. The adapter keeps only the last 1,000,000 characters while the command runs (memory safety) and reports how many it dropped in `omitted`; the tool cuts further to the 30,000-character limit and adds its own count. A start failure throws a `TerminalError` whose message is safe to show the model.

### D3. Validation lives in the core and runs before the user is asked

`prepare` checks the input by hand like the other tools: a non-blank string of at most 2,000 characters, no control character except `\n` and `\t`, and none of the characters that change display without being visible (the bidirectional controls U+202A–U+202E and U+2066–U+2069, U+061C, U+200E, U+200F, the zero-width and joiner characters U+200B–U+200D, U+2060, and U+FEFF, and the line and paragraph separators U+2028 and U+2029). `\r` is a control character and so is refused: a carriage return can make a terminal or a card draw over the start of a line. The optional `timeoutSeconds` must be a whole number from 1 to 300. Failures are reported as invalid input; nothing is shortened or fixed up, because the card must show what runs.

The check is a plain deny-list of characters, which is the right shape for it: unlike a list of dangerous commands there is no way to be "almost right" about text that cannot be seen.

### D4. Approval carries the command; the host adds the folder and the destination

`ApprovalNeed` and `ApprovalRequest` gain `command?: { text, timeoutSeconds }`; `ApprovalKind` gains `run_command`. The card needs two facts the tool does not know: the folder and where the output goes. `PendingInteractions` already adds the provider and host for a request that is not a file change; it also adds the workspace folder for a command request (from the same host function that finds the workspace root), so both come from the host. `PendingRequest.command` is `{ text, timeoutSeconds, folder? }` and `destination` is set for a command, because the output is sent to the model.

There is no `review` step: there is nothing in the workspace to check a command against before asking.

### D5. The card shows the command as a text block, in full

`PendingCard` shows `command.text` in a `pre` block that keeps line breaks and spacing, scrolls when tall, and never shortens. It is a text node, so markup in the command stays text. Above the block it states the folder and the time limit; below it, "Runs on your computer with your permissions. Its output is sent to <provider (host)>." The tool card's summary is `Run: ` plus the first line cut at 80 characters with an ellipsis; this is only the card title in the transcript, the approval card carries the full text.

### D6. The environment is an allow-list

The adapter builds the child's environment from nothing and copies in only: `PATH`, `HOME`, `USER`, `LOGNAME`, `SHELL`, `LANG`, `TZ`, `TMPDIR`, every variable starting with `LC_`, and sets `TERM=dumb`, `NO_COLOR=1`, and `CI=1`. Everything else is left out, including `SSH_AUTH_SOCK` and tokens. An allow-list is chosen over a deny-list of secret-looking names because names cannot be enumerated (`FOO_PASSWORD`, `NPM_TOKEN`, `AWS_*`, `GITHUB_TOKEN` and the provider's own). Known cost: commands that need credentials from the environment (an ssh agent, a package registry token, cloud credentials) will fail, and the failure is visible to the assistant and the user. That is the safe default for a first version; a setting for extra variables can come with auto-approve.

### D7. Process handling

`spawn('/bin/sh', ['-c', text], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true })`. `detached` makes the child its own process group so the adapter can stop everything it started with `process.kill(-pid, 'SIGTERM')`, then `SIGKILL` after two seconds if it is still there. Timeout and the cancel signal use the same stop. Standard output and standard error are read as they arrive into one buffer so the order is the order they appeared, decoded as UTF-8 with a streaming decoder per stream. The result is produced on `close`; if a grandchild keeps the pipes open after the shell exits, the adapter waits one second, then stops the group and closes the pipes, so a turn can never hang on it.

`cwd` is the workspace root's real path, resolved by the adapter at the moment of the call (a missing root or folder fails with "No workspace is open"). The command itself can of course `cd` elsewhere and touch anything the user can; the user approves that by reading it.

### D8. Output shaping is a core function

The tool removes terminal control sequences (CSI and OSC sequences and other escape sequences) with a pure function, then keeps the last 30,000 characters, cut on a line boundary when one is near, with a first line noting how many characters were left out (the adapter's `omitted` plus the cut). The result text starts with the status line (`Exit code 0`, `Exit code 2`, `Timed out after 60 seconds`, `Stopped by the user`, `Killed by a signal`). A non-zero exit code, a timeout, and a stop are reported as failed results (`ok: false`; a stop with code `cancelled`), so the card shows failed and the assistant reacts; a zero exit is a success.

### D9. Offered only where it can work

The controller receives the command tool in `changeTools` like the edit tools. `chat-panel` creates it only when `process.platform !== 'win32'`, with a terminal that looks up the workspace root on each call. A turn with no tools gets no command tool.

### D10. System prompt

Add: you can run one non-interactive shell command at a time with `run_command`; the user sees and approves each exact command; keep commands short and prefer one thing per command; do not start programs that never finish (servers, watchers); do not run commands that print secrets or the environment; if the user says no, accept it and do not try to run the same thing another way (for example by writing a script and running that). The test that the prompt names every registered tool is extended to `run_command`.

## Risks / Trade-offs

- [Approval fatigue is highest for commands] → each is shown plainly and exactly; auto-approve is the next change and needs its own design.
- [The assistant writes a script with `write_file`, the user approves a harmless-looking edit, then approves `./x.sh`] → the card names the command only; the prompt asks the assistant not to work around a "no", and the user can read the file. Recorded as a known limit; analysing scripts is out of scope.
- [An approved command prints a secret file and the output goes to the model] → the card says the output is sent to the provider and host; the user approved that command. Recorded as a known limit.
- [The allow-list breaks commands that need credentials] → fails visibly; can be loosened later with an explicit setting.
- [A command ignores `SIGTERM`] → `SIGKILL` after two seconds, and the call result does not wait for the process forever (hard fallback).
- [A very chatty command uses memory] → the adapter keeps only the last 1,000,000 characters.
- [`/bin/sh` differs across systems] → only `-c` is used; the command text is run as given. Windows is not supported.
- [Race: output arrives after a timeout] → the result is built once, after `close` or the fallback; anything later is dropped.

## Migration Plan

No data or settings migration. `TerminalPort` and `RunResult` change shape; nothing implemented or used them, and every user is in this repository. `ApprovalRequest` and `PendingRequest` gain optional fields. A host that does not offer the tool keeps working as before. Rollback is reverting the change.

## Open Questions

- Whether a setting for extra environment variables (for example a registry token) should come with this change or with auto-approve. This design leaves it for auto-approve.
