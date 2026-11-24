# Tasks

## 1. VS Code provider default

- [x] 1.1 Set the VS Code provider manifest default to `mittr` and update its description; verify extension tests assert the contributed default.
- [ ] 1.2 Add configuration tests verifying explicit user and workspace provider settings remain effective and CLI/server defaults remain unchanged.
- [ ] 1.3 Document the changed VS Code default and how existing users can explicitly select Anthropic; verify the release-facing documentation reflects the new behavior.

## 2. Catalog and model reconciliation

- [ ] 2.1 Review and complete the existing host reconciliation so initialization and sign-in retain matching configured aliases and clear unmatched aliases only after a successful catalog load, without writing settings; verify host tests for matching, unmatched, empty and cached catalogs.
- [ ] 2.2 Preserve pending reconciliation through signed-out and failed-load states and reconcile on a later success; verify host tests cover failure and retry after sign-in.
- [ ] 2.3 Preserve explicit provider/model selections, including withdrawn models displayed as unavailable, against late catalog responses; verify host and picker regression tests using fakes.
- [ ] 2.4 Invalidate or ignore catalog loads from a previous session or environment and prevent them from replacing a newer load; verify tests for sign-out and environment changes during in-flight requests.

## 3. Integration verification

- [ ] 3.1 Run `openspec validate fix-mittr-model-reload --strict` and address any change-specific validation failures.
- [ ] 3.2 Run `pnpm run compile` and `pnpm test` from the repository root; record results and resolve regressions.
