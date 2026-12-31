# Installing the extension

Current release: v0.13.1. Compatibility and the per-version install history are in [install-history.md](../06-records/install-history.md).

## Requirements

- VS Code API 1.107.0 or newer (`engines.vscode: ^1.107.0`, unchanged in v0.13.1). The earlier v0.11.4 release required 1.146.0 or newer.
- An API key for Anthropic, or an OpenAI-compatible server (a local one needs no key), or a Mittr account.
- macOS or Linux to run commands (the rest works anywhere VS Code does).

## Installation methods

### Visual Studio Code Marketplace

Open the Extensions view, search for **Mittr Coder**, and choose **Install**; or run:

```sh
code --install-extension techflowasia.mittr-coder
```

### Open VSX

In an editor that uses [Open VSX](https://open-vsx.org/extension/techflowasia/mittr-coder), open the Extensions view, search for `techflowasia.mittr-coder`, and choose **Install**. Not every VS Code-based editor uses Open VSX; if the extension is not listed, install the VSIX file.

### VSIX file

Use this for a specific version, or for an editor that uses neither registry. Download the file from the [v0.13.1 release](https://github.com/techflowasia/mittr-coder/releases/tag/v0.13.1), or run:

```sh
curl -fL -o mittr-coder-0.13.1.vsix \
  https://github.com/techflowasia/mittr-coder/releases/download/v0.13.1/mittr-coder-0.13.1.vsix
```

Then install it from the folder that holds the file:

```sh
code --install-extension ./mittr-coder-0.13.1.vsix
```

For other versions, see [Releases](https://github.com/techflowasia/mittr-coder/releases). If a release has no attached file, build it from the tag (see [development.md](../03-contributing/development.md)).

### VS Code Insiders

Download the VSIX file as above, then run:

```sh
code-insiders --install-extension ./mittr-coder-0.13.1.vsix
```

### Antigravity IDE

See [Antigravity IDE and sign-in callback](../06-records/install-history.md#antigravity-ide-and-sign-in-callback). The engine note there applies to the VSIX from the release page.

## After installation

- **Reload the editor.**
- The extension is installed for the current user or profile, not per project. VS Code has no npm-style global VSIX installation.
- Meeting the engine requirement does not mean that an editor build was tested. For what was tested in each version, see [Release records](../06-records/install-history.md#release-records).
