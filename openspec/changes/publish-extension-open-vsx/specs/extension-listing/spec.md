# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
