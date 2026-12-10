# Design

## Context

See `proposal.md` for motivation and `specs/extension-listing/spec.md` for the distribution contract. This is a post-Phase 5 distribution change, not a new runtime architecture.

The extension is already bundled and packaged with `vsce --no-dependencies`. Its manifest identifies `techflowasia.mittr-coder` and requires `engines.vscode: ^1.107.0`, with exact `@types/vscode: 1.107.0` and a static `viewsContainers.activitybar` contribution that preserves saved layouts. This merged shared baseline is defined by `openspec/specs/approval-recovery/spec.md` and supersedes this plan's earlier `^1.146.0` starting point. `packages/server` is a loopback-only browser host, not the Mittr production authentication service.

`docs/verification/approval-recovery.md` records scoped lifecycle observations for a shared candidate, not completion of this change's broader API audit, initial sign-in, exact-artifact acceptance or registry installation. Reuse evidence only for the exact artifact and check it establishes; do not transfer its results to a rebuilt candidate or released v0.11.4.

Before implementation, `docs/releasing.md` described both tag-triggered release publication and explicit maintainer upload, and `.github/workflows/release.yml` published on tag pushes. Implementation removed the automatic trigger and retained manual dispatch as a legacy reference outside the supported local procedure; dispatch remains a separately authorized public operation.

## Goals / Non-Goals

**Goals:** Establish one traceable VSIX across registries, separate local validation from public mutations, and make publication and verification resumable without exposing credentials. Keep the release PR/tag gates while removing the Actions dependency from the release publication path.

**Non-Goals:** No runtime registry client, authentication implementation, untested editor compatibility downgrade, bulk publisher migration, CLI registry publication, or public account/namespace changes during implementation. Antigravity compatibility adjustments are limited to API-audited, tested changes; they do not establish Devin support. No redesign of unrelated CI checks.

## Decisions

### 1. Reuse the verified GitHub Release asset

Publish the existing VSIX, not the source directory. Before publication, confirm the release PR is merged, the tag resolves to its merge commit and is contained in `origin/develop`, and the extension/CLI manifests agree with the release version. Inspect the VSIX's embedded manifest, license, bundled runtime files, and metadata. Record its SHA-256 and verify it against the GitHub Release asset. The download location must be an isolated release staging directory, not a source file replacement.

Bind compatibility evidence to an artifact record containing the full source commit, embedded extension version, and SHA-256 of the exact VSIX installed during testing, plus the tested editor versions and results. Record source provenance when packaging from a clean checkout; do not infer the source commit from the filename or version alone. Before publication, match the downloaded GitHub Release VSIX against that record and verify that its release tag resolves to the recorded source commit. Passing tests on another candidate or release do not certify the selected asset.

Retain these records in version-controlled `docs/verification/publish-extension-open-vsx.md`, created during implementation and updated in subsequent verification/publication documentation commits or PRs. This location survives OpenSpec archival and does not depend on chat or temporary files. Key each entry by source commit, embedded version and SHA-256; record clean-checkout packaging provenance, test date, editor product versions/API bases/platforms, each acceptance result and pending prerequisite, and candidate-to-release relationships. Add release/tag and exact-version registry links when available. Preserve failed and superseded entries, and exclude tokens, authorization codes and unnecessary account identifiers. Evidence-only documentation commits do not change the recorded artifact source commit. Before publication, persist and review the selected artifact's complete passing local acceptance record; append remote verification results afterward and retain pending status until those checks finish.

If the release asset is rebuilt, differs in checksum/version, or comes from another commit (including a post-merge commit), prior candidate results are not sufficient. Rerun the required local VSIX acceptance checks on that exact release asset: Antigravity installation, activation, chat, approved tool action and initial sign-in, plus VS Code/Insiders regressions. Record its own commit, version, SHA-256 and results before publication. A checksum mismatch with the artifact actually authorized for upload remains a blocker; retesting does not permit modifying or repackaging a released asset. If compatibility depends on code changes absent from an existing release, obtain separate authorization for a new release containing them rather than publishing the older asset as compatible.

