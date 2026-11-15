# Mittr Coder

AI Coding Assistant Platform. The VS Code extension is the first host; the agent core is host-agnostic so it can later power a CLI or web app.

See [docs/architecture.md](docs/architecture.md) for the design and phased plan.

**Status:** Phases 1 and 2 are complete: the chat tab streams replies with editor context, reads the project, asks questions, and edits files and runs commands with the user's approval (opt-in auto-approve in the user's own settings). Phase 3 (history, condensing, modes, mentions, diagnostics) is next. What each phase built: [phase 1](docs/phase-1-chat-agent-core.md), [phase 2](docs/phase-2-tools-and-editing.md).

## Layout

| Path | Purpose |
|---|---|
| [apps/extension](apps/extension) | VS Code extension (published artifact) |
| [packages/protocol](packages/protocol) | Shared message/event types |
| [apps/webview-ui](apps/webview-ui) | React + Vite chat UI shown in the Mittr Code tab (built into the extension) |
| [packages/core](packages/core) | Host-agnostic agent core (ports, provider interface, agent loop, tools). Must not import `vscode` |

## Development

```sh
pnpm install
pnpm run compile   # build libs and the webview UI, then type check, lint and bundle the extension
pnpm test          # build libs, then run all tests
```

Press `F5` (`Fn+F5` on macOS) to launch an Extension Development Host.

Build the installable package:

```sh
cd apps/extension && npx @vscode/vsce package --no-dependencies
```

## Spec-driven workflow (OpenSpec)

Features are planned and tracked with [OpenSpec](https://github.com/Fission-AI/OpenSpec) (`npm install -g @fission-ai/openspec@latest`, Node 22.12+). Project constraints are in [openspec/config.yaml](openspec/config.yaml).

In Claude Code: `/openspec-explore` → `/openspec-propose <idea>` → `/openspec-apply-change` → `/openspec-archive-change`. Each change lives in `openspec/changes/<name>/`; archived changes update `openspec/specs/`.

Extension usage and installation: [apps/extension/README.md](apps/extension/README.md).
