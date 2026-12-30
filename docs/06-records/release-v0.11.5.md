# v0.11.5 release preparation — 2026-12-05

> **Superseded (2026-12-10):** this is a historical v0.11.5 record. v0.11.6 was later released, accepted and published to Open VSX; see [publish-extension-open-vsx.md](publish-extension-open-vsx.md#v0116-exact-artifact-acceptance--2026-12-10-task-75-no-publication). Nothing below was changed.

## Authority and source

The project owner explicitly selected v0.11.5 and authorized committing/pushing the latest waiver and preparing a release PR, **without publication**. Waiver commit `b9eb68b` was pushed on `test/open-vsx-remaining-acceptance`. Branch `release/v0.11.5` was created after fetching, switching to `develop` and pulling with `--ff-only`; base was `581493b7ff74597717a32d2249fc4d5d0fbea27c`. The evidence/spec/waiver branch was then fast-forwarded into the release branch through `b9eb68b` before release edits. No prior work was discarded.

Extension and CLI manifests now both select 0.11.5. Both README download examples are explicitly conditional on future publication; the public-source compatibility table remains historical v0.11.4 evidence. The changelog discloses acceptance limitations. See the [owner waiver](publish-extension-open-vsx.md#owner-waiver-for-acceptance-evidence-follow-up-2026-12-05).

## Latest exact-VSIX runtime reconciliation — 2026-12-05T10:15:39Z

### Maintainer review request — required-check disposition pending

This documentation-only review submission carries the two-file acceptance evidence originally recorded in `cef7dd0b5d1b6696cc61932cbaa9aa9fe7525e08` onto a branch from updated `develop`. It does not rebuild artifacts, change their source or request release authorization. Artifact source/tag target remains **`4eda3157c67562f0d897078514548850bf16e923`**; evidence-only commits are not substitutes. Review against the [maintainer checklist](v0.11.5-maintainer-release-checklist.md), preserving all disclosures and failed-attempt history below.

**Remote CI: NOT RUN.** The inspected original acceptance commit had zero check runs, workflow runs and commit statuses. An aggregate `pending` over an empty status list was not a running job or PASS. No passing remote result is supplied by this submission; inspect the actual review head for any later runs. Local documentation checks are separate evidence, not remote CI or full-suite/build reruns.

**Maintainer response requested before any release-approval proposal:**

- Identify the reviewed full head SHA and applicable required review/check rules, with an authorized reference or explicit uncertainty. Branch-protection and effective-rules APIs returned plan-related 403; this does not prove there are no requirements.
- Record whether the supplied local verification and exact-VSIX acceptance evidence is sufficient for this documentation review under repository policy. If remote checks/reviews are mandatory, keep the gate pending until fulfilled; do not bypass controls or relabel NOT RUN as PASS.
- Record review/disposition of the earlier PR #130/task 6.1 and PR #131 review-evidence gaps. Their merges and the checklist PR #132 merge do not establish submitted review approval for this evidence.
- Explicitly acknowledge residual limitations, actual tested-build scope, Node 22/other-platform CLI gaps and CLI private/UNLICENSED metadata before proposing a separate version/channel-specific release authorization.

**Disposition: PENDING — no maintainer response or required-rule compliance asserted.** Approval/merge of this evidence PR alone does not authorize tags, GitHub Release, registry publication, account/namespace operations or backend changes. Public operations remain separately gated by `docs/releasing.md`.

**Required local functional acceptance: PASS independently in Antigravity, Stable and Insiders on the unchanged v0.11.5 VSIX.** This reconciles returned runtime evidence, not a new test by this owner-account session. Run `20261205T090235Z`, final runtime verification `2026-12-05T10:15:39.137328Z` (local UTC+07:00). Identity `techflowasia.mittr-coder` / `0.11.5`, 220980 bytes, SHA-256 `a70fd5c1625303a9c8c0184e201b773ebd2080e79c7a21f237b06fe10e42057c`; runtime reports record per-install and final rehash matches. Reported source `4eda3157c67562f0d897078514548850bf16e923` is supported separately by the earlier clean merged-source packaging record below; the runtime operator did not independently repeat those source/provenance checks. No v0.11.4-candidate PASS is transferred.

### Receipt, account and instance binding

Reviewed `<shared-staging-dir>/mittr-v0.11.5-runtime-return-20261205T102052Z/RETURN-TO-MAIN.md`, all six sanitized reports and every entry in `SHA256SUMS.json`: **7/7 matched**. The six reports are `runtime-summary.md`, `manifest.json`, `antigravity-attempt-01.md`, `stable-attempt-01.md`, `insiders-attempt-01.md`, `insiders-attempt-02.md`. Checksums establish export integrity, not independent tester provenance. The later `CONTINUE-IN-PRAWEE.md` is not covered; the manifest was not changed. The receipt records owner-approved export of those reports only, scoped credential-pattern screening and six source/destination comparisons. Earlier no-export statements and `manifest.json`'s export field describe pre-export checkpoints, superseded by that receipt. No raw logs, screenshots, profiles, credentials, packages or workspace files were imported into this checkout.

Reconciliation process: `<reviewer-account>`, HOME `<reviewer-home>`; existing two-file edits preserved on `release/v0.11.5`. Runtime reports identify process/console `<test-account>`, HOME `<test-account-home>`, account-local CuaDriver 0.71.1 with structured AX observations, not screenshots/full traces. Dedicated per-editor roots under `<test-account-home>/MittrAcceptance-v0.11.5-20261205T090235Z/{antigravity,stable,insiders}/{user-data,extensions,workspace}` were initially empty and process argv verified. No profile import/sync was reported. Older recent/trusted entries nevertheless surfaced with unestablished provenance: **complete hidden-state isolation is not proved**. Owner handled trust/onboarding, security confirmations and credentials/MFA privately. Other-account GUI/profiles/sockets were not used. A prior targeted repository edit from `<test-account>` failed for lack of write access; no successful repository edit or permission escalation was reported.

### Per-editor functional evidence

All builds below are macOS arm64; results apply only to these actual builds and this exact VSIX. Each passing attempt records normal GUI VSIX installation without force/engine bypass, installed identity/version and byte matches for `dist/extension.js`, `dist/webview/index.js`, `dist/webview/index.css` against the staged ZIP. Each showed actual **Mittr Code: Chat**, not built-in host chat; normal initial Login returned to the initiating instance, signed-in presence, eight visible catalog labels and a complete no-tools answer `4`. Selected label `OpenAI: GPT-6 Astra` is not independent provider-identity proof. Actual callback authority/path in every run was `techflowasia.mittr-coder/auth/callback`; no callback codes/queries were collected or replayed.

| Editor / API / build | Attempt / initiating PID-window | Actual callback scheme / UTC start → signed in | Model response complete by UTC |
|---|---|---|---|
| Antigravity IDE 2.9.0 / 1.107.0 / `021820754b38bd33967f549fa46e3962c493e320` | 01 / `42573/4644` | `antigravity-ide` / `09:48:51.634Z` → `09:49:58.011Z` | `09:50:58Z`, AX `s0000002f` |
| Stable 1.149.0 / 1.149.0 / `fd90a6deb021003d28f232fd2199a70348aa3d28` | 01 / `52357/5244` | `vscode` / `10:02:58.153Z` → `10:03:39.593Z` | `10:04:36Z`, AX `s00000050` |
| Insiders 1.150.0-insider / 1.150.0-insider / `0c612946931942497360d5b93f469aad99dcc113` | 02 / `56700/5313` | `vscode-insiders` / `10:12:40.295Z` → `10:13:21.732Z` | `10:14:00Z`, AX `s00000068` |

Each editor separately proposed ONLY its absent workspace `acceptance.txt`, exact UTF-8 `MITTR_V0115_<EDITOR>_20261205T090235Z` plus **one newline**. Reports record absence/not-symlink both before proposal and while waiting at the actual approval gate, followed by owner-operated one-time Approve (not agent clicks or blanket consent), then independent regular non-symlink disk bytes/hash and UI result. Final prose alone is not the evidence. Times below are UTC on 2026-12-05; filenames remain in disposable test workspaces, not this repository.

| Marker editor / bytes | Waiting gate / last absent check | Independent effect check / UI | Exact file SHA-256 |
|---|---|---|---|
| `ANTIGRAVITY` / 41 | AX `s00000035` / `09:51:47.661631Z` | `09:52:47.637570Z` / `s00000036` | `2ec841de0b53b4479d9fce90caf2f4ac5ee6d7a279858df1a34cddaf837fcbdb` |
| `STABLE` / 36 | AX `s00000053` / `10:04:57.605693Z` | `10:05:39.303516Z` / `s00000054` | `f00c4e7eb795611d8bc15f3c20cbc1383783a3bb1b30b08eddcbf1ee7752e6f7` |
| `INSIDERS` / 38 | AX `s0000006b` / `10:14:19.794285Z` | `10:14:59.127771Z` / `s0000006c` | `1d1f0849f86a3300ea4a2c6d4c63e209e85c9467042ff02f334dbfc04e8da3b5` |

### Preserved attempts, diagnostics and limits

Antigravity attempt 01 retains its initial BLOCKED header and owner-wait checkpoints; its later completion/diagnostics section and final summary supersede that status, not erase it. Its first prose-only proposal was not counted as a tool gate. Insiders attempt 01 remains **BLOCKED, wrong instance**: launch returned existing PID `43179` without dedicated-root argv; no acceptance install/sign-in/model/file actions occurred there. After the owner safely closed that current-account instance, attempt 02 established the verified dedicated instance and passed. No other-account process was operated. Historical owner-wait and preflight NOT RUN states below remain true for their checkpoints, not current unresolved functional blockers.

Scoped Mittr Output, extension-host and renderer warning/error intervals were inspected by the runtime operator after each effect. **No Mittr host-API error observed in the inspected Antigravity interval**; no required-path failure, secret exposure or approval bypass observed in inspected scope. Retained Antigravity diagnostics include API-proposal warnings, vscode.git missing-title errors, duplicate Google panel, missing renderer contributions, Jetski ListCommands not implemented and onboarding renderer/MessagePort closure with host exit 0/replacement. Stable/Insiders retain missing API-proposal, CloudSandbox/Git delegate, MCP-listing `policy-context-unavailable` and DEP0169 warnings/errors. These are not globally classified harmless or fully root-caused; see the per-attempt reports for timing and scope.

Independent effective backend exact-policy/allowlist confirmation, complete message/console security audit, hidden-state isolation, provider identity, formal Insiders replacement-target disposition and supplementary audits remain accepted **unverified limitations**, not functional completion gates. Functional PASS is not comprehensive security/Antigravity certification. CLI smoke was **NOT RUN in this runtime round** because no CLI tarball was staged in that handoff; preserve the separate earlier repository Node 24 smoke below. Node 22/other platforms are not inferred PASS. No new packaging/artifacts, remote CI or registry-install evidence is supplied by this return. Local functional PASS does not authorize commit/push, PR changes, merge, tag/release, upload or backend/registry changes; publication remains separately gated and unauthorized.

Documentation-only reconciliation checks (2026-12-05): `git diff --check` passed; `node --test scripts/distribution.test.cjs` passed **6/6**; `openspec validate --strict --all` passed **30/30**. Read-only integrity/reference assertions reverified all **7/7** exported checksums, shared staged VSIX size/hash, three manifest/report/build/effect bindings and exact marker hashes, **14** local Markdown file/anchor references, and only the two authorized documents changed with task checkboxes untouched. Complete resulting diff reviewed, preserving pre-existing edits. Build, full workspace suites, packaging and CLI smoke were not rerun. Release-PR validation against a new committed head is not supplied: this is an uncommitted local documentation continuation, not a new PR submission or GitHub check. No new remote review/CI/rules inspection was performed.

## Final merged-source packaging — 2026-12-05T08:08:11Z

**Historical packaging-time status:** pending-runtime/NOT RUN wording in this section and the preflight below is superseded only by the exact-VSIX runtime result above. Packaging and CLI evidence remains separate earlier evidence, not newly executed or independently certified by the runtime return.

### Functional acceptance execution preflight — 2026-12-05

Subsequent setup investigation found the installed executable at `/Applications/CuaDriver.app/Contents/MacOS/cua-driver`; the earlier common-path search was incomplete, not proof that software was absent. Its status reports no running main-account daemon and a stale main-account socket; no socket was removed or service started in the wrong account. Existing `<test-account>` directory record is test-account UID / Home `<test-account-home>`; active console remains reviewer UID. Prepared `<shared-staging-dir>/mittr-v0.11.5-4eda315-acceptance/` with the unchanged VSIX (source and copied SHA-256 both verified), manifest, plan and `START-IN-MITTRTEST.md`. No credentials/profile data were staged. The owner must log into the test desktop privately and start/resume an agent there before account-local daemon/GUI setup and tests can proceed. All three editor checks remain NOT RUN; this setup is not functional acceptance.

The owner authorized starting Antigravity/Stable/Insiders functional acceptance. Rehash of the staged VSIX still matches `a70fd5c1625303a9c8c0184e201b773ebd2080e79c7a21f237b06fe10e42057c`. Execution preflight, not an editor test, found the current agent and console are `<reviewer-account>` reviewer UID, not the isolated `<test-account>` account test-account UID. `launchctl print gui/<test-uid>` returned Operation not permitted; no test-account desktop access is established. `cua-driver status` returned command not found; checks of common local binary locations and the current account's `.local` tree found no executable. No driver was installed, permission changed, cross-account socket opened or alternative GUI controller substituted.

**Antigravity / Stable / Insiders: BLOCKED before execution (all required functional checks NOT RUN on this VSIX).** Blocker owner: project owner/test operator, to provide an isolated account-local desktop with working CuaDriver and an agent running in that account. This does not indicate a VSIX failure and does not reopen the earlier 0.11.4-candidate task results. Do not test in the normal main-account profiles as a substitute. After the authorized test context is available, rehash the staged artifact and verify actual editor/profile/instance identity before installation and private owner sign-in. No editor install, sign-in, model request or approval-gated action occurred in this preflight.

PR #131 is MERGED into `develop` at `4eda3157c67562f0d897078514548850bf16e923`, by `prawee` at 2026-12-05T07:58:30Z. Submitted reviews/checks were absent in the inspected GitHub record; branch-protection/rules inspection returned plan-related 403, so required-rule compliance is not asserted. Merge is not remote CI PASS or publication permission.

After `git fetch origin`, `git merge-base --is-ancestor 4eda3157c67562f0d897078514548850bf16e923 origin/develop` exited 0. Packaging used a separate detached checkout of that exact commit, with empty `git status --porcelain` before and after packaging. The main release checkout was not used as artifact source and was not switched or reset.

Local checkout: `/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/mittr-v0.11.5-4eda315`.
Staging outside source: `/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/v0.11.5-final-4eda315-artifacts/`, including `artifact-manifest.json`. Preserve these files for acceptance; do not rebuild/replace them in place. Environment: macOS 27.2.1 arm64, Node v24.21.0, pnpm 12.21.0.

```text
Phase: FINAL MERGED SOURCE — EDITOR FUNCTIONAL ACCEPTANCE NOT RUN
Source: 4eda3157c67562f0d897078514548850bf16e923
VSIX: mittr-coder-0.11.5.vsix
Identity: techflowasia.mittr-coder / 0.11.5 / engines.vscode ^1.107.0
Bytes: 220980
SHA-256 / artifact ID: a70fd5c1625303a9c8c0184e201b773ebd2080e79c7a21f237b06fe10e42057c
CLI: mittr-0.11.5.tgz / version 0.11.5
Bytes: 248457
SHA-256 / artifact ID: edcb1e4925ea3a0bf1b2c95289e7b7567a44378f02a77a492e118e91713ecc88
```

Fresh merged-source commands all exited 0: frozen install, compile, full `pnpm test`, check-types, lint, strict OpenSpec (30/30), CLI package and `vsce package --no-dependencies`. Tests: distribution 6, protocol 137, core 520, webview 318, host 831, server 51, extension 67, CLI **204** passing; host 21 and CLI 3 pending. This run's CLI count differs from the historical 205; do not carry the old count forward or infer identical test discovery. Lint reports **3 warnings**: the two historical curly warnings plus `packages/cli/src/bin.ts:4` unused eslint-disable. No tests or lint rules were changed to obtain a pass. Automated editor diagnostics are not an authenticated acceptance result.

Archive inspection confirmed VSIX identity/version/engine/MIT metadata, VSIX-manifest version, runtime/webview/license/icon presence and no node_modules/.env paths. CLI pack validation/inspection confirmed version and no runtime dependencies/install scripts, retaining `private: true` / `UNLICENSED`. These are scoped content checks, not exhaustive secret scans. Source-to-stage SHA-256 comparisons passed for both files. CLI smoke ran on the **staged tarball** with Node 24 and all checks passed; Node 22/other platforms remain NOT RUN. Local build/test logs are outside source under the common temporary parent as `v0.11.5-merged-{compile,tests,types,lint}.log`; no private logs were committed.

The VSIX hash differs from the preliminary pre-merge package as expected after packaged README/changelog edits; only the new hash identifies this candidate. The CLI hash happens to match the preliminary tarball, but its merged-source packaging provenance and smoke result are recorded independently. A matching hash/version is not a new editor test. Antigravity/Stable/Insiders functional acceptance on this VSIX is **NOT RUN**; follow `v0.11.5-functional-acceptance-plan.md` and bind each run to this full source/hash before any claim of PASS. Historical 0.11.4 task completions do not certify it. No tag, GitHub Release, registry upload, production mutation or authenticated model/tool action was performed.

## Historical local checks and preliminary packages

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

**Latest v0.11.5 status:** exact-VSIX local functional acceptance is now PASS on the three recorded builds; see [runtime reconciliation](#latest-exact-vsix-runtime-reconciliation--2026-12-05t101539z). Pending-runtime statements below describe earlier checkpoints. Historical 0.11.4 task checkboxes are unchanged. Independent policy/security limitations, remote CI/review and required-rule uncertainty, Node 22/other-platform CLI coverage, registry verification and separate publication authority remain unresolved or unperformed as recorded; this continuation changes none of those gates.

**Reconciliation outcome — 2026-12-05:** tasks 5.6/5.7 are now checked as functional PASS for the earlier candidate only, after [mapping the saved report to each required check](acceptance-summary.md#completed-functional-reconciliation--2026-12-05). Earlier unchecked/BLOCKED and awaiting-reconciliation text below is historical. This does not supply missing policy/security evidence or certify the 0.11.5 packages; their exact-artifact functional acceptance remains pending. Publication is still unauthorized.

**Superseding owner revision — 2026-12-05:** [functional acceptance](publish-extension-open-vsx.md#current-owner-decision--functional-acceptance-2026-12-05) now governs 5.6/5.7. Independent policy/security mapping, formal Insiders target disposition and supplementary audits are accepted unverified limitations rather than functional blockers. Task checkboxes await evidence reconciliation; the BLOCKED/preparation-only wording below is historical. Required functional paths, explicit approval and verified effects remain mandatory; failures/exposure/bypass are not waived. These v0.11.5 packages still lack their own exact-artifact acceptance. Local review, merge authorization and publication gates remain unchanged.

Tasks **5.6/5.7 remain unchecked/BLOCKED**. Backend effective allowlist confirmation, required security evidence reconciliation, Insiders replacement-build/error disposition and approval-evidence audit are not supplied by this build. Earlier candidate sign-in/model/tool successes apply only to that candidate, not automatically to these 0.11.5 files. No full Antigravity or comprehensive security certification is claimed.

The owner waiver defers waiting for evidence during preparation only. Exact-artifact acceptance remains required; these preliminary packages have not received authenticated Antigravity/Stable/Insiders acceptance. After an explicitly authorized merge, package/check both assets again from a clean checkout of the actual merge commit, inspect contents and record new provenance/hashes. Do not reuse these pre-merge hashes as final asset evidence.

Remote CI/review must be assessed separately and unavailable/disabled CI must not be called passing. This work does not authorize merge, annotated tag creation/push, GitHub Release, registry uploads, account/namespace mutation or production configuration changes. Existing v0.11.4 assets remain untouched.
