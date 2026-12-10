# extension-listing Specification

## Purpose
Defines what the packaged Mittr Coder extension carries so it can be listed publicly on an extension marketplace: a license, listing metadata and install instructions that match where it is published.

## Requirements

### Requirement: The package carries a license
The extension package SHALL include a `LICENSE` file and declare the same license in its manifest, so a person who installs or downloads it knows the terms of use.

#### Scenario: The license is in the package
- **WHEN** the extension is packaged
- **THEN** the `.vsix` contains the license text (as `LICENSE.txt`, the name `vsce` gives it) and the manifest's `license` field names the license in it

#### Scenario: No packaging warning about the license
- **WHEN** the extension is packaged with `vsce`
- **THEN** it does not warn that a license file is missing

### Requirement: The manifest has listing metadata
The extension manifest SHALL give a place to report problems (`bugs`), a project page (`homepage`), and search `keywords`, so a marketplace listing shows them.

#### Scenario: Listing links and search terms
- **WHEN** the manifest is read
- **THEN** it has `bugs`, `homepage` and a non-empty `keywords` list

### Requirement: Install instructions match where the extension is published
The root and extension READMEs SHALL distinguish Visual Studio Code Marketplace, Open VSX, and manual VSIX installation for `techflowasia.mittr-coder`. Instructions SHALL identify the editor's configured registry, preserve specific-version VSIX installation, and distinguish planned availability from a verified published listing.

#### Scenario: Install from the marketplace
- **WHEN** a user reads the Installation section
- **THEN** it says to search the Extensions view for "Mittr Code" or to install `techflowasia.mittr-coder`, and then lists the `.vsix` steps for other editors and versions

#### Scenario: Install from Open VSX
- **GIVEN** the requested version is verified as published on Open VSX
- **WHEN** a user reads the instructions for an editor configured to use Open VSX
- **THEN** the instructions link to `https://open-vsx.org/extension/techflowasia/mittr-coder` and explain how to find and install the extension from that editor's Extensions view

#### Scenario: Publication is not yet verified
- **WHEN** the Open VSX listing or requested version has not been verified
- **THEN** instructions describe publication as pending and retain manual VSIX installation without claiming the version is available from the registry

### Requirement: The extension is published under the team's publisher
The extension manifest SHALL name `techflowasia` as its publisher, so that the extension id and the sign-in return address are built from it and the package can be published to the Marketplace publisher of that name.

#### Scenario: The manifest names the publisher
- **WHEN** the manifest is read
- **THEN** `publisher` is `techflowasia` and the extension id is `techflowasia.mittr-coder`

#### Scenario: The sign-in return address uses the id
- **WHEN** the extension builds its sign-in return address for an editor scheme
- **THEN** it is `<scheme>://techflowasia.mittr-coder/auth/callback`

### Requirement: Latest-editor documentation uses direct official public evidence
Both READMEs SHALL document the latest listed VS Code, Insiders, Antigravity IDE, Devin, and Windsurf versions using dated official public sources, with channel and applicable platform scope. Base and engine eligibility SHALL remain unconfirmed without direct public evidence for that version. This documentation SHALL NOT constitute runtime certification.

#### Scenario: Latest version and base are publicly established
- **WHEN** an official public source directly establishes the latest version and its VS Code base
- **THEN** both READMEs record that version, base, source, check date, and channel, with engine eligibility evaluated against the released extension's declared engine range

#### Scenario: Latest product version is known but its base is not
- **WHEN** official public sources list the latest product version but do not directly establish its base
- **THEN** both READMEs mark the base and engine eligibility as unconfirmed rather than inferring compatibility or installation failure from a local manifest, an older release, or absence of later base-change entries

#### Scenario: Public sources disagree or products are renamed
- **WHEN** official release sources and changelog text disagree, or the manufacturer confirms a product rename
- **THEN** guidance identifies the disagreement and the source used to identify the latest listed version, documents any confirmed shared product lineage, and does not transfer a base claim between versions or channels without direct evidence

### Requirement: Open VSX preserves release identity and artifact
An Open VSX publication SHALL use the verified GitHub Release VSIX for the selected tag without repackaging or modifying it. Its publisher SHALL be `techflowasia`, name SHALL be `mittr-coder`, and version SHALL match the tag and extension manifest. Existing Marketplace and GitHub distributions SHALL remain available.

#### Scenario: Publish an eligible release
- **GIVEN** the release PR is merged, the tag resolves to its merged commit, and the GitHub Release assets are verified
- **WHEN** the maintainer selects the VSIX for Open VSX publication
- **THEN** its identity and version match the selected release and its checksum matches the verified release asset

