# v0.11.5 release preparation — 2026-12-05

## Authority and source

The project owner explicitly selected v0.11.5 and authorized committing/pushing the latest waiver and preparing a release PR, **without publication**. Waiver commit `b9eb68b` was pushed on `test/open-vsx-remaining-acceptance`. Branch `release/v0.11.5` was created after fetching, switching to `develop` and pulling with `--ff-only`; base was `581493b7ff74597717a32d2249fc4d5d0fbea27c`. The evidence/spec/waiver branch was then fast-forwarded into the release branch through `b9eb68b` before release edits. No prior work was discarded.

Extension and CLI manifests now both select 0.11.5. Both README download examples are explicitly conditional on future publication; the public-source compatibility table remains historical v0.11.4 evidence. The changelog discloses acceptance limitations. See the [owner waiver](publish-extension-open-vsx.md#owner-waiver-for-acceptance-evidence-follow-up-2026-12-05).

## Local checks and preliminary packages

The [v0.11.5 exact-artifact functional acceptance plan](v0.11.5-functional-acceptance-plan.md) defines source/hash binding, isolated per-editor checks and result rules before execution. It is planning only; no new runtime acceptance is claimed by adding the plan.

Environment: macOS arm64, Node 24.21.0, pnpm 12.21.0. These are pre-merge preparation checks on the release working tree, not verified merged-source release artifacts.

- `pnpm install --frozen-lockfile`: passed; no lockfile update.
- `pnpm run compile`: passed, including webview bundle checks.
- `pnpm test`: exit 0. Distribution 6, protocol 137, core 520, webview 318 (27 files), host 831, server 51, extension 67 and CLI 205 passing. Host **21 pending**, CLI **3 pending** remain pending, not PASS. Existing tests were not removed or relaxed.
- Automated extension-host output includes session-bound SDK receipt/unresolved signed-in-session diagnostics. Exit 0 does not establish an error-free authenticated editor run or classify every host diagnostic as unrelated.
- `pnpm run check-types`: passed.
- `pnpm run lint`: exit 0; two curly warnings remain at `apps/webview-ui/src/components/ModePicker.tsx:22` and `packages/host/src/test/mittr-catalog.test.ts:169`. No unrelated lint cleanup included.
- `openspec validate --strict --all`: 30 passed, 0 failed.
- `node --test scripts/distribution.test.cjs`: 6 passed.
- `pnpm --filter @mittr/cli run package` and `pnpm --filter mittr-coder exec vsce package --no-dependencies`: passed without upload.
- `pnpm --filter @mittr/cli run smoke`: all checks passed on Node 24, including isolated installation, version/help, loopback page/CSP, authenticated API checks and clean shutdown. Node 22 smoke and other platforms remain unchecked in this preparation run.

Preliminary local files (ignored build output, not attached/uploaded, not the final release assets):

```text
apps/extension/mittr-coder-0.11.5.vsix
bytes: 220774
SHA-256: f892d5bb60e577da1e3347ef76952a918dda5c10a12c434d12ef8b29fa90e2dd

packages/cli/mittr-0.11.5.tgz
bytes: 248457
SHA-256: edcb1e4925ea3a0bf1b2c95289e7b7567a44378f02a77a492e118e91713ecc88
```

VSIX inspection confirmed `techflowasia.mittr-coder`, version 0.11.5, engine `^1.107.0`, runtime/webview assets, license file/icon, version in VSIX manifest and no node_modules or .env paths. This is a scoped archive inspection, not an exhaustive credential audit. CLI pack validation and manifest inspection confirmed 0.11.5 and no runtime dependencies or install scripts. Its existing metadata remains `private: true`, `license: UNLICENSED`; release review must acknowledge this distribution/licensing distinction rather than assume the CLI tarball is MIT solely because the extension is. No licensing policy change was made.

## Local verification in place of remote CI for PR review

For PR #131 head `8722830a86857c908ba030e49420b1470a003982`, the read-only review found zero GitHub check runs and zero workflow runs. `.github/workflows/ci.yml` is manual-dispatch-only while Actions billing is unresolved; changing Draft to Ready does not trigger automatic CI. Record remote CI as **NOT RUN**, never PASS. Its release-PR validation step is conditional on a `pull_request` event and is skipped by ordinary manual dispatch.

The owner requested documenting a local-verification route before requesting PR approval. This is an evidence route for human review, not a branch-protection exemption, a submitted approval or permission to merge. Use the following procedure:

1. Record the full reviewed head SHA, base SHA, working-tree status, platform, Node/pnpm versions, commands and exit results. Distinguish earlier preparation checks from checks rerun after later edits. Preserve pending tests, warnings and scoped host diagnostics. Keep sanitized results durable; private raw logs are not required in the repository.
2. Use the repository commands: frozen install, `pnpm run compile`, `pnpm test`, `pnpm run check-types`, `pnpm run lint`, strict OpenSpec validation, diff checks, both preliminary packaging commands and CLI smoke. `pnpm run ci:local` groups most checks but does not independently validate the release PR or run the Node 22 smoke matrix; do not label it full Linux/Node-matrix parity.
3. Run `.github/scripts/check-release-pr.mjs` locally with `GITHUB_EVENT_PATH` pointing to a temporary JSON event containing the actual GitHub `pull_request` object, including base/head refs and SHAs. Confirm the local checkout equals the reviewed PR head and both commits are available. Never simulate a passing GitHub status. This validator passed during review at `8722830`.
4. For documentation-only follow-ups, review the complete diff and rerun distribution, strict OpenSpec, release-PR validation and whitespace/link/acceptance-gate assertions against the new committed head before requesting approval. Label full-suite/package results as earlier-source evidence; README changes alter packaged contents, so preliminary hashes above do not describe a newly rebuilt package. Any runtime/build/dependency change requires fresh affected/full checks rather than this documentation-only reuse.
5. Include the local evidence, remote CI NOT RUN status and known gaps in the approval request. The reviewer/maintainer must explicitly record whether the local evidence is sufficient for preparation-PR approval under repository policy. If required remote checks prevent merge, stop: do not disable checks, change protection, use an admin bypass or infer approval from an absent status. Retain Draft until review requirements are resolved.

Node 22 smoke and Linux/other-platform validation remain unperformed here, not implicitly covered by macOS/Node 24. Exact merged-source checks/packages and authenticated exact-artifact acceptance remain separate release gates. This review route does not resolve tasks 5.6/5.7 or authorize publication.

## Unfinished gates and risks

**Reconciliation outcome — 2026-12-05:** tasks 5.6/5.7 are now checked as functional PASS for the earlier candidate only, after [mapping the saved report to each required check](acceptance-summary.md#completed-functional-reconciliation--2026-12-05). Earlier unchecked/BLOCKED and awaiting-reconciliation text below is historical. This does not supply missing policy/security evidence or certify the 0.11.5 packages; their exact-artifact functional acceptance remains pending. Publication is still unauthorized.

**Superseding owner revision — 2026-12-05:** [functional acceptance](publish-extension-open-vsx.md#current-owner-decision--functional-acceptance-2026-12-05) now governs 5.6/5.7. Independent policy/security mapping, formal Insiders target disposition and supplementary audits are accepted unverified limitations rather than functional blockers. Task checkboxes await evidence reconciliation; the BLOCKED/preparation-only wording below is historical. Required functional paths, explicit approval and verified effects remain mandatory; failures/exposure/bypass are not waived. These v0.11.5 packages still lack their own exact-artifact acceptance. Local review, merge authorization and publication gates remain unchanged.

Tasks **5.6/5.7 remain unchecked/BLOCKED**. Backend effective allowlist confirmation, required security evidence reconciliation, Insiders replacement-build/error disposition and approval-evidence audit are not supplied by this build. Earlier candidate sign-in/model/tool successes apply only to that candidate, not automatically to these 0.11.5 files. No full Antigravity or comprehensive security certification is claimed.

The owner waiver defers waiting for evidence during preparation only. Exact-artifact acceptance remains required; these preliminary packages have not received authenticated Antigravity/Stable/Insiders acceptance. After an explicitly authorized merge, package/check both assets again from a clean checkout of the actual merge commit, inspect contents and record new provenance/hashes. Do not reuse these pre-merge hashes as final asset evidence.

Remote CI/review must be assessed separately and unavailable/disabled CI must not be called passing. This work does not authorize merge, annotated tag creation/push, GitHub Release, registry uploads, account/namespace mutation or production configuration changes. Existing v0.11.4 assets remain untouched.
