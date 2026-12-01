## 1. Pin compatibility targets and evidence boundaries

- [ ] 1.1 At the start of compatibility testing, select the latest Antigravity IDE release from official public sources; record lookup date, channel, platform, source links, source disagreements, and pinned product version. Do not substitute an older installed build or silently move the target after a newer release appears.
- [ ] 1.2 Record the pinned build's VS Code API base and configured extension registry in separate compatibility test records. Label local manifest evidence as local, not as public-source proof for the README latest-base table.
- [ ] 1.3 Inventory VS Code and proposed APIs used by activation, chat/webviews, URI handling, SecretStorage, tool execution, and editor adapters; compare the inventory with the target base and current typings, documenting compatibility gaps.
- [ ] 1.4 Record prerequisites for isolated editor profiles, test workspaces, a test account, model access, and the observed callback's backend allowlist. Keep unavailable checks pending; backend configuration changes and Devin/Windsurf runtime certification remain outside this change.

## 2. Implement only evidence-backed compatibility changes

- [ ] 2.1 Retain `engines.vscode: ^1.146.0` unless the API audit justifies a lower minimum for the pinned target. If needed, implement compatible API adaptations without product-name special cases or weakened authorization/secret-storage boundaries, and align typings and test configuration with the proposed minimum.
- [ ] 2.2 Add or update automated coverage for affected activation, chat, URI/callback, secret-storage, and approval paths. Reject a manifest-only installation bypass; leave Antigravity support incomplete if required compatibility cannot be established.

## 3. Prepare explicit local release tooling and procedure

- [ ] 3.1 Select an exact `ovsx` version, validate its actual help and positional-VSIX publish behavior without uploading, and add it only as an extension development dependency with the lockfile updated. Confirm it is not bundled into the runtime.
- [ ] 3.2 Reconcile `docs/releasing.md` into one local procedure: release branch/checks, merged release PR, verified merge commit, packaging and inspection of both VSIX and CLI assets, annotated tag verification, and explicit GitHub Release creation with matching changelog notes. Describe safe resumption of an existing release without asset clobbering.
- [ ] 3.3 Change `.github/workflows/release.yml` to manual-dispatch-only, clearly outside the supported local release procedure; remove the automatic tag-push trigger without adding Open VSX jobs/secrets or changing unrelated CI.
- [ ] 3.4 Document Open VSX account, publisher agreement, token creation, namespace membership and ownership verification. Require inspection of existing namespace state and separate permission before account/namespace creation or claims; stop on ownership conflicts without changing publisher identity.
- [ ] 3.5 Document publication gates: explicit maintainer permission, merged release PR, tag resolving to its merge commit contained in `origin/develop`, matching extension/CLI release versions, and verified GitHub Release assets. Stage the release VSIX in an isolated directory and record its SHA-256; do not repackage or modify it.
- [ ] 3.6 Document explicit Open VSX registry targeting and private single-command `OVSX_PAT` injection. Prohibit token arguments, plaintext persistence, chat input, shell tracing, and credential logging; stop if private input is unavailable. Keep builds/tests independent of credentials and uploads.
- [ ] 3.7 Document exact-version registry preflight and recovery: network errors do not prove absence; inspect existing versions or ambiguous uploads before a bounded retry, stop on artifact mismatch, and never automatically overwrite/unpublish, rewrite tags, or roll back other channels. Package changes require a separately authorized new release.

## 4. Align installation and latest-version documentation

- [ ] 4.1 Update both READMEs and architecture distribution guidance to distinguish Marketplace, Open VSX, and specific-version GitHub Release VSIX installation for `techflowasia.mittr-coder`. Preserve Marketplace search/install guidance and link the Open VSX listing as pending until the exact version is verified; do not change editor registry settings automatically.
- [ ] 4.2 Refresh official public latest-version sources for VS Code, Insiders, Antigravity IDE, Devin, and Windsurf; record check date, stable/preview channel, applicable platform scope, source disagreements, and manufacturer-confirmed rename relationships consistently in both READMEs.
- [ ] 4.3 Include a latest version's VS Code base only when official public evidence directly establishes it for that version. Otherwise mark both base and engine eligibility unconfirmed, not incompatible; do not substitute local manifests, older changelog statements, or absence of subsequent base changes.
- [ ] 4.4 Separate public-source version guidance from versioned runtime certification records. Explain that registry availability, engine eligibility, tested support, and backend callback allowlisting are independent; Antigravity evidence does not certify untested forks or Devin/Windsurf.

## 5. Validate locally without publication

