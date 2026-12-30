# Contributing

Thanks for helping with Mittr Coder. This file covers setup, checks, and how changes are reviewed. The repository layout is in [docs/03-contributing/architecture.md](docs/03-contributing/architecture.md).

## Setup

You need Node.js 22 or newer and pnpm (the version is pinned in `package.json` under `packageManager`).

```sh
pnpm install
pnpm --filter @mittr/cli exec playwright-core install --no-shell chromium
pnpm run compile   # build the libraries and webview, type-check, lint, bundle the extension
pnpm test          # build, then run all tests
```

Press `F5` (`Fn+F5` on macOS) to start an Extension Development Host. Browser tests use Playwright-managed Chromium. See the [README](README.md) for setup and troubleshooting. Only direct local test runs allow `MITTR_SKIP_BROWSER=1`.

## Checks before you open a pull request

CI runs locally only. Do not dispatch GitHub Actions or wait for remote CI checks; run the repository checks yourself:

```sh
pnpm run ci:local
```

Report what you ran and what you did not run in the pull request. Do not describe a check as passed if you did not run it.

## Branches and pull requests

- Branch from an up-to-date `develop`: `git fetch origin && git switch develop && git pull --ff-only origin develop`, then `git switch -c feat/<name>` (or `fix/`, `docs/`, `chore/`).
- Keep unrelated changes out of the branch.
- Open the pull request against `develop`. Say what changed, why, and how you checked it.
- Maintainers merge; do not merge your own pull request unless a maintainer asked you to.

## Spec-driven changes (OpenSpec)

Features and behaviour changes are planned with [OpenSpec](https://github.com/Fission-AI/OpenSpec) under `openspec/`. Setup is in [docs/03-contributing/openspec.md](docs/03-contributing/openspec.md). Before opening a pull request that touches a change, run:

```sh
openspec validate --strict --all
```

When a spec should be reviewed before code, send the proposal, specs, design, and tasks in a first pull request with no implementation. Implementation goes in a separate pull request after the spec is merged.

## Releases

Releases are prepared and published by maintainers by hand. The procedure is in [docs/04-release/releasing.md](docs/04-release/releasing.md). Do not tag, publish, or upload release files from a contribution.

## Secrets and personal data

- Never commit `.env`, API keys, tokens, or key files. Keys come from the environment or VS Code secret storage.
- Do not put home-directory paths, account names, or email addresses in docs, tests, or logs.
- Before opening a pull request you can scan your changes with `gitleaks git -c .gitleaks.toml .` if you have gitleaks installed. It is not part of CI.
- Test values that look like secrets must be obviously fake. If gitleaks flags a made-up test value, do not weaken the config broadly; ask a maintainer before adding a path to `.gitleaks.toml`.
- Report vulnerabilities as described in [SECURITY.md](SECURITY.md), not in a public issue.

## License

By contributing you agree that your contribution is licensed under the [MIT License](LICENSE) used by this repository.
