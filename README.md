# Mittr Coder

AI Coding Assistant Platform. The VS Code extension is the first host; the agent core is host-agnostic so it can later power a CLI or web app. In the extension an assistant (your own Anthropic or OpenAI-compatible provider) chats beside your editor, reads your project, edits files, and runs commands, with your approval for every change.

See [docs/architecture.md](docs/architecture.md) for the design and phased plan.

**Status:** Phases 1 to 5 are complete (Phase 5: a terminal host, a local server and a browser page). The chat (a sidebar view with its own Activity Bar icon) streams replies with editor context, reads the project (including the editor's problems), lets you mention files with `@` and attach a workspace skill from `.agents/skills/` with `/` (or lets the assistant ask to load one, every load asked), asks questions, edits files and runs commands with the user's approval (opt-in auto-approve in the user's own settings), works in Code, Architect or Debug mode, condenses long conversations, saves conversations per workspace, can undo the newest reply's file changes, can hand research to a read-only sub-agent, and can use tools from the user's own MCP servers (every call asked). What each phase built: [phase 1](docs/phase-1-chat-agent-core.md), [phase 2](docs/phase-2-tools-and-editing.md), [phase 3](docs/phase-3-agentic.md), [phase 4](docs/phase-4-multi-agent-and-mcp.md), [phase 5](docs/phase-5-other-hosts.md). Latest release: see [Releases](https://github.com/techflowasia/mittr-coder/releases).

## Layout

| Path | Purpose |
|---|---|
| [apps/extension](apps/extension) | VS Code extension (published artifact) |
| [packages/protocol](packages/protocol) | Shared message/event types |
| [apps/webview-ui](apps/webview-ui) | React + Vite chat UI shown in the Mittr Code tab (built into the extension) |
| [packages/cli](packages/cli) | The `mittr` command: the same assistant in a terminal (interactive or one shot). macOS and Linux; not published yet |
| [packages/host](packages/host) | Host logic with no editor (chat controller, modes, checkpoints, history, mentions, skills, MCP host) plus Node adapters in `src/node`. Must not import `vscode` |
| [packages/core](packages/core) | Host-agnostic agent core (ports, provider interface, agent loop, tools). Must not import `vscode` |

## Installing the VS Code extension

Install the [v0.10.1 release](https://github.com/techflowasia/mittr-coder/releases/tag/v0.10.1) from a downloaded local VSIX file:

```sh
code --install-extension ./mittr-coder-0.10.1.vsix
```

Or download it from GitHub and install it:

```sh
curl -fL -o mittr-coder-0.10.1.vsix https://github.com/techflowasia/mittr-coder/releases/download/v0.10.1/mittr-coder-0.10.1.vsix
code --install-extension ./mittr-coder-0.10.1.vsix
```

For VS Code Insiders, download the same VSIX using either method above, then install it with:

```sh
code-insiders --install-extension ./mittr-coder-0.10.1.vsix
```

For Antigravity IDE, download the VSIX file and install it via **Extensions** → `...` → **Install from VSIX...**, then reload the window (**Developer: Reload Window**). If you sign in with a Mittr account on Antigravity IDE, the Mittr server must allowlist `antigravity://techflow.mittr-coder/auth/callback` in `DESKTOP_REDIRECT_URIS` (see [docs/architecture.md](docs/architecture.md#10-request-for-the-mittr-team-sign-in-from-the-editor) and [docs/handover/001-antigravity-infra-action-plan.html](docs/handover/001-antigravity-infra-action-plan.html)).

Reload the editor after installation. Extensions are installed for the current user/profile rather than per project; VS Code has no npm-style global VSIX installation. See the [extension installation guide](apps/extension/README.md#installation) for requirements and the graphical installation option.

## Development

```sh
pnpm install
pnpm run compile   # build libs and the webview UI, then type check, lint and bundle the extension
pnpm test          # build libs and the web page, then run all tests (the host logic runs under plain mocha; only the VS Code adapters need a VS Code instance)
```

Press `F5` (`Fn+F5` on macOS) to launch an Extension Development Host.

Build the installable package:

```sh
pnpm run package
cd apps/extension && npx @vscode/vsce package --no-dependencies
```

## Using the CLI

```sh
pnpm run build:libs && pnpm --filter @mittr/cli run build
export ANTHROPIC_API_KEY=...                  # keys come from the environment only
node packages/cli/dist/bin.js                 # an interactive session in the current folder
node packages/cli/dist/bin.js -p "explain this folder"   # one shot
```

Settings are read from `~/.config/mittr/config.json` (the CLI never writes it, and refuses a file that other users can write): `provider`, `model`, `anthropic.baseUrl`, `openaiCompatible.baseUrl`, `openaiCompatible.apiKeyEnv`, `maxSteps`, `contextWindow`, `history.enabled`, `autoApprove.*` and `mcp.servers`, with the same meaning as the extension's settings. A folder must be trusted (a first-run question; `--trust` for one run only) before auto-approve, MCP servers or saved history apply. Everything printed is cleaned of terminal escape sequences. Approvals are asked as `Approve? [y/N]` and anything but y or yes rejects. In one-shot mode with no terminal, anything that needs your approval is rejected; the answer is on standard output and everything else on standard error. Commands in a session: `/help /new /mode /model /add /drop /skill /undo /history /open /stop /quit` (`/add` takes part of a file name: one match is attached, several are listed and `/add 2` picks one; `/skill` lists the skills in `.agents/skills/` and `/skill NAME` attaches one to your next message, in a trusted folder only; `mittr -p` attaches no skill). Run `mittr --help` for the options.

`mittr serve [--port N]` starts a local server for the current folder (same settings, keys and folder trust as above) and prints one address on standard output, `http://127.0.0.1:PORT/#token=…`, until Ctrl-C. Security notes: it listens on this computer only and cannot be told otherwise; the token is in the address's fragment and is needed for every API call, so do not share or paste the address; requests with a foreign `Host` or `Origin` are refused; one session per server. Open that address in a browser to use the same chat as the editor's sidebar view (build it first with `pnpm run build:ui`, which also writes the page into `packages/server/web`; without it the address shows a notice page). The page reads the token from the address and removes it from the address bar at once, keeps it in memory only, and stores nothing but your unsent draft (for that tab). It has the `@` file picker but no attach-active-file or selection (no editor), and if the token is wrong or the server is locked it says so instead of retrying. The API (`GET /api/events`, `POST /api/message`) can also be driven with curl.

## Installing the CLI

The `mittr` CLI requires Node.js 22 or newer on macOS or Linux. On Windows, install and run it inside WSL (see [Windows](#windows)). It is not published to a registry.

1. Download the CLI tarball (`mittr-0.10.1.tgz`) from the [v0.10.1 release](https://github.com/techflowasia/mittr-coder/releases/tag/v0.10.1).
2. In a terminal, change to the folder containing the downloaded file and install it:

   ```sh
   npm install -g ./mittr-0.10.1.tgz
   mittr --version
   ```

Alternatively, install the tarball directly from the GitHub release URL:

```sh
npm install -g https://github.com/techflowasia/mittr-coder/releases/download/v0.10.1/mittr-0.10.1.tgz
mittr --version
```

After installation, configure a provider key and start the CLI in your project folder, for example:

   ```sh
   export ANTHROPIC_API_KEY=your-api-key
   mittr
   ```

Run `mittr --help` for options, or `mittr -p "explain this folder"` for a one-shot prompt. See [Using the CLI](#using-the-cli) for settings and other features.

The tarball includes the bundled command and web page, with no dependencies or install scripts. To build it from a checkout instead, run `pnpm run package:cli`, then install `packages/cli/mittr-<version>.tgz` with `npm install -g`. Its version matches the extension's version. CI installs and tests the tarball on Node 22 and Node 24 (`pnpm --filter @mittr/cli run smoke` does the same locally).

## Windows

`mittr` does not run natively on Windows: it refuses to start there, because shell commands, MCP servers, the file-permission checks and the settings folder are written for macOS and Linux. The Linux build is the supported route on a Windows machine:

- **The terminal command and `mittr serve` through WSL (Windows Subsystem for Linux).** Inside a WSL distribution (Node 22 or newer) it is an ordinary Linux install: `npm install -g ./mittr-<version>.tgz`. Keep your projects and `~/.config/mittr` inside the WSL file system rather than under `/mnt/c`: mounted Windows drives by default report every file as writable by everyone, which the settings-file check refuses, and file access there is slow. For `mittr serve`, open the printed address in a browser on Windows; WSL 2 normally forwards `localhost`, and if it does not, use the address from inside WSL.
- **The VS Code extension** runs on Windows without the command tool and MCP servers. Use VS Code's *WSL* remote window (the extension then runs on the Linux side) to get them.

This route is expected to work because it is the Linux build, which is what CI tests (Ubuntu), but the project has no Windows or WSL machine and has not run it there. Native Windows support is not planned; it would be several changes (the settings folder and permission check, shell commands, MCP servers, signals, and a Windows CI job), see `docs/phase-5-other-hosts.md`.

## Checks

A GitHub Actions workflow ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs on every pull request and on every push to `develop`, from a clean checkout on Linux: frozen install, `pnpm run build:libs`, `pnpm run build:ui`, `pnpm run check-types`, `pnpm run lint`, `pnpm test` (the extension's tests run under a virtual display) and `openspec validate --strict --all`. Run the same locally with those commands. It is read-only (no secrets), pins Node, pnpm and the OpenSpec CLI, and never runs the live tests: those need provider keys and stay opt-in (`MITTR_LIVE=1`, see `.env.example`). To make the workflow a required check, turn on branch protection for `develop` in the repository settings and select the `checks` job.

The browser tests (`packages/cli/src/test/browser.e2e.test.ts`) open the web page in a headless Chrome against `mittr serve` with a fake provider. They need Google Chrome installed (they fail with a message if it is not found; `MITTR_SKIP_BROWSER=1` skips them loudly on your machine, and CI refuses that setting). Chrome runs with a fresh profile and no window; nothing is downloaded.

## Spec-driven workflow (OpenSpec)

Features are planned and tracked with [OpenSpec](https://github.com/Fission-AI/OpenSpec) (`npm install -g @fission-ai/openspec@latest`, Node 22.12+). Project constraints are in [openspec/config.yaml](openspec/config.yaml).

In Claude Code: `/openspec-explore` → `/openspec-propose <idea>` → `/openspec-apply-change` → `/openspec-archive-change`. Each change lives in `openspec/changes/<name>/`; archived changes update `openspec/specs/`.

Extension usage, safety model, settings, and installation: [apps/extension/README.md](apps/extension/README.md). Design and phases: [docs/architecture.md](docs/architecture.md). Release history: [apps/extension/CHANGELOG.md](apps/extension/CHANGELOG.md).