#### Scenario: Artifact does not match
- **WHEN** the selected VSIX identity, version, or checksum differs from the verified release asset
- **THEN** publication is blocked until the correct artifact is obtained without renaming the publisher or rewriting a published tag

#### Scenario: Release asset has matching compatibility evidence
- **WHEN** a release VSIX is selected for publication
- **THEN** its full source commit, embedded version, and SHA-256 match a passing compatibility record for that exact artifact, and the release tag resolves to the recorded commit before publication proceeds

#### Scenario: Release asset differs from the tested candidate
- **WHEN** a release VSIX is rebuilt or its source commit, embedded version, or SHA-256 differs from the tested candidate
- **THEN** publication waits for the exact release VSIX to pass Antigravity installation, activation, chat, approved tool action and initial sign-in, plus VS Code/Insiders regressions, with a new artifact record; retesting does not permit modifying a released asset or accepting an upload/download checksum mismatch

### Requirement: Compatibility evidence remains durably reviewable
Compatibility and publication evidence SHALL be retained in version-controlled `docs/verification/publish-extension-open-vsx.md`, keyed by full source commit, embedded extension version, and VSIX SHA-256. It SHALL remain accessible independently of chat, temporary files, and the active OpenSpec change, without credentials or unnecessary account data.

#### Scenario: Record candidate and release verification
- **WHEN** an artifact is tested or publication verification is performed
- **THEN** the record preserves candidate/release relationships, source provenance, test date, editor versions, API bases, platforms, per-check results and pending prerequisites, plus release/tag and registry links when available; failed or superseded records are retained rather than silently replaced

#### Scenario: Evidence is reviewed before publication
- **WHEN** a maintainer evaluates publication readiness
- **THEN** the version-controlled record is available for the exact selected artifact and required checks pass; absent or incomplete records block publication, and tokens, authorization codes, and unnecessary account identifiers are excluded

### Requirement: Open VSX publication is explicitly authorized and credential-safe
Open VSX publication SHALL require explicit maintainer authorization, an account authorized for the `techflowasia` namespace, and a valid registry token. Publication SHALL NOT run implicitly during builds, tests, or tag pushes, or require GitHub Actions. Tokens SHALL NOT appear in repository files, command arguments, shell history, or logs.

#### Scenario: Missing authorization or prerequisites
- **WHEN** authorization, namespace access, or a registry token is absent
- **THEN** no publication is attempted and the missing prerequisite is reported without requesting a token in ordinary chat

#### Scenario: Local checks without credentials
- **WHEN** build, packaging, or test checks run without registry credentials
- **THEN** they complete independently of publication and do not upload an extension

#### Scenario: Authorized publication
- **GIVEN** the maintainer has explicitly authorized publication and registry prerequisites are satisfied
- **WHEN** the publication command runs
- **THEN** it targets Open VSX explicitly and reads the token through a private environment variable without exposing its value

### Requirement: Open VSX publication is verified and safely recoverable
Publication SHALL be reported successful only after the selected version's public registry metadata and downloadable VSIX are verified against the intended release and installation succeeds in a compatible Open VSX editor profile. An existing version SHALL be inspected before retrying; it SHALL NOT be overwritten, deleted, or silently treated as success.

#### Scenario: Complete verification
- **WHEN** a publication completes
- **THEN** verification confirms namespace, extension name, version, download availability, release artifact checksum, and installation in a clean compatible editor profile before reporting completion

#### Scenario: Version already exists or upload outcome is uncertain
- **WHEN** the registry reports an existing version or the upload loses its connection
- **THEN** the maintainer inspects public metadata and the downloadable artifact before any retry, verifies an exact match, and stops on a mismatch without changing the existing version

#### Scenario: Verification cannot finish
- **WHEN** registry propagation or unavailable editor access prevents verification
- **THEN** the result identifies the pending checks and does not claim verified publication or successful installation

### Requirement: Registry availability does not imply editor or sign-in compatibility
Open VSX distribution SHALL use an API-audited and tested minimum, starting from the merged `^1.107.0` engine and exact `1.107.0` typings baseline. Further minimum changes SHALL require Antigravity compatibility evidence and VS Code/Insiders regressions. Guidance SHALL distinguish editor support, registry availability and callback allowlisting without certifying untested forks.

#### Scenario: Preserve the merged baseline without overstating recovery evidence
- **WHEN** the merged shared baseline is used for Open VSX preparation
- **THEN** the Activity Bar contribution preserves saved layouts, and the baseline and recovery lifecycle observations do not substitute for this change's API audit, initial sign-in, exact-artifact or registry acceptance

