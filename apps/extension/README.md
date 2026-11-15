# Mittr Coder

Mittr Assistant for Developer — a VS Code extension.

> Early development. The chat tab streams replies, attaches editor context, reads your project, and can edit files, create new ones, and run commands when you approve each one.

## Features

- **Mittr Code: Open Chat** — opens the **Mittr Code** tab beside your editor (also the chat button in the editor title bar). Streaming replies with markdown and code blocks, a Stop button, New chat, and a provider/model picker.
- **Mittr Code: Set API Key** / **Mittr Code: Clear API Key** — keys are kept in VS Code's secret storage, one per provider, and are never shown in the chat UI, settings, or logs.
- **Editor context** — the active file and your current selection are offered as chips above the message box; remove a chip to leave it out. `.env*`, key and certificate files, files outside the workspace, and binary files are never attached. Attached content is capped at 20,000 characters per message.
- **Reads your project** — the assistant can open files (`read_file`), list folders (`list_files`) and search text (`search_files`) in the first workspace folder, so it can answer questions about code you have not attached. Each use appears as a small card in the conversation (for example "Read src/app.ts") that shows what it did and whether it worked, never the file's text. It reads unsaved changes from open editors, leaves files ignored by `.gitignore` out of folder listings and searches, and cannot read anything outside the workspace. **A file that may contain secrets (`.env*`, keys, certificates) is read only if you approve that exact read:** a card shows the file and where its text would be sent (the provider and its host), with Reject selected by default, and the message box is off until you answer. There is no "remember this".
- **Edits** — the assistant can change an existing file with `edit_file` (replace one exact piece of text) and create a new one with `write_file`. **You approve every change:** a card shows the file and the exact change as a diff (removed lines marked `-`, added lines `+`, with a few lines around them; a long change is cut and says by how much), with Reject selected by default. If the text to replace is not in the file, or matches more than once, the call fails and you are not asked. If the file changes after you were shown the diff, nothing is written. A file open in an editor is changed in that editor, so you can undo it with Ctrl/Cmd+Z and your unsaved text is kept (the file is saved only if it had no unsaved changes). Files that may contain secrets (`.env*`, keys, certificates) cannot be changed or created, and nothing outside the workspace can. There is no "remember this" button on a card.
- **Auto-approve (off by default)** — to ask less, you can approve some kinds of call in advance, in your own user settings: `mittrCoder.autoApprove.editFile` (edits to existing files), `mittrCoder.autoApprove.createFile` (new files), and `mittrCoder.autoApprove.commands` (a list of commands, each matched against the whole command exactly; an entry may only be one line of letters, digits, spaces and `_ . / : = @ % + , -`, anything else is ignored, so `npm test` never approves `npm test; rm -rf ~`). These settings only work at the user level: a workspace cannot turn them on, nothing is approved in advance in a workspace you have not trusted, reading a secret-looking file is never approved in advance, and at most 20 calls are approved this way for one message (then the next asks). While any is on, a bar above the message box says so, a card approved this way says "Approved automatically", and **Ask me every time** turns it off for the tab at once (**Resume** turns it back on). **Read this before you turn it on:** you do not see an automatic edit before it happens, and if you also approve a command that runs project code (such as `npm test`), the assistant can edit code and run it with no one looking.
- **Commands** — the assistant can run one shell command at a time in the workspace folder with `run_command` (for example to run your tests). **You approve every command:** a card shows the exact command as plain text and in full, the folder it runs in, the time limit, that it runs on your computer with your permissions, and where its output is sent (the provider and its host), with Reject selected by default. A command with empty text, more than 2,000 characters, or characters that could hide what it does (control, invisible, or text-direction characters) is refused without asking. The command gets no input, so it cannot wait for you; it runs with only a few harmless environment variables (`PATH`, `HOME`, `USER`, `LANG`, and similar), so your API keys and tokens are not visible to it; it is stopped after 60 seconds unless the assistant asks for up to 300; and Stop ends it and everything it started. The assistant gets the exit code and the last 30,000 characters of output; the card shows how the command ended, not its output. Commands that need credentials from your environment (an ssh agent, a registry token) will fail. There is no "remember this" button on a card, and no Windows support yet.
- **History** — your conversations are saved for each workspace in the editor's own storage (outside your project, never in the repository), and the **History** button next to New chat lists them (title, time, number of messages) so you can open one and carry on, delete one, or delete all (it asks twice). Conversations are saved after every reply, when you press New chat, and when you close the tab. API keys are never saved; the content of a secret-looking file you approved the assistant reading is not saved (a note takes its place); every saved tool result is cut to 4,000 characters; at most 50 conversations are kept per workspace, and a very long one keeps its newest turns. Nothing is saved when no folder is open, the workspace is not trusted, or `mittrCoder.history.enabled` is off (turning it off deletes nothing; **Delete all** does). A conversation you open continues with the same history as before, and the provider and model stay what you have chosen now.
- **Questions** — the assistant can ask you a question (with suggested answers if it likes) in a card in the chat. You can answer, pick a suggestion, or decline. Your answer is sent to the model, so do not type secrets; the assistant is told never to ask for them.
- **Waiting for you** — while it waits and the tab is behind, the tab title shows a count and a notification offers to bring the tab back. Stop ends the wait.
- **Step limit** — while it uses tools, the assistant stops after `mittrCoder.maxSteps` requests (default 25) for one message and tells you; send a message to continue. Stop ends it at once.
- **Mittr Coder: Hello** — prompts for your name and greets you with a notification.

### Quick start

1. Run **Mittr Code: Set API Key** and pick a provider (Anthropic, or OpenAI-compatible).
2. Run **Mittr Code: Open Chat** and ask a question.

For a local server such as Ollama, choose **OpenAI-compatible**, set `mittrCoder.openaiCompatible.baseUrl` (for example `http://localhost:11434/v1`) and a model name; no key is needed for localhost.

**Privacy:** saved conversations are text on your disk: what you typed, what the assistant said, and the start of each tool result (a command's output within 4,000 characters, a file you attached or the assistant read). Secrets that you or a command put in that text are not removed, so use **Delete all** (or turn history off) in a workspace where that matters. What the assistant reads with a tool, like an attached file, is sent to the provider you configured (Anthropic, or your OpenAI-compatible server), and so is any file you approve it to read, any answer you give it, and the output of any command you approve (a command can read any file you can, so read the command before you approve it). Do not point it at a workspace whose contents you may not send there.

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
| `mittrCoder.maxSteps` | `25` | Most requests the assistant may make for one message while it uses tools (a whole number of at least 1) |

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
