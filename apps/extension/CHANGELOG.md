# Change Log

All notable changes to the "mittr-coder" extension will be documented in this file.

The format is based on [Keep a Changelog](http://keepachangelog.com/).

## [Unreleased]

### Added

- Conversation history: conversations are saved per workspace in the editor's own storage and listed under a new **History** button (open, delete, delete all). Keys and the content of secret-looking files are never saved, every saved tool result is cut to 4,000 characters, at most 50 conversations are kept, and saving can be turned off with `mittrCoder.history.enabled`.
- New chat while a reply is running now waits for the reply to end before it clears, so the old reply can no longer reappear in the new conversation's history.
- Opt-in auto-approve, off by default, in your own user settings: `mittrCoder.autoApprove.editFile`, `mittrCoder.autoApprove.createFile`, and `mittrCoder.autoApprove.commands` (exact whole-command matches, simple entries only). A workspace cannot turn it on, it does nothing in an untrusted workspace, it never covers reading secret-looking files, and it stops after 20 automatic approvals for one message. A bar shows when it is on, with **Ask me every time**, and cards approved this way say "Approved automatically".
- The assistant can run shell commands with `run_command` (macOS and Linux). Each command is shown in full and needs your approval every time; Reject is the default. Commands run in the workspace folder with no input and without your API keys in their environment, are stopped after 60 seconds by default (up to 300), and are stopped, with everything they started, by Stop. Commands that could hide what they do are refused before you are asked. The assistant sees the exit code and the end of the output; the card does not show the output.
- The assistant can edit files and create new ones with `edit_file` and `write_file`. Each change is shown as an exact diff and needs your approval every time; Reject is the default. A change that cannot apply fails without asking, nothing is written if the file changed after the diff was shown, and files open in an editor are changed through the editor so undo works. Secret-looking files and paths outside the workspace cannot be changed.
- The assistant asks before reading a secret-looking file (`.env*`, keys, certificates) instead of refusing: an approval card shows the file and where the text would be sent, Reject is the default, and each read needs its own approval.
- `ask_user`: the assistant can ask you a question in the chat, with suggested answers; you can answer or decline.
- Tool cards have `waiting` and `declined` states. The message box is off while the assistant waits for you, the tab title shows a count, and a notification appears when the tab is behind.
- The assistant can use tools. Read-only `read_file`, `list_files` and `search_files` let it look at the workspace; each use shows as a card in the chat. Works with both providers.
- `mittrCoder.maxSteps` (default 25) limits how many requests the assistant makes for one message while it uses tools.
- Reads unsaved editor text, honors `.gitignore`, refuses paths outside the workspace and secret-looking files (`.env*`, keys, certificates).
- Opt-in live test for tool use (`MITTR_LIVE=1`).

## [0.1.1]

### Fixed

- Anthropic base URL that already ends in `/v1` no longer produces `/v1/v1/messages` (HTTP 404).

## [0.1.0]

### Added

- Mittr Code chat tab (React webview) with streaming replies, Stop, model switching, and editor context chips.
- Anthropic and OpenAI-compatible providers; API keys kept in VS Code secret storage.

### Added

- `Mittr Coder: Hello` command that asks for a name and shows a greeting.
- Extension tests covering activation and the hello command.
