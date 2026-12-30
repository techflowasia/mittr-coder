# Tasks

## 1. Planning record

- [x] 1.1 Create change `reorganize-docs` on branch `docs/reorganize` from updated `develop`
- [x] 1.2 Write proposal.md (why, what changes, out of scope, capabilities: none, skip_specs)
- [x] 1.3 Write design.md (layout, mapping, git mv, old paths, link check, open questions)
- [ ] 1.4 Commit the OpenSpec artifacts on `docs/reorganize`
- [ ] 1.5 Run `openspec validate --strict --all` and record the result
- [ ] 1.6 Push `docs/reorganize` to origin

## 2. Index and group folders

- [ ] 2.1 Create `docs/README.md` with the group index and a "start here" line per role
- [ ] 2.2 Create the group folders `01-getting-started/`, `02-using/`, `03-contributing/`, `04-release/`, `05-history/`, `06-records/`

## 3. Records (move verification tree)

- [ ] 3.1 `git mv docs/verification/* docs/06-records/` (whole subtree, including `assets/`), without editing content
- [ ] 3.2 Write `docs/06-records/moved-paths.md` listing every old-to-new path
- [ ] 3.3 Run the link check and fix only links broken by the move

## 4. Guides and history (move)

- [ ] 4.1 `git mv` architecture, openspec-setup (as `openspec.md`), sign-in-api to `03-contributing/`
- [ ] 4.2 `git mv` releasing to `04-release/`
- [ ] 4.3 `git mv` phase-1 to phase-5 to `05-history/`
- [ ] 4.4 Fix links broken by the moves (including `README.md`, `CONTRIBUTING.md`, `apps/extension/README.md`, `openspec/` references to `docs/`)
- [ ] 4.5 Run the link check

## 5. Split README content into pages

- [ ] 5.1 Create `01-getting-started/install-extension.md`, `install-cli.md`, `settings.md`, `sign-in.md` from README and extension README content (moved, not rewritten)
- [ ] 5.2 Create `02-using/cli.md` and `02-using/safety-and-approvals.md`
- [ ] 5.3 Create `03-contributing/development.md` and `03-contributing/checks.md`
- [ ] 5.4 Create `06-records/install-history.md` with the per-version install and acceptance history removed from the READMEs
- [ ] 5.5 Shorten root `README.md` to summary, current version, quick start and a link table into `docs/`
- [ ] 5.6 Shorten `apps/extension/README.md` to a Marketplace summary with links into `docs/`
- [ ] 5.7 Check that `packages/cli/scripts/pack.js` tarball README still links correctly

## 6. Audit fixes

- [ ] 6.1 Make the latest-release statement the same in root README and extension README (v0.13.1)
- [ ] 6.2 Change `AGENTS.md` `openspec validate --changes --strict` to `openspec validate --strict --all`
- [ ] 6.3 Add `mittrCoder.suggestions.enabled` to the settings page (`01-getting-started/settings.md`)
- [ ] 6.4 Correct the `docs/sign-in-api.md` product name to match the repo name, if the owner agrees (see design Open Questions)

## 7. Cleanup

- [ ] 7.1 Search the repository for `vsc-extension-quickstart` and remove the file only if nothing references it
- [ ] 7.2 Confirm `apps/extension/CHANGELOG.md` and `packages/cli/pack/README.md` links still resolve

## 8. Internal group (waits for owner decision)

- [ ] 8.1 Owner decides the location for `docs/handover/` and `docs/manual/` (design Open Questions)
- [ ] 8.2 Move them as decided, not into `docs/` if the decision is to keep them outside the repository

## 9. Verification before PR

- [ ] 9.1 Run the link check on the final tree and record the result
- [ ] 9.2 Run `openspec validate --strict --all`
- [ ] 9.3 Run `pnpm run ci:local` on the final commit (macOS, Node version and skipped checks recorded in the PR)
- [ ] 9.4 Open the PR against `develop` and assign it to `@me`
- [ ] 9.5 Wait for the owner's confirmation before merging
