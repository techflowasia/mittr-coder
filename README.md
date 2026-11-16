# Mittr Coder

AI Coding Assistant Platform. The VS Code extension is the first host; the agent core is host-agnostic so it can later power a CLI or web app. In the extension an assistant (your own Anthropic or OpenAI-compatible provider) chats beside your editor, reads your project, edits files, and runs commands, with your approval for every change.

See [docs/architecture.md](docs/architecture.md) for the design and phased plan.

**Status:** Phases 1 to 4 are complete. The chat tab streams replies with editor context, reads the project (including the editor's problems), lets you mention files with `@`, asks questions, edits files and runs commands with the user's approval (opt-in auto-approve in the user's own settings), works in Code, Architect or Debug mode, condenses long conversations, saves conversations per workspace, can undo the newest reply's file changes, can hand research to a read-only sub-agent, and can use tools from the user's own MCP servers (every call asked). What each phase built: [phase 1](docs/phase-1-chat-agent-core.md), [phase 2](docs/phase-2-tools-and-editing.md), [phase 3](docs/phase-3-agentic.md), [phase 4](docs/phase-4-multi-agent-and-mcp.md). Latest release: see [Releases](https://github.com/techflowasia/mittr-coder/releases).

## Layout

| Path | Purpose |
|---|---|
| [apps/extension](apps/extension) | VS Code extension (published artifact) |
| [packages/protocol](packages/protocol) | Shared message/event types |
| [apps/webview-ui](apps/webview-ui) | React + Vite chat UI shown in the Mittr Code tab (built into the extension) |
| [packages/host](packages/host) | Host logic with no editor (chat controller, modes, checkpoints, history, mentions, MCP host) plus Node adapters in `src/node`. Must not import `vscode` |
| [packages/core](packages/core) | Host-agnostic agent core (ports, provider interface, agent loop, tools). Must not import `vscode` |

## Development

```sh
pnpm install
pnpm run compile   # build libs and the webview UI, then type check, lint and bundle the extension
pnpm test          # build libs, then run all tests (the host logic runs under plain mocha; only the VS Code adapters need a VS Code instance)
```

Press `F5` (`Fn+F5` on macOS) to launch an Extension Development Host.

Build the installable package:

```sh
pnpm run package
cd apps/extension && npx @vscode/vsce package --no-dependencies
```

## Spec-driven workflow (OpenSpec)

Features are planned and tracked with [OpenSpec](https://github.com/Fission-AI/OpenSpec) (`npm install -g @fission-ai/openspec@latest`, Node 22.12+). Project constraints are in [openspec/config.yaml](openspec/config.yaml).

In Claude Code: `/openspec-explore` → `/openspec-propose <idea>` → `/openspec-apply-change` → `/openspec-archive-change`. Each change lives in `openspec/changes/<name>/`; archived changes update `openspec/specs/`.

Extension usage, safety model, settings, and installation: [apps/extension/README.md](apps/extension/README.md). Design and phases: [docs/architecture.md](docs/architecture.md). Release history: [apps/extension/CHANGELOG.md](apps/extension/CHANGELOG.md).