Alternative: let Open VSX tooling rebuild from the checkout. Rejected because packaging drift could produce different artifacts with the same version, and pnpm dependency traversal is unnecessary for the existing bundled extension. If eligibility checks require a package change, prepare a new release rather than silently editing an already released VSIX.

### 2. Use the Open VSX CLI only as release tooling

Use exact development dependency `ovsx` 1.4.0 in `apps/extension`, with the lockfile updated. Its inspected help/implementation accepts a prepackaged VSIX both positionally and through `--packagePath`; the supported procedure deliberately selects the unambiguous positional VSIX form. Do not add it to runtime dependencies or bundle it in the extension:

```sh
pnpm --filter mittr-coder exec ovsx publish /absolute/path/to/mittr-coder-X.Y.Z.vsix --registryUrl https://open-vsx.org
```

This is a documentation example, not an automatically executed command. It requires `OVSX_PAT` to be privately injected for that one invocation. Never pass the token through `--pat`, echo it, enable shell tracing, or use login persistence that can fall back to plaintext storage. An assistant must use the private secret-input mechanism; if it is unavailable, stop rather than ask for a token in chat.

Alternative: unversioned `npx ovsx` or a global install. Rejected because behavior and prerequisites would vary between releases. CI/OIDC trusted publishing is also excluded because the required path is maintainer-operated and independent of Actions.

### 3. Treat namespace authority as an external prerequisite

Document Open VSX account setup, the current publisher agreement, token creation, and membership in the `techflowasia` namespace. Verify namespace ownership through the registry's current ownership process before the first public publication. Marketplace ownership does not imply Open VSX ownership; creating a namespace alone does not establish exclusive rights. Inspect existing namespace state first, and obtain separate authorization before creating or claiming it. Stop on conflicting ownership instead of changing the extension publisher.

Alternative: publish under a personal namespace. Rejected because it changes the extension identity, installed update path, and sign-in callback authority.

### 4. Make the release path local and explicit

Update `docs/releasing.md` into one authoritative sequence: prepare and check the release branch, merge its PR, verify the merged commit, build/package and inspect both assets from that commit, create/verify its annotated tag, and explicitly create the GitHub Release with matching changelog notes and both assets. Keep existing published tags and releases intact. If a release already exists, inspect its metadata/assets before resuming; do not use a generic create-failure/upload-with-clobber fallback.

Change `.github/workflows/release.yml` to a manual-dispatch-only definition retained for reference, clearly marked as outside the supported local release procedure. Remove its automatic tag-push trigger; no Open VSX publishing job or registry secret is added. Existing CI remains separate. This narrowly reconciles the publication path rather than redesigning the release checks.

After the GitHub Release is verified, Marketplace and Open VSX are independent, explicitly authorized publication steps. Failure at one registry does not roll back the other registry or remove the GitHub Release. Authorization to implement this change or merge its PR does not authorize a public publication.

Alternative: leave the tag-triggered workflow active and document local publication as a fallback. Rejected because pushing a tag would still cause an implicit public mutation and could race maintainer uploads.

### 5. Verify registry state rather than trusting command exit status

Before upload, query the exact namespace/name/version on `https://open-vsx.org`; a registry/network error is not proof that the version is absent. After upload, read that exact version's public metadata, follow its download URL, inspect the downloaded VSIX identity/version, and compare its SHA-256 with the staged release asset. Use the metadata-provided download URL rather than guessing a filename. Treat a checksum mismatch as a blocker; do not weaken the check or overwrite either artifact.

Install from the registry in a clean profile of an actual Open VSX-configured editor with a supported VS Code base. Verify the installed version, activation, and chat opening. If credentials or a compatible editor are unavailable, report those checks as pending; local VSIX tests are not evidence of registry installation. Initial Antigravity certification must include the real sign-in round trip required by decision 7. General registry verification does not require repeating sign-in after that certification; when performed, it uses the existing backend and an already allowlisted, observed scheme, never a guessed scheme. Missing initial sign-in prerequisites leave Antigravity certification incomplete.

