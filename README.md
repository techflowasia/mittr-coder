# Mittr Coder

AI Coding Assistant Platform. The VS Code extension is the first host; the agent core is host-agnostic so it can later power a CLI or web app. In the extension an assistant (your own Anthropic or OpenAI-compatible provider) chats beside your editor, reads your project, edits files, and runs commands, with your approval for every change.

**Status:** Phases 1 to 5 are complete. Phase history: [docs/05-history](docs/05-history/). **Latest release: v0.13.1** ([GitHub Release](https://github.com/techflowasia/mittr-coder/releases/tag/v0.13.1)).

All documentation is in [docs/](docs/README.md), grouped by reader.

## Where to go

| To | Read |
|---|---|
| Install the VS Code extension | [docs/01-getting-started/install-extension.md](docs/01-getting-started/install-extension.md) |
| Install and use the `mittr` terminal command | [docs/01-getting-started/install-cli.md](docs/01-getting-started/install-cli.md) and [docs/02-using/cli.md](docs/02-using/cli.md) |
| Sign in with a Mittr account | [docs/01-getting-started/sign-in.md](docs/01-getting-started/sign-in.md) |
| Look up a setting | [docs/01-getting-started/settings.md](docs/01-getting-started/settings.md) |
| See what the assistant can do | [docs/02-using/features.md](docs/02-using/features.md) |
| Understand approvals and safety | [docs/02-using/safety-and-approvals.md](docs/02-using/safety-and-approvals.md) |
| Set up a development checkout | [docs/03-contributing/development.md](docs/03-contributing/development.md) |
| Run the checks before a pull request | [docs/03-contributing/checks.md](docs/03-contributing/checks.md) and [CONTRIBUTING.md](CONTRIBUTING.md) |
| Plan a change with OpenSpec | [docs/03-contributing/openspec.md](docs/03-contributing/openspec.md) |
| Read the design | [docs/03-contributing/architecture.md](docs/03-contributing/architecture.md) |
| Prepare a release | [docs/04-release/releasing.md](docs/04-release/releasing.md) |
| Report a vulnerability | [SECURITY.md](SECURITY.md) |

## Quick start

```sh
pnpm install
pnpm run compile   # build libraries and the webview UI, type check, lint, bundle the extension
pnpm test          # run all tests
```

Press `F5` (`Fn+F5` on macOS) to launch an Extension Development Host. Details: [docs/03-contributing/development.md](docs/03-contributing/development.md).

## Layout

| Path | Purpose |
|---|---|
| [apps/extension](apps/extension) | VS Code extension (published artifact) |
| [packages/protocol](packages/protocol) | Shared message/event types |
| [apps/webview-ui](apps/webview-ui) | React + Vite chat UI shown in the Mittr Code tab (built into the extension) |
| [packages/cli](packages/cli) | The `mittr` command: the same assistant in a terminal (interactive or one shot). macOS and Linux; not published yet |
| [packages/host](packages/host) | Host logic with no editor (chat controller, modes, checkpoints, history, mentions, skills, MCP host) plus Node adapters in `src/node`. Must not import `vscode` |
| [packages/core](packages/core) | Host-agnostic agent core (ports, provider interface, agent loop, tools). Must not import `vscode` |

Windows: the terminal command does not run natively on Windows; use WSL or the extension. See [docs/01-getting-started/install-cli.md](docs/01-getting-started/install-cli.md#windows).
