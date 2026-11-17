## 1. Record the starting point

- [x] 1.1 Save the test titles and pass counts of the host and CLI packages from a full run, to compare with at the end

## 2. Move the plain files

- [x] 2.1 `git mv` `paths.ts`, `files.ts`, `config.ts`, `env-secrets.ts`, `trust.ts` from `packages/cli/src` to `packages/host/src/node`; fix relative imports; `paths.ts` uses the host's `Environment`
- [x] 2.2 `git mv` their tests (`config.test.ts`, `trust.test.ts`) to `packages/host/src/test`; fix imports; export the modules from the host index
- [x] 2.3 Build the host package: it must compile and pass the layering test

## 3. The controller builder

- [x] 3.1 `createNodeController` and `describeSetupIssue` in `packages/host/src/node`, built from the body of the CLI's `createSession` without the renderer; export them
- [x] 3.2 Tests with a fake provider: the ports are wired (tools without diagnostics, checkpoints, mentions), history saved only for a trusted folder and only when saving is on, auto-approve only for a trusted folder, no MCP tools for an untrusted folder, a missing key explained, `close` safe twice and leaving no server process

## 4. The CLI

- [x] 4.1 `packages/cli` imports the moved modules from `@mittr/host`; `session.ts` becomes the thin wrapper described in the design; remove the moved files and their tests from the CLI
- [x] 4.2 The CLI builds, lints and its remaining tests (including the end-to-end suite against a fake provider) pass unchanged
- [x] 4.3 Compare the test titles with the starting list: every title appears exactly once (host or CLI), plus the new ones, and the totals match

## 5. Docs and checks

- [x] 5.1 Update `docs/architecture.md` (the host's Node layer holds the shared configuration, trust and controller builder; the CLI section points at it) and the code map where it names the moved files
- [x] 5.2 Run `pnpm run check-types`, `pnpm run lint`, `pnpm test` from the repo root and verify all pass; `openspec validate extract-node-session --strict` and `openspec validate --strict --all`
- [x] 5.3 Run the live tests through the CLI for both providers and one pseudo-terminal run of the built command (no window or screenshot), and record what was seen in the PR description
