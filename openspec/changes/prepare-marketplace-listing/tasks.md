# Tasks

## 1. Package metadata

- [x] 1.1 Add an MIT `LICENSE` at the repository root and an identical copy in `apps/extension/`, copyright holder "Techflow", year 2026.
- [x] 1.2 Add `license`, `bugs`, `homepage` and `keywords` to `apps/extension/package.json`.
- [x] 1.3 Add a manifest test: the license is declared, the two `LICENSE` files are identical, `bugs`, `homepage` and a non-empty `keywords` exist, and `LICENSE` is not ignored when packaging.

## 2. Documentation

- [x] 2.1 Rewrite the Installation section of `apps/extension/README.md`: Marketplace first, `.vsix` for other editors and specific versions.
- [x] 2.2 Add the owner's publishing steps to `docs/releasing.md` (publisher, token from the environment, `vsce publish`), after the GitHub Release step.

## 3. Verification

- [x] 3.1 `vsce package` runs without the license warning and the `.vsix` contains the license text (`LICENSE.txt`, identical to the repository `LICENSE`); `pnpm run ci:local` passes: host 807, CLI 205, core 520, protocol 137, server 51, extension 66; `openspec validate --strict --all` 28/28. The new manifest test fails without the extension's `LICENSE` and the `vsce` warning returns, and both pass with it.