- [ ] 5.1 Add credential-free checks covering manifest identity, the audited engine range, packaging eligibility, documentation links and evidence wording, matching README compatibility sections, release tooling isolation, and absence of automatic tag-triggered publication.
- [ ] 5.2 Run `pnpm run compile`, `pnpm test`, `openspec validate --strict --all`, and diff/format checks; record results and resolve failures before claiming local validation complete.
- [ ] 5.3 Package and inspect a candidate VSIX without registry credentials. Verify embedded identity/version, license, metadata, bundled runtime, and engine range; keep this candidate distinct from the verified GitHub Release asset required for actual publication.
- [ ] 5.3a Create an artifact evidence record from the clean packaging checkout containing the full source commit, embedded extension version, and SHA-256 of the exact candidate VSIX installed in the following tests. Bind all editor versions and test results to this record; do not infer source provenance from filename/version alone.
- [ ] 5.4 Install the candidate without force or compatibility bypasses in an isolated profile of the pinned Antigravity IDE target; verify activation, chat rendering, a model-backed message, and a harmless user-approved tool action with no host API errors. Record exact versions and results.
- [ ] 5.5 Complete mandatory initial Antigravity sign-in using a test account: observe the real URI scheme through sanitized diagnostics, confirm the exact callback allowlist prerequisite, complete browser authentication and code exchange back in the initiating window, and verify account/model catalog state with tokens absent from webviews and logs.
- [ ] 5.6 Run isolated-profile VS Code and VS Code Insiders regressions for activation/chat, scheme-specific callbacks, approval, and secret handling; record each build and result separately. Accept any lower engine minimum only after audit, minimum-target type checks, Antigravity runtime checks, and regressions pass.
- [ ] 5.7 Review acceptance evidence and pending prerequisites. Failed checks or unavailable editor/account/allowlist access leave Antigravity certification incomplete; neither reporting the target unsupported nor choosing an older build satisfies acceptance.

## 6. Review and merge without authorizing publication

- [ ] 6.1 Submit the implementation through the repository PR process with the signed-in GitHub account assigned, describing local results, remaining blockers, and separately gated publication work; merge only through the required review process.
- [ ] 6.2 Confirm that implementation/merge does not implicitly authorize a version bump, tag, GitHub Release, Marketplace/Open VSX upload, or account/namespace mutation. Leave the following publication tasks pending until their explicit permissions and prerequisites exist.

## 7. Separately authorized publication and registry acceptance

These tasks describe future public operations, not permission to execute them. Missing authorization or prerequisites blocks the affected operation; merging implementation does not complete these tasks.

- [ ] 7.1 Obtain explicit permission for the selected publication and any necessary account/namespace operations; verify account authority and namespace ownership. Obtain the token only through private input for the command that needs it.
- [ ] 7.2 Select the authorized release and verify its merged release PR, annotated tag/commit and `origin/develop` containment, extension/CLI version agreement, GitHub Release metadata, and both assets. If a new release is needed, obtain separate authorization and follow the local release procedure; never silently modify an existing release VSIX.
- [ ] 7.3 Download the verified release VSIX to isolated staging; inspect identity/version, license, metadata and runtime contents, record SHA-256, and compare it with the GitHub Release asset. Block publication on any mismatch.
- [ ] 7.3a Before publication, match the staged release asset's source commit, embedded version, and SHA-256 with the artifact evidence record from section 5, verifying the release tag resolves to that recorded commit. Do not carry compatibility certification from another candidate or an older release. If compatibility changes are absent from the selected release, obtain separate authorization for a new release containing them.
- [ ] 7.3b If the asset was rebuilt or its commit, version, or SHA-256 differs from the tested candidate, rerun tasks 5.4–5.6 on the exact staged release VSIX, including Antigravity initial sign-in and VS Code/Insiders regressions. Record the release asset's own provenance and results; block publication until required checks pass. Retesting does not authorize modifying a released asset or accepting an upload/download checksum mismatch.
- [ ] 7.4 Query the exact Open VSX namespace/name/version before uploading. If absent and authorized, publish the staged file unchanged with the pinned CLI, explicit registry URL, and privately injected environment token. If already present or the outcome is uncertain, inspect remotely before any retry; stop on mismatches without destructive recovery.
- [ ] 7.5 Verify exact-version public metadata and follow its download URL; inspect the downloaded VSIX and compare identity, version, and SHA-256 with the staged release asset. Report propagation/download/checksum issues as pending or blocked, not successful publication.
- [ ] 7.6 Install the verified version through the Extensions view of a clean Antigravity profile configured for Open VSX; confirm installed identity/version, activation and chat independently of local VSIX tests. General registry checks need not repeat an already successful initial sign-in certification; missing initial certification remains a blocker to claiming Antigravity support.
- [ ] 7.7 Only after artifact and registry-install verification succeed, update installation guidance with the exact verified available version and versioned support evidence. Preserve existing channels and artifacts; report any remaining checks explicitly and rerun documentation consistency and strict OpenSpec validation.
