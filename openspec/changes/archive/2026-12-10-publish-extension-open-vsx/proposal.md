# Proposal

## Why

Editors that use Open VSX cannot discover and install Mittr Coder from that registry today, leaving users to download a VSIX manually. Publish the extension to Open VSX alongside the Visual Studio Code Marketplace while keeping the same extension identity and release version.

## What Changes

- Support listing and installing `techflowasia.mittr-coder` on Open VSX using the verified release VSIX, with the same version and publisher identity as the existing distribution.
- Define an explicit, maintainer-authorized publishing procedure after the release PR is merged and the tagged GitHub Release and its assets are verified. Publishing must not depend on GitHub Actions or happen implicitly during builds or tests.
- Document Open VSX account and `techflowasia` namespace setup, namespace ownership verification, secure token handling, version checks, publication verification, and recovery when a version is already published.
- Update installation instructions to distinguish Visual Studio Code Marketplace, Open VSX, and manual VSIX installation. State that registry availability does not override an editor's compatibility with `engines.vscode`.
- Keep authentication on the existing Mittr backend; editor-specific redirect allowlisting remains a separate deployment prerequisite.
- Apply the owner's 2026-12-05 functional acceptance revision to tasks 5.6/5.7: normal initiating-editor sign-in/callback, signed-in catalog/model use, and separate Stable/Insiders installation, activation/chat and explicitly approved harmless action establish functional acceptance on the recorded artifact/build. Independent production-policy confirmation, additional security-evidence mapping/inspection, formal replacement-build disposition and supplementary evidence audits are accepted limitations, not prerequisites for these tasks. Successful operation does not verify configuration or exhaustive secret safety; actual secret exposure, approval bypass or failure of a required functional path remains a defect. Backend inspection remains read-only and configuration changes remain out of scope.
- Add Antigravity as an explicitly tested editor target: record its editor version and VS Code API base, audit the extension's API usage, and verify installation, activation, chat, tool approval, and the existing sign-in callback flow. Adjust `engines.vscode` only if an API audit and regression tests establish a supported lower minimum; registry availability alone is not compatibility evidence.
- Select and pin the latest Antigravity IDE release listed by official public release sources when compatibility testing starts, recording the date, channel, and platform. Initial Antigravity certification requires successful sign-in; failed or blocked acceptance checks leave that deliverable incomplete, not silently satisfied by choosing an older build.
- Maintain README version/base guidance for VS Code, Insiders, Antigravity IDE, Devin, and Windsurf using dated official public sources for each latest version and its channel. If those sources do not directly establish the latest version's base, mark both the base and engine eligibility as unconfirmed. Local manifests and runtime tests remain compatibility-test evidence only, not substitutes for public-source README claims.

### Out of scope

- Blindly changing the merged shared baseline (`engines.vscode: ^1.107.0`, exact `@types/vscode: 1.107.0` and an Activity Bar view contribution), certifying Devin/Windsurf compatibility, or claiming compatibility with untested editor versions. The baseline is defined by `openspec/specs/approval-recovery/spec.md`; the narrower lifecycle observations in `docs/verification/approval-recovery.md` do not complete this change's API audit, initial sign-in, exact-artifact or registry acceptance. Public-source version documentation for these editors is in scope, not runtime support certification. A tested minimum required for the selected Antigravity version is in scope, but does not establish support for other forks.
- Implementing authentication endpoints in the extension or local server, changing backend configuration, or adding guessed editor URI schemes.
- Automatic publication from CI, replacing the existing Marketplace/GitHub distribution, changing extension identity, or publishing the CLI to Open VSX.
- Creating an Open VSX account, changing namespace ownership, or publishing a public version without explicit authorization and the required credentials.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `extension-listing`: Extend distribution and installation requirements to cover Open VSX under the existing identity, explicitly tested Antigravity compatibility, compatible-editor guidance, and explicit publication of the verified release artifact with secure credentials and observable registry verification.

## Impact

- **Roadmap:** Post-Phase 5 distribution follow-up to the VS Code extension; this does not introduce a new numbered runtime phase in `docs/architecture.md`.
- **Documentation:** Root and extension READMEs, `docs/releasing.md`, and the distribution guidance in `docs/architecture.md`. Reconcile conflicting existing release instructions so Open VSX publication follows an explicit local/maintainer-operated path without relying on GitHub Actions.
- **Packaging/tooling:** Inspect the existing VSIX for Open VSX eligibility and define the supported Open VSX CLI invocation; any tooling dependency is development/release-only, not part of the extension runtime. Preserve manifest identity. Audit extension API usage and test typings, packaging, and runtime behavior before changing the minimum editor version for Antigravity; keep VS Code and Insiders regression coverage.
- **External systems:** Open VSX listing and namespace `techflowasia`, registry credentials, and verification of the published version. Existing backend sign-in and Microsoft authentication remain unchanged.
- **Verification:** Package/metadata checks and documented publication preconditions can run without credentials. Antigravity local VSIX smoke tests and authenticated end-to-end tests are separate from public registry installation, which requires a separately authorized publication. Record exact editor/base versions and report unavailable editor/account/backend prerequisites as pending, not passing. Existing compile and test checks remain required when implementation changes are made.
