# Change Log

All notable changes to the "mittr-coder" extension will be documented in this file.

The format is based on [Keep a Changelog](http://keepachangelog.com/).

## [Unreleased]

### Added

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
