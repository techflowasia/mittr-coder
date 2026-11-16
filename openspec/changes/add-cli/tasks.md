## 1. Host: the prompt names only offered tools

- [ ] 1.1 Add a `diagnostics` option (default true) to `systemPromptFor`; when false, the read paragraph names three tools and drops the diagnostics advice; the controller passes whether `get_diagnostics` is in its registry
- [ ] 1.2 Tests: for every mode, with and without diagnostics, the prompt names exactly the offered tools; the extension's prompt is unchanged

## 2. The package

- [ ] 2.1 Create `packages/cli` (private `@mittr/cli`, depends on host, core, protocol; `bin` `mittr`; scripts for build, check-types, lint, test; mocha like the host package) and install
- [ ] 2.2 The argument parser (`-p`, `-p -`, `--mode`, `--provider`, `--model`, `--trust`, `--no-color`, `--help`, `--version`) with usage text and exit code 2 for bad input; tests

## 3. Configuration, keys, trust

- [ ] 3.1 The config reader (path rules, the shim over the existing validators, flags override, wrong types unset) and the ownership and permission check; tests including a file writable by others and one owned by another user
- [ ] 3.2 The read-only environment `SecretsPort`, the setup actions that print what to set, and tests that no key is printed or stored
- [ ] 3.3 The trusted-folders file (exact real path, owner-only creation, first-run question, `--trust` for one run, untrusted when there is no terminal) and the untrusted effects wired to the host's `trusted` callbacks; tests

## 4. Printing safely

- [ ] 4.1 `stripControl` and `visible` and a corpus test (CSI, OSC including clipboard and title, DCS, APC, PM, SOS, lone ESC, C0 and C1 controls, bidi overrides, carriage return tricks, very long lines), plus a test that colors are used only on a terminal and never with `NO_COLOR`
- [ ] 4.2 The renderer: streaming text, each card once, notices and errors once, nested sub-agent cards, the Undo offer, the connect notices; tests that replay the messages of a real controller with a fake provider and check nothing is printed twice or lost

## 5. The session

- [ ] 5.1 The session builder: the controller with the CLI's ports (settings from the config, environment keys, no editor, the overlay file system without buffers, checkpoints, history under the state directory owner-only, MCP host with the stdio transport, auto-approve and the trusted callbacks, the prompt with `diagnostics: false`)
- [ ] 5.2 The approval and question prompts (details as the cards show, `visible` for text, `[y/N]`, default reject, end of input rejects, one at a time) and the slash commands (`/help /new /mode /model /add /drop /undo /history /open /stop /quit`, `//`); tests for each, including that text from the model never answers a prompt
- [ ] 5.3 Ctrl-C and the shutdown path (stop the reply, save, stop MCP servers) on exit and on SIGINT, SIGTERM and SIGHUP; tests with a fake MCP transport
- [ ] 5.4 One-shot mode (`-p`, `-p -`, output split, exit codes, approvals rejected with no terminal, auto-approve only in a trusted folder); tests

## 6. End to end

- [ ] 6.1 Spawn the built `mittr` against a fake OpenAI-compatible server in a temporary folder with a temporary config directory: a streamed answer, an approved edit, a rejected edit, an untrusted folder, a key that appears nowhere, exit codes, and that no server process is left after leaving

## 7. Docs and checks

- [ ] 7.1 Update `docs/architecture.md` (the CLI host and Phase 5 status), the README (using the CLI: config file, keys, trust, one-shot, scripting notes), and the layering note
- [ ] 7.2 Run `pnpm run check-types`, `pnpm run lint`, `pnpm test` from the repo root and verify all pass; `openspec validate add-cli --strict` and `openspec validate --strict --all`
- [ ] 7.3 Live test for both providers through the CLI one-shot mode (a real answer; skip without credentials) using the repository's `.env` in a subshell
- [ ] 7.4 Manual check in a real terminal session through a pseudo-terminal (no window or screenshot needed): the trust question, an interactive turn with colors, an approval, `/undo`, Ctrl-C, and a one-shot run piped; record what was seen and what was not in the PR description
