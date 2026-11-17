# Proposal

## Why

`mittr` and `mittr serve` can only be run from a clone of the repository: it has to be built with the whole workspace first, and the command needs the workspace's packages next to it. Nobody can be handed the terminal or browser host as a file, the way the extension is handed out as a `.vsix`. A spike showed the compiled command bundles into a single file of about 500 KB with no runtime dependencies, and the web page is a small folder next to it, so one tarball can carry everything.

## What Changes

- A build that packs `mittr` into one installable tarball: the command as a single bundled file, the web page, and a `package.json` that names the command, the supported Node versions and the version. It has no dependencies and no install scripts, so installing it runs nothing and fetches nothing.
- The tarball installs with `npm install -g ./mittr-<version>.tgz` and gives the `mittr` command, including `mittr serve` with the page.
- The command's version is the same as the extension's, kept equal by a check, so one release carries both files.
- A check in CI installs the tarball into a clean folder and runs it (version, help, and `mittr serve` serving the page and refusing a request without the token), on Node 22 and on Node 24.
- The tarball is attached to the GitHub release next to the `.vsix`, by hand as before; nothing is published to a registry.
- The README says how to install it.

## Capabilities

### New Capabilities
- `cli-package`: what the installable file contains, what installing it does and does not do, and which Node versions it supports.

### Modified Capabilities
- none

## Impact

- New: a bundle and pack script in `packages/cli`, a smoke script, a version check, `esbuild` as a dev dependency of `packages/cli` (it is already in the workspace), `*.tgz` and the pack folder in `.gitignore`.
- Changed: the CI workflow (build the tarball and smoke-test it on two Node versions), `packages/cli/package.json` (version, scripts), the README.
- No change to the behavior of the command, the server, the page, the extension, or any test.
- Phase: not one of the numbered phases of docs/architecture.md; it completes what Phase 5 left out ("`mittr` is private and not published; there is no installer" in `docs/phase-5-other-hosts.md`).

## Out of scope

- Publishing to the npm registry or GitHub Packages, a license, and the package scope: those are decisions for the owner.
- Standalone executables, code signing, Windows, and an updater.
- Creating the GitHub release or uploading the tarball from CI (CI stays read-only; the owner attaches the file).
- Any change to what the command does.