#### Scenario: Older editor base
- **WHEN** an editor uses VS Code base 1.110.1
- **THEN** instructions do not claim support for that editor based on Open VSX availability or Antigravity testing; it must meet the released engine range and have its own compatibility evidence before support is claimed

#### Scenario: Sign-in after installation
- **WHEN** a compatible editor installs the extension and attempts Mittr sign-in
- **THEN** it uses the existing backend flow with its actual editor-specific redirect URI, and guidance requires that URI to be allowlisted without adding auth endpoints to the extension or guessing schemes

### Requirement: Antigravity support has versioned end-to-end evidence
The extension SHALL support the latest officially listed Antigravity IDE release pinned when compatibility testing starts. Acceptance SHALL include VSIX installation, activation, chat, an approved tool action, and mandatory initial Mittr sign-in via the observed callback URI. Support SHALL NOT be claimed before these pass. Registry installation SHALL be verified separately after authorized publication.

#### Scenario: Pin the latest Antigravity IDE target
- **WHEN** compatibility testing begins
- **THEN** the target is selected from current official public release sources and pinned with the date, channel, platform, and version; subsequent releases do not silently change the target, and older builds do not substitute for it

#### Scenario: Establish the target API base for testing
- **WHEN** the pinned target's API base is established for compatibility testing
- **THEN** local manifest evidence may be recorded in test results but must not substitute for direct public evidence in README latest-base guidance

#### Scenario: Antigravity package and runtime checks
- **GIVEN** a recorded Antigravity version and API base meet the audited engine range
- **WHEN** the release candidate is installed as a VSIX in an isolated Antigravity profile
- **THEN** it installs without compatibility bypasses, activates, opens chat, sends a message, and executes a user-approved tool action without host API errors

#### Scenario: Antigravity sign-in callback
- **GIVEN** the observed Antigravity callback URI is allowlisted by the existing Mittr backend and a test account is available
- **WHEN** the user starts sign-in in Antigravity and finishes browser authentication
- **THEN** the callback returns to the initiating editor, the code exchange completes, the signed-in account and model catalog appear, and tokens remain outside the webview and logs

#### Scenario: Antigravity installation from the registry
- **GIVEN** authorized publication and exact-version artifact verification are complete and the editor uses Open VSX
- **WHEN** the published version is installed through Antigravity's Extensions view in a clean profile
- **THEN** the expected identity and version are installed and activation and chat opening succeed independently of the earlier local VSIX checks

#### Scenario: Engine compatibility changes
- **WHEN** supporting the selected Antigravity API base requires changing the merged shared minimum of `^1.107.0`
- **THEN** the API audit, type checks against the chosen minimum, runtime tests, and VS Code/Insiders regressions must pass before the new engine range is accepted; changing only the manifest to bypass installation is not sufficient

#### Scenario: Antigravity verification is blocked
- **WHEN** the target editor, test account, backend allowlist, or published listing is unavailable
- **THEN** the affected checks remain explicitly pending and the documented support status does not imply they passed

#### Scenario: Target compatibility checks fail
- **WHEN** API compatibility or a required acceptance check fails for the pinned target
- **THEN** Antigravity support remains incomplete until corrected and retested; reporting the build as unsupported or selecting an older build does not satisfy this requirement

### Requirement: Callback behavior and deployed allowlist evidence are separate
Authentication acceptance SHALL record functional callback behavior separately from independent confirmation of effective production redirect policy. Successful sign-in SHALL NOT substitute for configuration verification. Configuration confirmation SHALL be read-only; missing or disallowed entries SHALL NOT authorize changes.

#### Scenario: Functional callback is demonstrated
- **WHEN** a test account completes a normal browser flow initiated by the candidate editor
- **THEN** sanitized scheme-only initiation/success diagnostics, UTC times, initiating/receiving process-window identity, signed-in presence and subsequent authenticated catalog/model operation establish the functional result without recording or replaying authorization codes or callback queries

#### Scenario: Effective production policy is confirmed
- **WHEN** the backend owner or authorized verifier provides production configuration evidence
- **THEN** it identifies each exact observed callback URI as allowlisted, not allowlisted or unknown, states exact-entry or other matching policy, UTC verification time, verifier role, sanitized effective deployment/configuration reference, active instance/revision coverage, verification method and limitations, and confirms no changes were performed
- **AND** current-state evidence is not represented as historical test-time confirmation without supporting revision/time evidence; source defaults or a request for confirmation alone are insufficient

