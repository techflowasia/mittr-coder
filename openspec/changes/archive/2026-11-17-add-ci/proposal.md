# Proposal

## Why

Every check the project relies on (type-check, lint, the five test suites, the web build, OpenSpec validation) is run by hand on one machine before each merge. Nothing runs them on a pull request, so a regression that is not caught by whoever opened the PR reaches `develop`, and a check that only passes on a machine with a particular tool, cache or leftover file would not be noticed. Five phases and a release have been merged this way. A workflow that runs the same commands from a clean checkout on every pull request is the cheapest guard the repository does not have.

## What Changes

- A GitHub Actions workflow runs on every pull request and on every push to `develop`: install from the lock file, build the shared packages and the web page, type-check, lint, run every test suite (the extension's tests under a virtual display), and validate the OpenSpec specs and changes.
- The workflow is read-only: a token that can only read the repository, no secrets, no live tests (they need provider keys and stay opt-in on a developer's machine), no `pull_request_target`.
- Reproducible by construction: the lock file is installed frozen, and Node, pnpm and the OpenSpec CLI are pinned to exact versions; the workflow's own actions are pinned to a full commit.
- A newer push to the same pull request cancels the older run.
- The root `package.json` gains a `packageManager` field so the pnpm version is the same locally and in the workflow.
- The README says what runs and how to run the same thing locally.

## Capabilities

### New Capabilities
- `continuous-integration`: which checks run automatically, when, with what permissions, and what a failure means.

### Modified Capabilities
- none

## Impact

- New: `.github/workflows/ci.yml`.
- Changed: root `package.json` (`packageManager`), README (a short "Checks" section).
- No change to any package's source, tests or dependencies, and no change to the extension, the CLI or the server.
- Cost: runs use the repository's GitHub Actions minutes (the repository is private). One Linux job per run.
- Phase: not one of the numbered phases of docs/architecture.md; it is project infrastructure that guards everything after Phase 5.

## Out of scope

- Branch protection or required status checks: a repository setting the owner decides; the PR says how to turn it on.
- Running the live tests (provider keys), Windows or macOS jobs, a build matrix of Node versions.
- Building or publishing releases, the vsix, tags, or any deployment.
- Dependency update bots, code scanning, a hidden-character scan, coverage reports.
- Changing any test, lint rule or build script.
