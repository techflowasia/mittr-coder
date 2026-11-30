# Design

## Context

`vsce package` on develop reports one warning: no `LICENSE`. The manifest has `name`, `displayName`, `publisher` (`techflow`), `repository`, `categories` and `icon`, but no `license`, `bugs`, `homepage` or `keywords`. The README installs from a downloaded `.vsix`. The Marketplace publisher `techflow` does not exist yet, so the extension is not listed.

## Decisions

### MIT license, chosen by the owner
The owner chose MIT. The license is declared with `license: "MIT"` and a `LICENSE` file. Because `vsce` looks for the file next to `package.json`, the extension folder needs its own copy; the root copy covers the repository. The two files are identical, and a manifest test checks that.

### Copyright holder "Techflow"
The repository does not say who holds the copyright. The license uses "Techflow", the same name as the Marketplace publisher, with year 2026. The owner must confirm the legal name before publishing; it is a one-line edit in both files.

### Marketplace first in the README, `.vsix` kept
After publishing, the Marketplace is the easiest way to install. The `.vsix` steps stay for other editors (Antigravity IDE, VS Code Insiders with a specific build), and for installing a particular version. The wording does not claim the extension is already listed: it is merged now and the publishing step is run by the owner, so the Installation text is written for the moment the listing exists and the release notes for that version say so.

### Publishing stays a manual step
Creating the publisher and the access token needs the owner's Microsoft and Azure DevOps accounts, and publishing is public and hard to undo, so it is not automated and not done by this change. `docs/releasing.md` gains a step that lists what the owner does, with the token read from the environment, never written to the repository. GitHub Actions is blocked by billing, so no workflow is added.

### Keywords
`keywords` are the terms people search for: `ai`, `chat`, `assistant`, `agent`, `coding`, `mittr`, `llm`, `anthropic`, `openai`. They must stay accurate to what the extension does.

## Risks

- A publisher name that is already taken on the Marketplace would force a different `publisher`, which changes the extension id and the sign-in redirect address (`vscode://techflow.mittr-coder/auth/callback`) that the Mittr server allowlists. Create the publisher before relying on this id.
- Publishing makes the extension public. The repository is private; the `.vsix` contains the built extension, not the source.
