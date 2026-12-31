# Releasing Mittr Coder

**Latest release: v0.13.1** (GitHub Release, Open VSX and the Visual Studio Marketplace, 2026-12-30). The v0.13.1 evidence is in [its packaging, acceptance and GitHub Release record](../06-records/publish-extension-open-vsx.md#v0131-merged-source-packaging--2026-12-30-candidate-no-tag-release-or-publication), [its Open VSX section](../06-records/publish-extension-open-vsx.md#v0131-open-vsx-publication--2026-12-30-complete-owner-authorized-owner-executed-upload) and, for the Marketplace file, [install-history.md](../06-records/install-history.md#marketplace-and-open-vsx).

**Previous release: v0.13.0** (GitHub Release, Open VSX and the Visual Studio Marketplace, 2026-12-17). The v0.13.0 evidence is in [its tag, GitHub Release and registry section](../06-records/publish-extension-open-vsx.md#v0130-tag-github-release-open-vsx-and-marketplace-publication--2026-12-17-maintainer-authorized) and [its packaging and acceptance record](../06-records/publish-extension-open-vsx.md#v0130-merged-source-packaging-and-exact-artifact-acceptance--2026-12-17-candidate-no-tag-release-or-publication).

**Earlier release: v0.12.0** (GitHub Release, Open VSX and the Visual Studio Marketplace, 2026-12-11). The v0.12.0 evidence is in [publish-extension-open-vsx.md](../06-records/publish-extension-open-vsx.md#v0120-tag-and-github-release--2026-12-11-maintainer-authorized) and [its Open VSX and Marketplace section](../06-records/publish-extension-open-vsx.md#v0120-open-vsx-and-marketplace-publication--2026-12-11-maintainer-authorized). The v0.11.6 evidence is in [publish-extension-open-vsx.md](../06-records/publish-extension-open-vsx.md); the 0.11.4 and 0.11.5 sections below are historical records of earlier decisions. The procedure sections apply to any future release.

## Authorization boundary

Implementation, packaging, tests and a merged implementation PR do **not** authorize a version bump, tag, GitHub Release, Marketplace/Open VSX upload or account/namespace mutation. Obtain explicit maintainer permission for each selected release/publication and any account operations. Never publish as a side effect of a build or test. The supported procedure below is local and does not depend on GitHub Actions. `.github/workflows/release.yml` is a legacy manual-dispatch-only reference outside this procedure; do not dispatch it as a validation check.

## Prepare and review a release (only after release authorization)

### Recorded owner exception — acceptance evidence follow-up (2026-12-05)

**Current reconciliation result:** 5.6/5.7 are checked / functional PASS for the recorded earlier 0.11.4 candidate only; see the [per-editor evidence mapping](../06-records/acceptance-summary.md#completed-functional-reconciliation--2026-12-05). Pending-reconciliation/BLOCKED text below records earlier checkpoints. v0.11.5 still requires its own exact-artifact functional acceptance; accepted limitations and separate publication authorization remain in force.

**Current superseding criteria:** the owner later authorized functional acceptance for 5.6/5.7; see the [current decision and accepted limitations](../06-records/publish-extension-open-vsx.md#current-owner-decision--functional-acceptance-2026-12-05). Successful normal sign-in/catalog/model use and separate Stable/Insiders installation, activation/chat and explicitly approved harmless action establish the required functional scope. Independent policy confirmation, expanded security evidence, formal replacement-build disposition and supplementary audits are disclosed limitations, not completion gates. The preparation-only/BLOCKED text below records the earlier decision, not current task criteria. Checkboxes await evidence reconciliation; no new artifact is certified by this policy change and publication remains unauthorized.

The project owner explicitly directed skipping the wait for backend/tester evidence requests BE-01–03 and TEST-01–08 to assess and prepare build/release work. See the [durable owner waiver](../06-records/publish-extension-open-vsx.md#owner-waiver-for-acceptance-evidence-follow-up-2026-12-05) and [acceptance summary](../06-records/acceptance-summary.md#owner-waiver--2026-12-05). This is a bounded decision to proceed with preparation despite missing evidence, **not acceptance PASS or publication permission**. Tasks 5.6/5.7 remain unchecked/BLOCKED for acceptance; the external evidence wait is deferred for preparation only.

Unverified items include effective production redirect policy for all three callback URIs, required webview-message/console and automated-boundary evidence mapping, Insiders replacement-build disposition/completeness and relevant host-error classification, and approval-evidence audit gaps. Successful functional sign-in does not prove exact allowlist policy or secret safety. Saved errors, routing failures and unknown-cause build transitions remain part of the record. Do not advertise complete Antigravity certification or comprehensive security verification.

For any later release PR/notes, disclose the missing checks, their risks and the waiver reference, distinguishing tested candidate results from the selected release artifact. Before a public operation, explicitly review residual risk and obtain permission for its version/channel; this preparation-only waiver does not override the publication gates below. Version `0.11.5` is a recommendation, not an approved selection in this record. No bump, release branch, tag, upload or production mutation is authorized by documenting this exception.

Unchanged gates: normal release branch/PR/review controls; fresh compile/tests/types/lint; packaging from the exact merged source; version/content/license inspection and SHA-256 for both assets; exact-artifact acceptance; registry authority/private credentials and remote verification. Existing v0.11.4 assets must not be replaced. A new build cannot inherit the earlier candidate's acceptance or this waiver as a blanket exemption from testing.

Subsequent owner authorization selected **v0.11.5** and explicitly permitted committing/pushing the waiver, preparing the release branch, local checks/packages and a release PR. See [v0.11.5 preparation evidence](../06-records/release-v0.11.5.md). This supersedes the earlier recommendation-only status for preparation, not its acceptance limitations. Merge, tags, GitHub Release and registry publication remain unauthorized.

1. Check `git status --short --branch`; stop on unrelated changes. Fetch, fast-forward `develop`, and create `release/vX.Y.Z` from it. Do not prepare releases directly on `develop`.
2. Bump `apps/extension/package.json` and `packages/cli/package.json` to the same plain SemVer. Leave private package versions unchanged. Add a dated `X.Y.Z` section to `apps/extension/CHANGELOG.md`, moving applicable Unreleased entries; update both README release examples.
3. Install with the committed pnpm version and `pnpm install --frozen-lockfile`. Run `pnpm run compile`, `pnpm test`, `openspec validate --strict --all`, `pnpm run check-types`, `pnpm run lint` and `git diff --check`. Headless Linux extension tests need Xvfb. These checks need no registry credentials.
4. Build preliminary VSIX and CLI artifacts without uploading:
   ```sh
   pnpm --filter @mittr/cli run package
   pnpm --filter mittr-coder exec vsce package --no-dependencies
   ```
5. Commit release preparation, push the release branch, and open a PR to `develop` with `gh pr create --base develop --assignee @me`. Review the recorded local CI results for the exact candidate commit; CI runs locally only, so do not dispatch or wait for GitHub Actions checks. Missing local results are not a passing run. Merge only through the repository review process.

## Verify the merged source and package both assets

1. Read the merged release PR's full merge commit using `gh pr view <number> --json state,mergeCommit,baseRefName,headRefName`. Confirm state MERGED, base `develop`, release branch and versions. Fetch `origin/develop` and verify `git merge-base --is-ancestor <merge-commit> origin/develop`.
2. Package from a clean disposable checkout of that exact commit (not the pre-merge release branch). Record the full commit, clean status, platform, Node/pnpm versions and commands in `docs/verification/publish-extension-open-vsx.md`. Evidence-only later commits do not change the artifact source commit. Run the local checks and build both assets there.
3. Inspect `extension/package.json` and `extension.vsixmanifest` inside the VSIX: publisher `techflowasia`, name `mittr-coder`, version X.Y.Z, engine range, MIT license, icon, repository/listing metadata, `dist/extension.js` and bundled webview assets. Confirm no release tool, credentials or node_modules are packaged. Inspect the CLI tarball's manifest, version, license, bundled command/web page and absence of runtime dependencies/install scripts. Run `pnpm --filter @mittr/cli run smoke` on Node 22 and 24 where available; label unchecked platforms/runtimes pending.
4. Stage both files outside the source checkout and compute SHA-256 (`shasum -a 256 <file>` on macOS). Keep this candidate distinct from any existing GitHub Release. Record artifact identity, version, source commit, hashes and exact editor/API/platform acceptance results. Rebuilt or different-hash artifacts require their own acceptance; a matching version alone is insufficient.

## Tag and explicitly create the GitHub Release

Only proceed with permission for this public operation. Confirm the tag is absent remotely before creating an annotated `vX.Y.Z` on the verified merge commit. If it exists, inspect it; never move or rewrite it. Verify annotation with `git cat-file -t vX.Y.Z` (must be `tag`) and peeled commit with `git rev-parse vX.Y.Z^{commit}` (must equal the merge commit). Push only that tag after approval. Pushing it does not trigger publication.

Extract the exact version's non-empty changelog section into a reviewed notes file. Confirm both staged assets have the expected versions/hashes and create the release explicitly:

```sh
gh release create vX.Y.Z /absolute/staging/mittr-coder-X.Y.Z.vsix /absolute/staging/mittr-X.Y.Z.tgz --verify-tag --title "Mittr Coder vX.Y.Z" --notes-file /absolute/staging/release-notes.md
```

This is a gated example, not a build step. Verify public release metadata, tag and both asset names/sizes; download both into a second isolated directory and compare SHA-256 with staging. Record release/tag links and hashes. If a release already exists or creation times out, inspect `gh release view vX.Y.Z --json tagName,targetCommitish,assets,url,isDraft,isPrerelease` and download existing assets first. Never use a generic create-failure/upload fallback or `--clobber`. Missing assets require separately reviewed resumption; differing content requires a new authorized release, not replacement.

## Registry prerequisites

Step-by-step for both registries, with their management pages and verification: [marketplace-publish.md](marketplace-publish.md).

Marketplace and Open VSX publication are independent, separately authorized steps after the GitHub Release is verified. Failure in one must not remove the release or roll back the other channel.

For Marketplace, verify the owner's `techflowasia` publisher authority at <https://marketplace.visualstudio.com/manage> and use an Azure DevOps PAT with Marketplace Manage scope. Do not rename the publisher: installed update identity and callback authority depend on it.

For Open VSX, consult the current [publishing instructions](https://github.com/eclipse/openvsx/wiki/Publishing-Extensions) and [Namespace Access](https://github.com/eclipse/openvsx/wiki/Namespace-Access). The owner needs an Eclipse account linked to the same GitHub account used at Open VSX, must review/accept the current Publisher Agreement (not the separate ECA), and creates an access token in <https://open-vsx.org/user-settings/tokens>. Inspect existing `techflowasia` namespace membership and verified ownership first. Marketplace ownership is not Open VSX ownership; namespace creation alone does not grant verified ownership. Account creation, namespace creation or ownership claims need separate permission. Stop on conflicting ownership; never substitute a personal publisher.

## Publish the exact verified file (only after explicit registry permission)

Before either registry upload, verify the selected release's merged PR, annotated tag resolving to its merge commit contained in `origin/develop`, extension/CLI version agreement and both GitHub assets. Download the VSIX into isolated staging; inspect it and record its SHA-256 without modifying or repackaging it. Match full source commit, embedded version and SHA-256 against the durable acceptance record. Compatibility changes absent from an older release require a separately authorized new release.

Required local acceptance on the exact selected asset includes pinned Antigravity installation, activation, chat/model-backed message, an approved harmless tool action and initial sign-in, plus functional VS Code/Insiders regressions under the current 5.6/5.7 criteria. A rebuilt artifact, post-merge source change, new version or different hash requires repeating those checks on that exact asset. Review and persist passing local evidence **before** upload. Missing test access or required functional evidence, a callback actually rejected by backend policy, or observed secret exposure/approval bypass blocks the affected acceptance; missing independent policy confirmation or supplementary inspection alone is an accepted limitation under the owner revision, not a publication prerequisite. Recovery lifecycle tests alone do not certify this release. Separate publication permission and all artifact/registry checks remain required.

Use extension development-only `ovsx` **1.4.0** (Node 22+), not global/unversioned tooling. Its `publish --help` and implementation accept a positional prepackaged VSIX; this path does not rebuild source. No CLI/runtime dependency imports it. Commands below are examples for an already authorized operation, not scripts to run during implementation:

```sh
pnpm --filter mittr-coder exec ovsx publish /absolute/staging/mittr-coder-X.Y.Z.vsix --registryUrl https://open-vsx.org
pnpm --filter mittr-coder exec vsce publish --packagePath /absolute/staging/mittr-coder-X.Y.Z.vsix
```

Privately inject `OVSX_PAT` or `VSCE_PAT` into **one command's environment**. Assistants must use the private secret-input facility; stop if it is unavailable. Never request tokens in ordinary chat, put them in command arguments (`--pat`/`-p`), repository/plaintext files, clipboard substitutions or shell history, print environment values, enable shell tracing/debug logging, or use login persistence that may fall back to plaintext. Do not add registry secrets or publishing jobs to CI. Builds and tests must remain credential-free.

## Exact-version preflight, verification and recovery

1. Query `https://open-vsx.org/api/techflowasia/mittr-coder/X.Y.Z` before upload. Only an explicit registry not-found response establishes absence; network errors, authorization errors and timeouts do not. Inspect existing versions instead of using skip-duplicate behavior.
2. If absent and authorized, upload the staged VSIX unchanged. On duplicate-version errors or ambiguous upload outcomes, inspect the exact remote version before a bounded retry. Do not retry indefinitely.
3. Read exact-version public metadata, check namespace/name/version, follow its metadata-provided VSIX download URL (do not guess filenames), inspect the downloaded manifest and compare SHA-256 to the verified GitHub Release asset. Any mismatch blocks acceptance. Do not weaken checksum checks, overwrite/unpublish versions, rewrite tags or repackage a release to recover.
4. Install that exact version from the Extensions view of a fresh Antigravity profile whose actual configured registry is Open VSX and whose API meets the package requirement. Do not change registry settings automatically. Record installed identity/version, activation and chat separately from local VSIX tests. General registry checks need not repeat an already passing initial sign-in certification; missing initial sign-in remains a support blocker.
5. Persist exact-version metadata/download/release links, checksum comparisons, editor versions/API/platforms and results in `docs/verification/publish-extension-open-vsx.md` through a documentation commit/PR. Preserve failed/superseded records and pending checks. Only then update installation guidance to claim that exact version available. Check Marketplace separately at <https://marketplace.visualstudio.com/items?itemName=techflowasia.mittr-coder> and install in a clean profile.

Keep published channels and artifacts intact. Package defects require a new authorized patch release. If a historical release bypassed a PR, retain its tag/assets and record the exception rather than rewriting history. Branch protection is an external prerequisite, not justification for bypassing review or claiming CI success. If it requires obsolete remote CI checks, ask a maintainer to reconcile the rule with local-only CI before merge.