Alternative: treat a successful upload or a local VSIX install as completion. Rejected because neither proves public registry availability or editor registry installation. On timeouts or duplicate-version errors, inspect the exact remote version before any bounded retry. If the existing version matches, verify it normally; if it differs, stop and resolve with a new authorized patch release. Never unpublish as automatic recovery.

### 6. Keep installation and compatibility guidance separate

Update the root and extension READMEs with distinct Marketplace, Open VSX, and release-VSIX instructions, plus `docs/architecture.md` distribution guidance. Link the Open VSX page at `https://open-vsx.org/extension/techflowasia/mittr-coder`, describing availability as pending until a real listing/version is verified. Search/install instructions use the editor's configured registry and do not change registry settings behind the user's back.

Preserve the merged shared baseline: `engines.vscode: ^1.107.0`, exact `@types/vscode: 1.107.0` and the Activity Bar contribution without overriding saved layouts. Do not restore the superseded `^1.146.0` minimum. Any further minimum change requires the API audit and tests in decision 7. Explain that Open VSX alone does not establish support for an older editor base or configure Mittr backend redirect allowlists. Do not claim that every fork uses Open VSX, accepts this package, or supports the same callback scheme. Document Antigravity support by exact tested editor/base versions and distinguish local VSIX verification from registry verification.

For the README latest-version table covering VS Code, Insiders, Antigravity IDE, Devin, and Windsurf, record the lookup date, channel, platform scope, and official public links. State a base only when public sources directly establish it for the latest listed product version. Otherwise mark the base and engine eligibility as unconfirmed, which is not a demonstrated incompatibility. Identify source disagreements and manufacturer-confirmed renames explicitly. Do not infer a latest base from older changelog entries, absence of later updates, or installed manifests. Keep local manifest/API audit/runtime results in separate compatibility test records; they may establish a test target's base but cannot fill a public-evidence gap in the README. Documenting Devin/Windsurf versions is not certifying their runtime support.

Alternative: lower the engine range to maximize installs. Rejected because installation acceptance is not evidence of working APIs; only the targeted compatibility audit below can justify a change.

### 7. Establish Antigravity compatibility before claiming support

At the start of compatibility testing, select the latest Antigravity IDE release listed by official public release sources, record the lookup date, channel, platform, source links, and any disagreement with changelog text, and pin that product version as the acceptance target. Do not choose an older installed build as a substitute. Later releases do not silently move this pinned target; refreshing it requires an explicit recorded decision and renewed checks. Inspect the selected build to record its VS Code API base and configured registry in compatibility test records. Local manifests are permitted for these test records, not as substitutes for public README evidence. Do not equate product version with API base or assume every build uses Open VSX.

Inventory the VS Code APIs and any proposed APIs used by extension activation, webview/chat, URI handling, secret storage, tool execution, and editor adapters. Compare them with the selected base and exact `@types/vscode: 1.107.0`. Start from the merged shared baseline, not the superseded `^1.146.0` minimum. Retain the baseline when compatible; any further change must be justified by the inventory and verified on the selected Antigravity build, with aligned development typings/test configuration and type/build checks. Replace unsupported usage with a compatible equivalent only when existing behavior and security can be preserved, using capability detection and safe fallbacks rather than product-name branching. If compatibility cannot be established, report the failure and leave the Antigravity deliverable incomplete. Do not bypass the engine check, substitute an older build, or count an unsupported outcome as satisfying acceptance.

Use isolated profiles and test workspaces, never the user's regular editor state. Verify local VSIX installation without force/compatibility bypasses, activation, chat rendering, a model-backed message, and a user-approved harmless tool action. Initial Antigravity certification requires successful verification of the existing authentication flow with a test account: observe `vscode.env.uriScheme` through the sanitized sign-in diagnostics, confirm the exact callback allowlist prerequisite, complete the browser round trip and token exchange in the initiating window, and check account/catalog state without exposing credentials. Backend configuration changes remain out of scope; missing account or allowlist prerequisites leave certification pending, not passed.

Run regression checks on supported VS Code and VS Code Insiders builds for activation/chat and scheme-specific callback handling. Retain authorization and secret-storage boundaries. Record versions and results for each editor separately. After an authorized Open VSX publication, repeat registry installation and activation/chat checks in a clean Antigravity profile whose configured registry is Open VSX. Local VSIX installation cannot substitute for this registry evidence.

