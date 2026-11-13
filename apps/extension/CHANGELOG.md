# Change Log

All notable changes to the "mittr-coder" extension will be documented in this file.

The format is based on [Keep a Changelog](http://keepachangelog.com/).

## [Unreleased]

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
