# Tasks

## 1. Manifest and code

- [x] 1.1 Set `publisher` to `techflowasia` in `apps/extension/package.json`.
- [x] 1.2 Update the tests that assert the publisher, the extension id and the return address (`apps/extension`, `packages/host`).

## 2. Documentation

- [x] 2.1 Update the READMEs, `docs/architecture.md`, `docs/sign-in-api.md` and `docs/releasing.md` to the new id, and note the old addresses in the architecture allowlist section.

## 3. Verification

- [x] 3.1 `pnpm run ci:local` passes (host 807, CLI 205, core 520, protocol 137, server 51, extension 66; `openspec validate --strict --all` 29/29) and the packaged `.vsix` manifest has publisher `techflowasia`.
