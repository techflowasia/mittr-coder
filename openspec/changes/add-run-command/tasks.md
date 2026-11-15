# Tasks

## 1. Protocol

- [ ] 1.1 Add `run_command` to `ApprovalKind`, a `CommandView` type (`text`, `timeoutSeconds`, `folder?`), and an optional `command` on `ApprovalRequest` and on the approval form of `PendingRequest`; verify with a protocol type test that a request with a command and one without both compile and that a command survives a JSON round trip unchanged

## 2. Core: the tool

- [ ] 2.1 Reshape `RunOptions` (`cwd?`, `timeoutMs`, `signal`) and `RunResult` (`exitCode: number | null`, `output`, `omitted`, `timedOut`, `cancelled`), add `TerminalError`, and add `FakeTerminal` to the testing module (scripted results, recorded calls, can wait for the signal, can fail to start); verify with tests of each fake behavior
- [ ] 2.2 Pure helpers: `checkCommand` (blank, over 2,000 characters, control characters other than `\n` and `\t`, `\r`, the invisible and direction-changing characters in D3, and the 1–300 time limit) and `shapeOutput` (remove control sequences, keep the last 30,000 characters on a line boundary, state how many were cut, add the status line); verify with tests for every refusal, for accepted multi-line and tab commands, for colour codes and other escape sequences, a long output, `omitted` from the adapter, and each status line
- [ ] 2.3 `run_command`: input checks, a static approval need with the command and the time limit, a summary of `Run:` plus the first line cut at 80 characters, run through the terminal port with the signal, results for success, non-zero exit, timeout, stop, and start failure; verify with loop tests using the fake terminal and fake approval for every scenario in the `run-command` delta that concerns the core (approve runs it, reject does not, no way to ask refuses without calling the terminal, refused input asks nothing, one at a time in order, cancel while waiting and while running, output as data, the history stays valid)
- [ ] 2.4 Export the tool (`createCommandTool(terminal)`) and verify the whole core suite and the boundary test (core imports no `vscode`) with `pnpm --filter @mittr/core test` and `check-types`

## 3. Extension host

- [ ] 3.1 `NodeTerminal`: run `/bin/sh -c` in its own process group with the allow-listed environment (D6), input closed, working directory the workspace root, output of both streams in arrival order with a streaming UTF-8 decoder and a 1,000,000-character tail, time limit and cancel signal that stop the whole group (`SIGTERM`, then `SIGKILL` after two seconds), a fallback when a grandchild holds the pipes open, and a safe error when the command cannot start; verify with tests that run real child processes in a temporary folder: output and exit code, a non-zero exit, standard error ordering, input is closed, working directory, a secret in the host environment is not visible, normal tools on `PATH` work, a timeout stops a started child program, Stop stops it, a command that ignores `SIGTERM` is killed, a background child holding the pipe does not hang the result, a huge output keeps the tail, and a missing folder reports no workspace
- [ ] 3.2 Host wiring: a terminal that looks up the workspace root on every call (no folder means every call says so), the controller's `changeTools` receives the command tool only when the platform is not Windows, `PendingInteractions` adds the workspace folder and the destination to a command request, and the `pending` request carries `command` with the host's folder; verify with controller tests on fakes for approve (the fake terminal ran with the right directory), reject (it did not), refused input (no card), hide and show the tab while waiting (same command), Stop and New chat while waiting and while running, that the assistant's text never reaches the card, that a response of the wrong kind or for another request does nothing, and that the tool is not offered when the platform is Windows or when the host supplies no tools
- [ ] 3.3 Update the system prompt (D10) and extend the tests that check the prompt names every registered tool and states the rules (approval of each exact command, short and non-interactive, no servers, no printing of secrets, a no is final and not worked around); verify by running them
- [ ] 3.4 Run the whole extension suite, `check-types`, and `lint`; verify all pass

## 4. Webview

- [ ] 4.1 Show the command in `PendingCard`: the command in a text block that keeps line breaks and spacing and is never shortened, the folder, the time limit, the line that it runs on the user's computer with the user's permissions, the line about where the output goes, Reject first and focused, and no output; verify with component tests for each scenario in the `chat-panel` delta (command shown, several lines with indentation, markup shown as text with no elements created, a long command stays whole, Reject focused, Approve posts once, the card restored with the same command after the tab is shown again)
- [ ] 4.2 Style the block with theme variables only, a height limit with scrolling, and `white-space: pre`; verify with the style test (theme variables, no remote loads) and a check for the new rules
- [ ] 4.3 UI state: the command follows `pending` from the host's state messages and nothing else stores it; verify with state and component tests

## 5. Live verification, docs, and checks

- [ ] 5.1 Extend the opt-in live test: with a responder that approves, the assistant runs a command that prints a marker only the command can produce and the answer contains it; with a responder that rejects, the marker never appears; an approved command that prints its environment does not show a variable set in the host's environment; run with `MITTR_LIVE=1` for both `anthropic` and `openai-compatible`
- [ ] 5.2 Update `docs/architecture.md` (tool table with `run_command` done, the command flow and its safeguards, the port change, the Phase 2 status), the extension README (running commands, what the card shows, the environment, the time limit and output limit, no Windows yet, privacy), and the CHANGELOG; verify that names, limits, and behavior match the code and `package.json`
- [ ] 5.3 Run `pnpm run check-types`, `pnpm run lint`, and `pnpm test` from the repo root; verify all pass
- [ ] 5.4 Manual check in the Extension Development Host, with the window targeted exactly and the chat box reachable (confirm the box can take input before starting; if it cannot, say so and do not claim the check): ask for a command and see the card (command in full, folder, time limit, the permissions line, the destination, Reject focused); approve and see the result; reject and see the card declined; a multi-line command shows every line; a command that prints the environment shows no token; a slow command stopped with Stop; a command that runs past its limit is stopped; hide and show the tab while waiting; record the result in the PR description, stating what could not be checked by eye

## Workflow follow-up

- Archive this change with `openspec-archive-change` after merge, which syncs `run-command` as a new spec and applies the deltas to `tool-approval` and `chat-panel`.
- Next change in Phase 2: `add-auto-approve` (per-tool settings; needs its own design, including how an allow-list or a trust level is shown and revoked).
