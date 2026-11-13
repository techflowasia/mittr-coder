# Mittr Coder

Mittr Assistant for Developer — a VS Code extension.

> Early development (v0.0.1). Phase 1: a chat tab with streaming replies and editor context.

## Features

- **Mittr Code: Open Chat** — opens the **Mittr Code** tab beside your editor (also the chat button in the editor title bar). Streaming replies with markdown and code blocks, a Stop button, New chat, and a provider/model picker.
- **Mittr Code: Set API Key** / **Mittr Code: Clear API Key** — keys are kept in VS Code's secret storage, one per provider, and are never shown in the chat UI, settings, or logs.
- **Editor context** — the active file and your current selection are offered as chips above the message box; remove a chip to leave it out. `.env*`, key and certificate files, files outside the workspace, and binary files are never attached. Attached content is capped at 20,000 characters per message.
- **Mittr Coder: Hello** — prompts for your name and greets you with a notification.

### Quick start

1. Run **Mittr Code: Set API Key** and pick a provider (Anthropic, or OpenAI-compatible).
2. Run **Mittr Code: Open Chat** and ask a question.

For a local server such as Ollama, choose **OpenAI-compatible**, set `mittrCoder.openaiCompatible.baseUrl` (for example `http://localhost:11434/v1`) and a model name; no key is needed for localhost.

Run it from the Command Palette (`Cmd+Shift+P` on macOS, `Ctrl+Shift+P` on Windows and Linux) and choose **Mittr Coder: Hello**.

## Requirements

- VS Code 1.146.0 or newer.

## Installation

The extension is distributed as a `.vsix` file.

1. Download the latest `mittr-coder-<version>.vsix` from the [Releases](https://github.com/techflowasia/mittr-coder/releases) page.
2. Install it:
   ```sh
   code --install-extension mittr-coder-<version>.vsix
   ```
   or in VS Code open Extensions → `...` → **Install from VSIX...**
3. Reload the window (**Developer: Reload Window**).

## Extension Settings

| Setting | Default | Purpose |
|---|---|---|
| `mittrCoder.provider` | `anthropic` | `anthropic` or `openai-compatible` |
| `mittrCoder.model` | `claude-sonnet-5-5` | Model name sent to the provider |
| `mittrCoder.anthropic.baseUrl` | empty | Override the Anthropic API address (HTTPS, or HTTP for localhost) |
| `mittrCoder.openaiCompatible.baseUrl` | empty | Address of an OpenAI-compatible server, including `/v1` |

## Development

```sh
pnpm install
pnpm run compile   # from the repo root: build libs and the webview UI, then type check, lint and bundle
pnpm test          # run the extension tests in a VS Code test instance
```

Press `F5` (`Fn+F5` on macOS) to launch an Extension Development Host.

To build the installable package:

```sh
npx @vscode/vsce package --no-dependencies
```

## Feedback

Found a problem? Open an issue at [github.com/techflowasia/mittr-coder/issues](https://github.com/techflowasia/mittr-coder/issues).

## Release Notes

See [CHANGELOG.md](CHANGELOG.md).
