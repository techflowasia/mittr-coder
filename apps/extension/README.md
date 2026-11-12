# Mittr Coder

Mittr Assistant for Developer — a VS Code extension.

> Early development (v0.0.1). The extension currently ships a single example command.

## Features

- **Mittr Coder: Hello** — prompts for your name and greets you with a notification.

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

This extension does not contribute any settings yet.

## Development

```sh
pnpm install
pnpm run compile   # type check, lint and bundle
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