Alternative: only document Antigravity's callback URI. Rejected because it does not demonstrate installation or runtime support. Alternative: hard-code a lower engine version or special-case the editor name. Rejected because neither proves API compatibility. Use editor capability/API compatibility, not product-name detection, for any necessary adaptation.

### 8. Functional acceptance revision — 2026-12-05 (current)

The owner explicitly replaced the additional evidence gates for 5.6/5.7 with functional acceptance. Task 5.6 requires normal initial Antigravity browser sign-in/exchange in the initiating editor, signed-in presence and catalog/model use. Task 5.7 requires separate isolated Stable/Insiders installation, activation/chat, normal scheme-specific sign-in/exchange, catalog/model use and an explicitly approved harmless action with verified disk effect. Record actual artifact source/identity/version/hash, editor/API/build, profile/workspace, times, evidence references and limitations. Missing required functional proof remains unresolved; observed functional failure, secret exposure or approval bypass is not waived.

Independent effective-policy confirmation, extra automated security-boundary mapping/message-console inspection, formal replacement-build disposition and supplementary byte-binding/error/approval-evidence audits are accepted limitations rather than completion gates for these two tasks. Functional success does not prove exact allowlist entries, safe uninspected surfaces or error non-relevance. Explicit approval before execution remains required; Done/final prose alone is insufficient. Actual replacement-build functional evidence is still required, but separate target sign-off is not. Preserve wrong-instance attempts, build transitions and unknown causes. Task 5.5 and publication identity/hash/registry checks are unchanged. New v0.11.5 artifacts require their own functional acceptance; no publication is authorized.

This section supersedes the independent allowlist/expanded inspection gate in section 7 for 5.6/5.7. The previous protocol below is historical, not an additional current gate. Changing criteria does not itself complete a checkbox; reconcile evidence against the new criteria separately.

### 8a. Historical repeatable acceptance protocol (superseded for 5.6/5.7)

Functional authentication and deployed policy are two evidence tracks, not interchangeable success signals. For every observed exact URI (`antigravity-ide`, `vscode`, `vscode-insiders` callbacks under `techflowasia.mittr-coder/auth/callback`), functional proof requires normal browser initiation, sanitized Output start/success UTC timestamps, initiating/receiving process-window identity, signed-in presence and authenticated catalog/model operation. Never extract/replay real codes. Configuration proof requires an independent backend owner/authorized verifier's effective-prod reference, UTC, role, per-URI allowlisted/not allowlisted/unknown and exact/other policy, active revision coverage and limitations, with no mutation. Current-state confirmation cannot certify historical deployment state without revision/time evidence. Requests/source defaults are not confirmation; functional PASS plus missing configuration remains overall BLOCKED.

Before execution, record the exact artifact tuple, editor/API/build/platform, profile origin, workspace, required surfaces and expected checks. Use the existing successful candidate runs where they establish those checks; do not repeat model/tool/sign-in effects solely because backend access is unavailable. Each approved action needs saved exact proposal, pre-action file absence/unchanged state, explicit one-time approval, execution and independently checked bytes. Final prose/Done is insufficient to establish ordering. Record installation byte comparisons and editor-added manifest metadata separately.

Inspect extension-host and Mittr Output from activation through model/action completion, naming log runs, UTC interval/timezone conversion, line coverage and errors. Preserve pre-activation/other host warnings and explain classification; unresolved relevant errors block the check rather than being assumed unrelated. Runtime PASS means no observed Mittr host-API errors in that defined interval, not all-host error freedom.

Secret acceptance combines automated boundary coverage (callback, SecretStorage and webview messages) with named runtime log/visible-webview inspection. Record safe collection method, inspected intervals and bearer/JWT/callback-query/token-assignment findings without dumping stores, raw log directories or credential-bearing captures. The acceptance reviewer must explicitly disposition webview-message/console coverage using safe existing instrumentation/inspection; required unavailable surfaces remain blockers. Sanitized excerpts and zero pattern matches cannot establish hidden-state safety. State browser/network/hidden DOM/storage and uninspected-console limits without claiming an exhaustive audit; preserve any observed exposure as failed evidence. This protocol does not authorize new instrumentation code or weakening secret boundaries.

