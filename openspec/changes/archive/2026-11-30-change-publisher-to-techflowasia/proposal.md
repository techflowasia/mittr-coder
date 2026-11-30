# Proposal

## Why

The owner will publish the extension on the Visual Studio Code Marketplace under the publisher `techflowasia`, which exists. The manifest still says `techflow`, a name that does not exist on the Marketplace. A package can only be published under the publisher named in its manifest, so the manifest, the extension id and the places that repeat it must change before the first publish.

## What Changes

- Set `publisher` to `techflowasia` in `apps/extension/package.json`. The extension id becomes `techflowasia.mittr-coder`.
- The sign-in return address changes with the id: `<editor scheme>://techflowasia.mittr-coder/auth/callback`. Update the tests that assert it and the documentation that lists it (architecture, sign-in API, both READMEs, releasing guide).
- Update the README install command and the `extension-listing` spec to the new id.
- **BREAKING (deployment):** the Mittr server must allowlist the new return addresses in `DESKTOP_REDIRECT_URIS` for every editor scheme in use, or sign-in fails with `400 desktop_redirect_not_allowed`. The old `techflow.mittr-coder` addresses stop being used by new builds. Keep them in the allowlist while 0.11.2 and older installs exist.
- Out of scope: publishing, the Mittr server change, and the historical handover page `docs/handover/001-antigravity-infra-action-plan.html` (a dated record for v0.10.0).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `extension-listing`: the extension is published under the publisher `techflowasia`, and the README names that id.

## Impact

- `apps/extension/package.json`, `apps/extension/src/mittr-auth.ts` (comment), tests in `apps/extension` and `packages/host`, both READMEs, `docs/architecture.md`, `docs/sign-in-api.md`, `docs/releasing.md`.
- Existing installs of `techflow.mittr-coder` (the 0.11.x `.vsix` files) are a different extension from `techflowasia.mittr-coder`: VS Code will not update one into the other, and both can be installed at once. Users uninstall the old one.
- A patch release (0.11.3) carries the change, since the 0.11.2 `.vsix` has the old publisher.
