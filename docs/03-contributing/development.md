# Development

```sh
pnpm install
pnpm --filter @mittr/cli exec playwright-core install --no-shell chromium
pnpm run compile   # build libs and the webview UI, then type check, lint and bundle the extension
pnpm test          # build libs and the web page, then run all tests (the host logic runs under plain mocha; only the VS Code adapters need a VS Code instance)
```

Press `F5` (`Fn+F5` on macOS) to launch an Extension Development Host. See [CONTRIBUTING.md](../../CONTRIBUTING.md) for branches and checks, and [SECURITY.md](../../SECURITY.md) to report a vulnerability.

Build the installable package:

```sh
pnpm run package
cd apps/extension && npx @vscode/vsce package --no-dependencies
```

## Extension tests and live tests
Opt-in live tests against a real provider: copy `.env.example` to `.env`, then `set -a; source .env; set +a; cd packages/host && MITTR_LIVE=1 pnpm test`. `MITTR_PROVIDER` selects `anthropic` or `openai-compatible`. The extension itself never reads `.env`.