Antigravity remains pinned as before. Record Stable/Insiders regression targets before runs. If a build changes, preserve partial/wrong-instance outcomes and unknown causes, obtain the test owner's explicit replacement-build disposition/rationale, and bind the replacement's full regression set to its actual build. Fresh-origin proof does not transfer retrospectively. These clarifications do not complete outstanding 5.6/5.7 gates or retrospectively approve Insiders build changes.

Store task/check outcome, expected/actual, evidence filenames/method, UTC, artifact/editor tuple, limitations and blocker owner in the durable verification record. Keep per-check PASS/FAIL/BLOCKED distinct from incomplete overall BLOCKED and never erase failed subchecks. Task 6.1 must distinguish PR submission/merge from review evidence: PR #130 merged by explicit maintainer direction at `581493b7ff74597717a32d2249fc4d5d0fbea27c`, but no submitted review was present in the inspected record. Do not imply review approval or complete that checkbox merely from merge.

## Risks / Trade-offs

- **Namespace/account approval delays** → Keep publication gated, document the exact unmet prerequisite, and retain verified VSIX installation as the fallback.
- **Registry propagation or upload ambiguity** → Inspect the exact version and download before retrying; do not claim completion while verification is pending.
- **Artifact changes during handling** → Stage and hash the release asset, publish the file directly, then hash the registry download; stop on mismatch.
- **Older editor bases or unallowlisted callbacks** → Audit the selected Antigravity API base before changing the minimum, test existing editors, and report backend configuration prerequisites separately.
- **Unavailable Antigravity or account access** → Keep local/runtime/auth/registry evidence independently pending; do not label support complete from type checks alone.
- **Accidental tag-triggered release publication** → Remove the automatic workflow trigger and test workflow configuration locally before the next tag push.
- **Manual release mistakes** → Document explicit preconditions and recovery checkpoints; retain local build/test checks and both-asset verification.
- **Token disclosure** → Environment-only, single-command secret injection; no plaintext token files, argument flags, chat input, or token logging.

## Migration Plan

1. Inspect and record the Antigravity target, audit API compatibility against the merged `^1.107.0` engine/exact `1.107.0` typings baseline, and implement only justified compatibility changes. Preserve the Activity Bar contribution and saved layouts. Keep recovery lifecycle evidence scoped to its recorded checks; broader acceptance remains pending until independently established. Implement documentation, pinned release tooling, and the narrow workflow trigger change on the task branch. Add credential-free checks for manifest identity, the audited engine range, packaging eligibility, documentation links, and absence of an automatic release publish trigger.
2. Run `pnpm run compile`, `pnpm test`, and `openspec validate --strict --all`; package and inspect a VSIX without any registry token. Validate the selected CLI's publish/help behavior without uploading. Complete isolated-profile Antigravity VSIX, chat/tool, and authenticated callback checks, plus VS Code/Insiders regressions. Record missing environment/account access as pending. Keep public publication/registry installation tasks distinct from these local checks.
3. Merge through the normal PR process. No version bump, tag, account creation, or public upload is implied by this planning change or its implementation.
4. For a separately authorized publication, satisfy namespace/account prerequisites, select a verified release asset, perform the gated publication, and complete exact-version download and clean-profile editor verification. Only then mark the version as available in installation guidance.
5. If publication fails, keep existing release channels and artifacts intact. Correct local tooling/docs in a follow-up PR, or issue a new release when package content must change. Do not delete remote versions, rewrite tags, or re-enable automatic publication as a recovery shortcut.

## References

- Open VSX CLI documentation: `https://github.com/eclipse/openvsx/tree/master/cli` (positional VSIX publication, `OVSX_PAT`, registry selection, and namespace ownership caveats).
- Namespace ownership: `https://github.com/eclipse/openvsx/wiki/Namespace-Access`.
- Existing backend/client contract: `docs/sign-in-api.md`; unchanged by this design.
