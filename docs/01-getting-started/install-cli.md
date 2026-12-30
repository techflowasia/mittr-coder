# Installing the CLI

The `mittr` CLI requires Node.js 22 or newer on macOS or Linux. On Windows, install and run it inside WSL (see [Windows](#windows)). It is not published to a registry.

1. Download the CLI tarball (`mittr-0.13.1.tgz`) from the [v0.13.1 release](https://github.com/techflowasia/mittr-coder/releases/tag/v0.13.1). Its SHA-256 is `9a1edba5b564aeea2b3b0279a5e566e41de2be08684e4351089ec9d29a90747b`; compare it with `shasum -a 256`. The CLI passed its packaged smoke check on Node 22 and 24 but was not exercised against a real model in this release's acceptance.
2. In a terminal, change to the folder containing the downloaded file and install it:

   ```sh
   npm install -g ./mittr-0.13.1.tgz
   mittr --version
   ```

Alternatively, install the tarball directly from the GitHub release URL:

```sh
npm install -g https://github.com/techflowasia/mittr-coder/releases/download/v0.13.1/mittr-0.13.1.tgz
mittr --version
```

After installation, configure a provider key and start the CLI in your project folder, for example:

   ```sh
   export ANTHROPIC_API_KEY=your-api-key
   mittr
   ```

Run `mittr --help` for options, or `mittr -p "explain this folder"` for a one-shot prompt. See [Using the CLI](../02-using/cli.md) for settings and other features.

The tarball includes the bundled command and web page, with no dependencies or install scripts. To build it from a checkout instead, run `pnpm run package:cli`, then install `packages/cli/mittr-<version>.tgz` with `npm install -g`. Its version matches the extension's version. CI installs and tests the tarball on Node 22 and Node 24 (`pnpm --filter @mittr/cli run smoke` does the same locally).

## Windows

`mittr` does not run natively on Windows: it refuses to start there, because shell commands, MCP servers, the file-permission checks and the settings folder are written for macOS and Linux. The Linux build is the supported route on a Windows machine:

- **The terminal command and `mittr serve` through WSL (Windows Subsystem for Linux).** Inside a WSL distribution (Node 22 or newer) it is an ordinary Linux install: `npm install -g ./mittr-<version>.tgz`. Keep your projects and `~/.config/mittr` inside the WSL file system rather than under `/mnt/c`: mounted Windows drives by default report every file as writable by everyone, which the settings-file check refuses, and file access there is slow. For `mittr serve`, open the printed address in a browser on Windows; WSL 2 normally forwards `localhost`, and if it does not, use the address from inside WSL.
- **The VS Code extension** runs on Windows without the command tool and MCP servers. Use VS Code's *WSL* remote window (the extension then runs on the Linux side) to get them.

This route is expected to work because it is the Linux build, but the project has no Windows or WSL machine and has not run it there. Native Windows support is not planned; it would be several changes (the settings folder and permission check, shell commands, MCP servers, signals, and Windows validation), see `docs/05-history/phase-5-other-hosts.md`.
