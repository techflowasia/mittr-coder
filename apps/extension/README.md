# Mittr Coder

Mittr Assistant for Developer — a VS Code extension. A chat opened from the Mittr Code Activity Bar icon where an AI assistant (your own Anthropic or OpenAI-compatible provider, or a Mittr account) can read your project, edit files, and run commands **with your approval**.

> Early development (version 0.x). It works end to end, but settings and behavior may still change between releases. Read the [safety summary](#safety) before you turn on auto-approve.

## Quick start

1. Run **Mittr Code: Sign In** and sign in with your Mittr account.
2. The chat opens by itself each time the editor starts or reloads. If you closed it, click the **Mittr Code** Activity Bar icon or run **Mittr Code: Open Chat**, choose a model and ask a question.

To use Anthropic instead, set `mittrCoder.provider` to `anthropic`, run **Mittr Code: Set API Key**, and select your model. For a local server such as Ollama, choose **OpenAI-compatible**, set `mittrCoder.openaiCompatible.baseUrl` (for example `http://localhost:11434/v1`) and a model name; no key is needed for localhost.

## Requirements

- VS Code API 1.107.0 or newer (`engines.vscode: ^1.107.0`).
- A Mittr account, an Anthropic API key, or an OpenAI-compatible server.
- macOS or Linux to run commands (the rest works anywhere VS Code does).

## Install

From the Visual Studio Code Marketplace, search for **Mittr Code** or run:

```sh
code --install-extension techflowasia.mittr-coder
```

Install from a release file, Open VSX, editor builds and specific versions: [docs/01-getting-started/install-extension.md](https://github.com/techflowasia/mittr-coder/blob/docs/reorganize/docs/01-getting-started/install-extension.md). Compatibility and per-version history: [docs/06-records/install-history.md](https://github.com/techflowasia/mittr-coder/blob/docs/reorganize/docs/06-records/install-history.md).

## What it can do

The chat streams replies and can read your project, mention files with `@`, attach skills with `/`, run modes (Code, Architect, Debug), use MCP servers you configure, undo its own file changes, and save conversations per workspace. Full list: [docs/02-using/features.md](https://github.com/techflowasia/mittr-coder/blob/docs/reorganize/docs/02-using/features.md).

Sign-in details (which server, what leaves your machine): [docs/01-getting-started/sign-in.md](https://github.com/techflowasia/mittr-coder/blob/docs/reorganize/docs/01-getting-started/sign-in.md).

## Safety

Nothing that changes your files or runs on your computer happens without your approval, unless you turn on auto-approve in your own user settings. Every edit, file creation and command shows you the exact change first. Auto-approve, commands and secret-file reads are described in [docs/02-using/safety-and-approvals.md](https://github.com/techflowasia/mittr-coder/blob/docs/reorganize/docs/02-using/safety-and-approvals.md). History and what is saved: [docs/02-using/history-and-privacy.md](https://github.com/techflowasia/mittr-coder/blob/docs/reorganize/docs/02-using/history-and-privacy.md).

## Extension Settings

| Setting | Default | Purpose |
|---|---|---|
| `mittrCoder.provider` | `mittr` | `anthropic`, `openai-compatible` or `mittr` (sign in with your Mittr account) |
| `mittrCoder.mittr.environment` | `prod` | Which Mittr server to sign in to: `prod`, `dev` or `local` (user settings only) |
| `mittrCoder.model` | `claude-sonnet-5-5` | Model name sent to the provider |
| `mittrCoder.anthropic.baseUrl` | empty | Override the Anthropic API address (HTTPS, or HTTP for localhost) |
| `mittrCoder.openaiCompatible.baseUrl` | empty | Address of an OpenAI-compatible server, including `/v1` |
| `mittrCoder.mcp.servers` | `{}` | MCP servers to start as local programs (user settings only) |
| `mittrCoder.contextWindow` | `100000` | The context window of your model, in tokens (at least 4000) |
| `mittrCoder.maxSteps` | `25` | Most requests the assistant may make for one message while it uses tools (at least 1) |
| `mittrCoder.history.enabled` | `true` | Save conversations per workspace |
| `mittrCoder.suggestions.enabled` | `false` | Show up to three suggested next prompts after a reply (user settings only; each suggestion costs one extra request) |
| `mittrCoder.autoApprove.editFile` | `false` | Approve edits to existing files in advance (user settings only) |
| `mittrCoder.autoApprove.createFile` | `false` | Approve new files in advance (user settings only) |
| `mittrCoder.autoApprove.commands` | `[]` | Exact commands that run without a question (user settings only) |

Full settings guide: [docs/01-getting-started/settings.md](https://github.com/techflowasia/mittr-coder/blob/docs/reorganize/docs/01-getting-started/settings.md).

## Development

See [docs/03-contributing/development.md](https://github.com/techflowasia/mittr-coder/blob/docs/reorganize/docs/03-contributing/development.md) and [docs/03-contributing/checks.md](https://github.com/techflowasia/mittr-coder/blob/docs/reorganize/docs/03-contributing/checks.md).

## Feedback

Found a problem? Open an issue at [github.com/techflowasia/mittr-coder/issues](https://github.com/techflowasia/mittr-coder/issues). Report vulnerabilities as described in [SECURITY.md](https://github.com/techflowasia/mittr-coder/blob/docs/reorganize/SECURITY.md).

## Release Notes

See [CHANGELOG.md](CHANGELOG.md) and the [Releases](https://github.com/techflowasia/mittr-coder/releases) page.

## License

[MIT](LICENSE)
