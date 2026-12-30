# Design

## Context

Documentation lives in four places: the repository root (`README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `AGENTS.md`), `apps/extension/` (`README.md`, `CHANGELOG.md`, `vsc-extension-quickstart.md`), `docs/` (9 guides plus `verification/`, `handover/` and `manual/`), and `openspec/`. See proposal.md for the motivation.

Constraints found during the audit:

- `apps/extension/README.md` is the Marketplace and VSIX page. It is packaged, so it must stay in `apps/extension/` and must not depend on relative links that break in the package.
- `packages/cli/scripts/pack.js` copies the root `README.md` into the CLI tarball, so root README links must resolve from the tarball too (absolute GitHub URLs are safe in both).
- `openspec/`, `.agents/` and `.claude/` are read by tools from fixed paths and do not move.
- `docs/verification/` holds 481 tracked files, of which 457 are assets under `assets/`. Its Markdown files link to each other and to assets with relative paths, so the subtree must move as a whole.
- The repository is **public** on GitHub (checked with `gh repo view`). Git history already exposes every file under `docs/handover/` and `docs/manual/`. Moving those folders does not keep them private.
- Release notes and the README already link to `docs/verification/...` and `docs/releasing.md`, so old paths are referenced from outside the repository.

## Goals / Non-Goals

**Goals:**

- One `docs/` tree, grouped and numbered by reader, with `docs/README.md` as the index.
- Each README section is a short summary that links to a `docs/` page instead of repeating the content.
- Every internal link in the repository resolves after the move.
- History is kept: files are moved with `git mv` so `git log --follow` still works.

**Non-Goals:**

- Rewriting release or acceptance records. They are moved; their content changes only for broken links.
- Deciding how to store the 58 MB of assets differently (option A: keep them in git, moved as is).
- Deleting internal documents, or changing the repository's visibility. Both are decided by the owner (see Open Questions).
- Changing `openspec/`, `AGENTS.md` (except the audited wording fix), or `.agents/`.

## Decisions

### Target layout

| Group | Contents |
|---|---|
| `docs/README.md` | Index: which group to read first for each role |
| `01-getting-started/` | `install-extension.md`, `install-cli.md`, `settings.md`, `sign-in.md` |
| `02-using/` | `cli.md`, `safety-and-approvals.md` |
| `03-contributing/` | `development.md`, `checks.md`, `openspec.md`, `architecture.md`, `sign-in-api.md` |
| `04-release/` | `releasing.md`, `open-vsx-and-marketplace.md` |
| `05-history/` | `phase-1-chat-agent-core.md` … `phase-5-other-hosts.md` |
| `06-records/` | everything from `docs/verification/`, including `assets/`, unchanged inside |
| `internal/` | `handover/` and `manual/`, pending the decision in Open Questions |

Decision: the new `01`–`03` pages are created from content that is now in the READMEs, not from new prose. Each new page keeps the sentences it already has and only moves them.

### Mapping of current files

| From | To |
|---|---|
| `docs/architecture.md` | `docs/03-contributing/architecture.md` |
| `docs/openspec-setup.md` | `docs/03-contributing/openspec.md` |
| `docs/sign-in-api.md` | `docs/03-contributing/sign-in-api.md` |
| `docs/releasing.md` | `docs/04-release/releasing.md` |
| `docs/phase-N-*.md` | `docs/05-history/phase-N-*.md` |
| `docs/verification/**` | `docs/06-records/**` (whole subtree) |
| `docs/handover/**` | `docs/internal/handover/**` (held, see Open Questions) |
| `docs/manual/**` | `docs/internal/manual/**` (held, see Open Questions) |
| README "Installing the VS Code extension", "Using the CLI", "Installing the CLI", "Windows", "Checks" | `01`–`03` pages above |
| README version history and compatibility table | `docs/06-records/install-history.md` |
| `apps/extension/README.md` "What it can do", "Safety", "History" | `docs/02-using/` pages; the extension README keeps a summary and links |
| `apps/extension/vsc-extension-quickstart.md` | deleted only after `rg` finds no reference to it |

### Moving with git, not by copy

Use `git mv` for every moved file so history follows the content. Move the whole `verification/` subtree in one commit so its relative links keep working. Split README content is copied into the new page and then removed from the README in the same commit.

### Old paths

Decision: keep a single table of old-to-new paths in `docs/06-records/moved-paths.md`. Do not leave stub files at old locations. Stubs would duplicate the file list and could be mistaken for current docs. External links to `docs/verification/...` from release notes are listed in that table so they can be updated by hand if needed.

### Verifying links

Decision: a one-off link check (a shell or Node script run from the repo, not committed) walks every Markdown and HTML file outside `node_modules`, `.vscode-test` and `openspec/changes/archive`, resolves each relative link, and reports misses. It runs before each commit in the sequence. It is not added to `ci:local` in this change.

### Publishing and the internal group

Decision: no content is deleted, and internal documents are not moved until the owner decides (see Open Questions). Moving them under `internal/` does not stop publication, because the repo is public.

### Commit and PR sequence

Each numbered step is its own commit on `docs/reorganize`, so each can be reviewed or reverted:

1. Index and empty group folders (`docs/README.md`).
2. Move `docs/verification/**` to `06-records/` and write `moved-paths.md`.
3. Move guides and phase history (`03`, `04`, `05`).
4. Create `01` and `02` pages from README content, shorten README and extension README, write `install-history.md`.
5. Audit fixes (latest-release wording, `AGENTS.md` validate command, missing `mittrCoder.suggestions.enabled` entry).
6. Remove `vsc-extension-quickstart.md` (after the reference check).
7. Internal group move (after the decision).

Before opening the PR: `openspec validate --strict --all`, the link check, and `pnpm run ci:local` on the final commit, with results recorded in the PR as AGENTS.md requires.

## Risks / Trade-offs

- **Broken external links** → Mitigation: `moved-paths.md` lists every moved path; release notes are checked by search before step 2.
- **Marketplace page loses content when the README is shortened** → Mitigation: the extension README keeps the safety and sign-in summary and links to full pages; the page is checked by eye after step 4.
- **Tarball README points to missing docs** → Mitigation: CLI tarball is rebuilt with `pnpm run package:cli` and its README links are checked.
- **Large diff from moving 481 files** → Mitigation: `git mv` in its own commit, with `--follow` history kept and no content edits in that commit.
- **Internal documents stay public in history** → Mitigation: flagged to the owner; no action taken until decided.

## Migration Plan

Work happens on `docs/reorganize` from `develop`. Rollback is `git revert` of the individual step commits or dropping the branch before PR merge. Nothing is tagged, published or released by this change.

## Open Questions

- **Internal documents in a public repository.** The owner said internal documents must not be published, but this repository is public and `docs/handover/` and `docs/manual/` are already in its history. Options: (a) move them out of this repository into a private location, (b) keep them in a private repository, (c) remove them from the tree and accept that history still has them, or (d) keep them where they are. Step 7 waits for this decision. Deleting from history requires a history rewrite, which needs explicit approval.