#### Scenario: Login succeeds but configuration evidence is missing
- **WHEN** functional exchange succeeds but independent effective production confirmation is absent or incomplete
- **THEN** tasks 5.6/5.7 may receive functional PASS on their recorded artifact/build while configuration remains NOT DIRECTLY VERIFIED as an owner-accepted limitation; successful model/tool actions are not repeated solely to resolve configuration-access gaps

### Requirement: Acceptance evidence is reproducible and scoped
Each acceptance run SHALL identify task/check, UTC interval and timezone conversion, platform, actual editor/API/build, candidate source commit/identity/version/SHA-256, profile origin, workspace and initiating instance. Records SHALL identify evidence files, collection method, expected/actual outcome, limitations and responsible owner for missing evidence. Sanitized structured results and UI text are permitted but SHALL NOT be described as screenshots or full traces.

#### Scenario: Installation and approved action are verified
- **WHEN** an isolated candidate runtime is accepted
- **THEN** evidence records normal non-forced installation, installed runtime/webview comparisons and any editor-added manifest metadata, actual Mittr activation/chat and complete model response, and an exact harmless workspace-only proposal with file absence or unchanged state before approval, explicit one-time user approval, subsequent execution and independently verified disk effect
- **AND** final assistant prose or tool Done alone does not establish approval ordering; failed, interrupted and superseded attempts remain separately recorded

#### Scenario: Host errors are inspected
- **WHEN** the model and approved action runtime is evaluated
- **THEN** the record names extension-host and Mittr Output surfaces from activation through the completed action/checkpoint, records inspected line/interval coverage and observed errors, and distinguishes pre-activation or unrelated host warnings from demonstrated Mittr host-API errors without silently discarding either
- **AND** task 5.5 retains its no-observed-Mittr-host-API-error criterion; for 5.6/5.7, supplementary error-classification gaps are disclosed limitations rather than automatic blockers when required functional paths demonstrably succeed, without asserting that unclassified errors are unrelated; a demonstrated functional failure remains FAIL

#### Scenario: Secret boundaries are evaluated
- **WHEN** authentication and secret-handling acceptance is reviewed
- **THEN** evidence combines relevant automated callback/SecretStorage/webview-message boundary tests with scoped runtime inspection of named extension-host/Output logs and visible Mittr webview content, recording method, interval and findings without exporting private stores or raw credentials
- **AND** for tasks 5.6/5.7, missing additional automated-boundary mapping, webview-message/console inspection and supplementary approval-evidence audit are owner-accepted limitations, not prerequisites for functional PASS; actual explicit approval before execution and verified effect remain required, and observed secret exposure or approval bypass fails the affected check
- **AND** zero bearer/JWT/callback-query/token-assignment pattern matches alone do not prove absence of secrets; hidden DOM/storage, browser/network and uninspected consoles are stated as limitations, not an exhaustive security-audit PASS, and observed exposure fails the affected check

#### Scenario: Stable or Insiders build differs from the test plan
- **WHEN** the actual build differs from the recorded regression target or changes during a run
- **THEN** results apply only to the recorded actual build and exact candidate; functional acceptance for 5.7 requires that build's installation/activation/chat, callback, catalog/model and explicitly approved harmless action evidence; separate formal replacement-target approval and supplementary byte-binding/error/security audits are disclosed owner-accepted limitations, not functional gates
- **AND** earlier routing failures and unknown-cause process stops remain historical evidence; a later fresh profile does not prove the earlier profile was fresh

#### Scenario: A task contains mixed outcomes
- **WHEN** required checks have different results
- **THEN** each check retains PASS, observed FAIL or BLOCKED with evidence; an incomplete overall task remains BLOCKED without concealing failed subchecks, and a checkbox is completed only when every required check is accepted

#### Scenario: Owner revises tasks 5.6 and 5.7 to functional acceptance
- **WHEN** acceptance is evaluated under the owner's 2026-12-05 revision
- **THEN** 5.6 requires a normal initial Antigravity browser sign-in and successful exchange back in the initiating editor, signed-in state, catalog and model operation; 5.7 requires separate isolated Stable/Insiders installation, activation/chat, scheme-specific sign-in/exchange, catalog/model operation and an explicitly approved harmless action with verified effect
- **AND** the independent policy/security/build-disposition gates previously introduced at commit `3b3a9d4` are superseded for these tasks, not represented as verified; actual failures and historical evidence are retained, and no result transfers to a different source/version/hash or authorizes publication
