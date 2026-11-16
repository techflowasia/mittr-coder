## 1. Host: the prompt names only offered tools

- [x] 1.1 Add a `diagnostics` option (default true) to `systemPromptFor`; when false, the read paragraph names three tools and drops the diagnostics advice; the controller passes whether `get_diagnostics` is in its registry
- [x] 1.2 Tests: for every mode, with and without diagnostics, the prompt names exactly the offered tools; the extension's prompt is unchanged

## 2. The package

- [x] 2.1 Create `packages/cli` (private `@mittr/cli`, depends on host, core, protocol; `bin` `mittr`; scripts for build, check-types, lint, test; mocha like the host package) and install
- [x] 2.2 The argument parser (`-p`, `-p -`, `--mode`, `--provider`, `--model`, `--trust`, `--no-color`, `--help`, `--version`) with usage text and exit code 2 for bad input; tests

## 3. Configuration, keys, trust

- [x] 3.1 The config reader (path rules, the shim over the existing validators, flags override, wrong types unset) and the ownership and permission check; tests including a file writable by others and one owned by another user
- [x] 3.2 The read-only environment `SecretsPort`, the setup actions that print what to set, and tests that no key is printed or stored
- [x] 3.3 The trusted-folders file (exact real path, owner-only creation, first-run question, `--trust` for one run, untrusted when there is no terminal) and the untrusted effects wired to the host's `trusted` callbacks; tests

## 4. Printing safely

- [x] 4.1 `stripControl` and `visible` and a corpus test (CSI, OSC including clipboard and title, DCS, APC, PM, SOS, lone ESC, C0 and C1 controls, bidi overrides, carriage return tricks, very long lines), plus a test that colors are used only on a terminal and never with `NO_COLOR`
- [x] 4.2 The renderer: streaming text, each card once, notices and errors once, nested sub-agent cards, the Undo offer, the connect notices; tests that replay the messages of a real controller with a fake provider and check nothing is printed twice or lost

## 5. The session

- [x] 5.1 The session builder: the controller with the CLI's ports (settings from the config, environment keys, no editor, the overlay file system without buffers, checkpoints, history under the state directory owner-only, MCP host with the stdio transport, auto-approve and the trusted callbacks, the prompt with `diagnostics: false`)
- [x] 5.2 The approval and question prompts (details as the cards show, `visible` for text, `[y/N]`, default reject, end of input rejects, one at a time) and the slash commands (`/help /new /mode /model /add /drop /undo /history /open /stop /quit`, `//`); tests for each, including that text from the model never answers a prompt
- [x] 5.3 Ctrl-C and the shutdown path (stop the reply, save, stop MCP servers) on exit and on SIGINT, SIGTERM and SIGHUP; tests with a fake MCP transport
- [x] 5.4 One-shot mode (`-p`, `-p -`, output split, exit codes, approvals rejected with no terminal, auto-approve only in a trusted folder); tests

## 6. End to end

- [x] 6.1 Spawn the built `mittr` against a fake OpenAI-compatible server in a temporary folder with a temporary config directory: a streamed answer, an approved edit, a rejected edit, an untrusted folder, a key that appears nowhere, exit codes, and that no server process is left after leaving

## 7. Docs and checks

- [x] 7.1 Update `docs/architecture.md` (the CLI host and Phase 5 status), the README (using the CLI: config file, keys, trust, one-shot, scripting notes), and the layering note
- [x] 7.2 Run `pnpm run check-types`, `pnpm run lint`, `pnpm test` from the repo root and verify all pass; `openspec validate add-cli --strict` and `openspec validate --strict --all`
- [x] 7.3 Live test for both providers through the CLI one-shot mode (a real answer; skip without credentials) using the repository's `.env` in a subshell
- [x] 7.4 Manual check in a real terminal session through a pseudo-terminal (no window or screenshot needed): the trust question, an interactive turn with colors, an approval, `/undo`, Ctrl-C, and a one-shot run piped; record what was seen and what was not in the PR description (Seen in a real pseudo-terminal, with a fake provider: the trust question, saved owner-only (file 0600, state directories 0700) and nothing added to the project folder; colors only from the program (dim, green) with readline's own cursor codes; an edit request with the exact diff, Approve? [y/N], y made the edit and the Undo hint appeared; /undo listed the file, asked, and put it back; Ctrl-C while a reply hung returned to the prompt with no error; a reply carrying a title-setting, clipboard-writing and screen-clearing sequence printed as plain text with nothing left (0 matches); /quit exited 0; a one-shot piped run rejected the edit, kept the file, put the details and the reason on standard error and only the answer on standard output. Not seen: Ctrl-C at an idle prompt in a real terminal (covered by an end-to-end test that sends SIGINT), and a long session with history opened. No window or screenshot was used.)
