# Security policy

## Supported versions

Security fixes go into the latest released version of the Mittr Coder extension and the `mittr` CLI. Older versions are not patched; update to the latest [release](https://github.com/techflowasia/mittr-coder/releases).

## Reporting a vulnerability

Please do not open a public issue that describes a vulnerability, and do not post exploit details, tokens, or logs containing secrets.

1. If the repository's **Security** tab shows **Report a vulnerability**, use it. That sends a private report to the maintainers.
2. If it does not, open a public issue titled "Security contact request" with no technical details. A maintainer will reply with a private way to send the report.

Include, as far as you can: the affected version, what you did, what you expected, and what happened. Say whether it needs a particular editor, operating system, or setting.

This project has no bug bounty and no guaranteed response time. Maintainers will acknowledge a report as soon as they can.

## What to report

Examples that count: the extension or CLI exposing an API key or sign-in token, running a tool or command without the approval the user configured, writing outside the workspace, or an unsafe sign-in callback.

## Handling secrets

- API keys come from the environment (CLI) or VS Code secret storage (extension). They are not read from the repository.
- Never commit `.env` files, tokens, or keys. If you committed one by mistake, revoke it first, then tell a maintainer.
- Maintainers check for committed secrets by running [gitleaks](https://github.com/gitleaks/gitleaks) by hand with the repository's `.gitleaks.toml` (`gitleaks git -c .gitleaks.toml .`). It is not run automatically, and GitHub secret scanning and push protection are not enabled on this repository at the time of writing, so do not assume a leaked secret will be caught for you.
