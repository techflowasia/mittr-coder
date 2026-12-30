# Proposal

## Why

Project documentation is spread across the repository root, `apps/extension/`, `docs/` and `openspec/`. `docs/` has no index, groups nothing by reader, and holds about 480 verification files (58 MB of assets) mixed with user guides, phase history and maintainer records. The root `README.md` is long because version-by-version install and acceptance history sits in it, which makes the current install path hard to find.

## What Changes

- Reorganize `docs/` into numbered groups by reader: getting started, using, contributing, release, history, records, and internal.
- Add `docs/README.md` as the index that lists each group and says where to start for each role.
- Move the install, settings, sign-in, development and checks content out of the root `README.md` and `apps/extension/README.md` into `docs/` pages. Keep in each README only a short summary, the current version, a quick start, and links into `docs/`.
- Move version-by-version install and acceptance history (SHA-256 values, editor lists, "not tested" lists) into `docs/06-records/`. The README keeps only the latest release and how to install it.
- Move `docs/verification/` into `docs/06-records/` and its assets with it, unchanged in content. No file is deleted in this change.
- Move `docs/handover/` and `docs/manual/` under `docs/internal/`. These are internal and are not to be published.
- Remove `apps/extension/vsc-extension-quickstart.md` only after confirming nothing references it.
- Fix every internal link that the moves break, and keep `AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md`, `openspec/` and `.agents/` in their current locations because tools read them from there.
- Correct the stale or contradictory statements found in the earlier audit (latest release wording, OpenSpec validate command in `AGENTS.md`, and the missing `mittrCoder.suggestions.enabled` setting entry).

Out of scope:

- Changing the content of any release, acceptance or verification record beyond fixing links and the audited inconsistencies.
- Moving or deleting `verification/assets` out of git, using Git LFS, or pruning unused images (option A was chosen).
- Changing `openspec/` specs or archived changes.
- Any code, package, build, or extension behaviour change.
- Publishing, tagging, or registry changes.
- Changing the content of published release notes on GitHub.

Phase: this is a repository tooling and documentation change. It does not belong to a numbered phase in `docs/architecture.md`; it supports the Phase 5 "other hosts" documentation surface and the contributing workflow.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This change alters documentation layout only. No requirement in `openspec/specs/` changes, so the change sets `skip_specs: true` in its `.openspec.yaml`.

## Impact

- Files: `README.md`, `apps/extension/README.md`, `apps/extension/CHANGELOG.md` (links only, if any), `CONTRIBUTING.md` (links), `docs/**` (moved and new index files), `AGENTS.md` (command wording).
- Packaging: `apps/extension/README.md` is the Marketplace page and is packaged into the VSIX, so its links must be absolute GitHub URLs or stay valid in the package. The CLI tarball README (`packages/cli/scripts/pack.js`) is built from the root `README.md` and its links must still resolve.
- External links: release notes and any links from GitHub Releases or registries that point at `docs/verification/...` will break. Mitigation is a redirect note in the old location or a stated list of moved paths, decided in design.md.
- No runtime, API, test or build behaviour changes.
