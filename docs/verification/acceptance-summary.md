# Open VSX acceptance summary

## Current reviewed status — 2026-12-05

### Completed functional reconciliation — 2026-12-05

**5.6 PASS; 5.7 Stable PASS; 5.7 fresh-origin Insiders PASS; combined 5.7 PASS under the revised functional criteria.** Tasks 5.6/5.7 are now checked for the previously tested candidate only: source `a8c64e7c3c08a2634cc98cfff6e3853d04f808fa`, `techflowasia.mittr-coder` / embedded 0.11.4, SHA-256 `3fbf4b0d2b66d35fee94aaf22699a8ef41b60398ed6eb5a26e3047c6e49cac78`. This is not the published same-version artifact or v0.11.5. Platform: macOS 27.2.1 arm64. No runtime action was repeated.

Re-read the owner-approved Shared return package `mittr-acceptance-a8c64e7-return-20261205T025724Z`: `acceptance-summary.md` (installation/identity, Antigravity initial flow, Stable approval sequence and fresh Insiders follow-up) and `insiders-fresh-results.json` (actual build/window, explicit approval, exact disk match, activation and callback diagnostics). The original report's BLOCKED labels correctly describe its earlier criteria and are not rewritten.

- **5.6 Antigravity:** IDE 2.9.0 / API 1.107.0 / `021820754b38bd33967f549fa46e3962c493e320`, PID 77621/window 2682. Normal initial flow `02:25:59.062Z` → signed in `02:26:49.276Z`, same initiating window, signed-in state, nine-entry catalog and complete model response `4`. Meets all revised 5.6 functional checks.
- **5.7 Stable:** 1.149.0 / `fd90a6deb021003d28f232fd2199a70348aa3d28`, fresh account-local profile, normal candidate installation, activation `02:14:11.053Z`, PID 80383/window 2747. Normal callback `02:15:23.409Z` → `02:18:37.482Z`, actual Mittr chat/catalog/response `4`; exact one-time owner approval before Approve and independently verified `MITTR_ACCEPTANCE_STABLE_20261205\n` effect. Meets revised Stable checks.
- **5.7 Insiders:** 1.150.0-insider / `0c612946931942497360d5b93f469aad99dcc113`, fresh-origin isolated profile reopened after build transition, PID 4392/window 3177. Normal non-forced candidate installation in the fresh root is recorded before transition; activation on the actual successful build at `02:46:51.637Z`, callback `02:47:15.484Z` → `02:48:25.277Z`, actual Mittr catalog/response `4`. Saved proposal/file absence, explicit one-time approval before Approve and independently verified `MITTR_ACCEPTANCE_INSIDERS_FRESH_20261205\n` effect support action success, checkpoint `02:50:47.126421Z`. Supplementary post-transition byte re-audit is an accepted limitation, not evidence newly obtained. Meets revised Insiders checks without using the original non-fresh profile as isolation proof.

The failed/wrong-instance callback at `02:40:47.706Z` remains a failed/incomplete earlier attempt, not a passing flow. Unknown-cause process stop/build transition, contradictory final approval prose and host DEP0169/MCP diagnostics are retained. Reported approval chronology and disk evidence, not final prose alone, support approval. No observed secret exposure or approval bypass is established by the reviewed evidence; uninspected surfaces are not certified safe. Independent production-policy, expanded security inspection, formal target disposition and supplementary audit gaps remain accepted unverified limitations under the owner revision.

**Release status:** v0.11.5 exact-artifact acceptance remains pending; tasks 7.1–7.11 and review/merge gates are unchanged. Functional candidate PASS does not authorize publication. The criteria-revision/pending-reconciliation wording and prior BLOCKED sections below are historical checkpoints superseded by this reconciliation, not current unresolved task status.

### Current criteria revision — functional acceptance (2026-12-05)

The owner subsequently directed that 5.6/5.7 use demonstrated working behavior rather than the independent policy/expanded inspection gates. 5.6 requires normal initial Antigravity sign-in/exchange in the initiating editor, signed-in state and catalog/model operation. 5.7 requires separate isolated Stable/Insiders installation, activation/chat, scheme-specific sign-in/exchange, catalog/model and an explicitly approved harmless action with verified disk effect. Actual artifact/build/run identity remains required. Observed functional failure, secret exposure or approval bypass is not accepted.

Independent production-policy confirmation, additional automated-boundary/message-console coverage, formal replacement-build disposition and supplementary byte-binding/error/approval-evidence audits are now **accepted unverified limitations, not functional BLOCKED gates**. The dated BLOCKED findings and preparation-only waiver below describe the former criteria and are retained as history; they do not impose those superseded gates. The checkboxes remain unchecked pending explicit evidence reconciliation under the revised criteria, not a new test failure. This edit does not automatically certify the prior candidate or v0.11.5 and does not authorize publication. See the [current owner decision](publish-extension-open-vsx.md#current-owner-decision--functional-acceptance-2026-12-05).

### Owner waiver — 2026-12-05

Historical preparation-only decision; superseded for 5.6/5.7 criteria by the current revision above. Retained under its original heading for stable links.

After receiving the BE-01–03 / TEST-01–08 evidence-request lists, the user identified themselves as project owner and explicitly directed skipping those two follow-up tracks to check readiness for build/release. The owner then requested a written waiver and release-risk documentation, explicitly without starting publication. This records the owner's instruction in this conversation, not a backend-verifier response, tester approval or independently signed attestation.

**Scope:** defer waiting for the requested external evidence while preparing/assessing build and release. **Acceptance status:** 5.6/5.7 remain unchecked/BLOCKED, not waived-to-PASS; existing functional PASS findings remain scoped to the recorded candidate/builds. Missing configuration/security/build/error/approval evidence is still unverified, not deemed safe or complete. Insiders replacement-build acceptance is not inferred from this general deferral.

Risks and exact boundaries are in the [durable waiver](publish-extension-open-vsx.md#owner-waiver-for-acceptance-evidence-follow-up-2026-12-05) and [release procedure](../releasing.md#recorded-owner-exception--acceptance-evidence-follow-up-2026-12-05). This decision does not authorize version selection/bump, commit/push/PR, tag/release, Marketplace/Open VSX publication, production mutation or skipping exact-release-artifact checks. Before a public operation, remaining evidence and risk must be explicitly reviewed and the selected version/channel separately authorized. Later evidence may resolve individual gaps; retain this historical decision and never rewrite it as a passing test.

**Subsequent preparation authorization — 2026-12-05:** the owner later selected v0.11.5 and explicitly authorized commit/push of the waiver, version bump, release-branch preparation, local checks/packages and a release PR. [Draft PR #131](https://github.com/techflowasia/mittr-coder/pull/131) records that preparation. This supersedes only the earlier recommendation-only/no-preparation authorization status above; it does not change the historical waiver, 5.6/5.7 BLOCKED status, Insiders target disposition or publication restrictions. See [release preparation evidence and local-verification review procedure](release-v0.11.5.md). Merge/publication still require separate authorization.

### Backend follow-up — 2026-12-05T05:16:45Z

Main-account authenticated GitHub read of all PR #130 issue comments found only the requesting account's comments, with no independent backend-owner confirmation in that channel. This does not exclude responses elsewhere. Posted and read back a [new follow-up to @techflowasia/devops](https://github.com/techflowasia/mittr-coder/pull/130#issuecomment-7432505464), asking the team to identify/forward to the responsible backend owner. Posting/read-back confirms delivery to the PR thread only, not owner receipt, acknowledgement or verification. The follow-up links committed evidence at `046b416` and supplies the three successful functional sign-in timestamps without callback queries or credentials.

Effective production configuration status remains **NOT DIRECTLY VERIFIED / BLOCKED** for each exact URI:

- `antigravity-ide://techflowasia.mittr-coder/auth/callback`: unknown pending owner confirmation.
- `vscode://techflowasia.mittr-coder/auth/callback`: unknown pending owner confirmation.
- `vscode-insiders://techflowasia.mittr-coder/auth/callback`: unknown pending owner confirmation.

Requested response: per-URI allowlisted/not allowlisted/unknown; exact-entry versus other match policy; UTC verification time; verifier role/team; sanitized effective deployment/configuration reference and active instance/revision coverage; method/limitations; and `Changes performed: none`. Current-state confirmation must not be represented as historical confirmation without evidence. No full environment variable, environment file, tokens, authorization codes, query-bearing callbacks, cookies or credentials should be posted. Missing entries require separate change authorization; this request is read-only, with no restart/deploy/configuration mutation.

5.6 and 5.7 remain unchecked/BLOCKED; functional callback PASS and 5.5 scoped PASS are unchanged. Insiders build disposition and scoped inspection limitations remain separate gates. No runtime checks were repeated. No automatic watcher or scheduled follow-up is running; this entry records the completed contact attempt, not a promised future response. The owner subsequently authorized committing and pushing this documentation-only follow-up; that permission does not authorize build, release or publication.

This section supersedes the **historical 2026-12-04 snapshot below**, without deleting its observations or failed collection attempts. The coordinating agent reviewed an actual sanitized return package; it did not execute a new GUI/runtime test. Review ran as main-account user `prawee.won`, UID 501, HOME `/Users/prawee.won`. All 17 evidence files matched `SHA256SUMS.json` and were readable in `/Users/Shared/mittr-acceptance-a8c64e7-return-20261205T025724Z/`. The manifest excludes the later continuation prompt. Checksums establish package integrity, not independent cryptographic provenance of the test claims.

The account-local report records macOS 27.2.1 arm64, verified agent/console `mittrtest` (UID 502), account-local CuaDriver observation, and no normal-account profile/credential import. This resolves the historical evidence-return/control blocker for the reported runs; this coordinating session has not gained cross-account GUI control. Source provenance remains the original clean-packaging record, not a rebuild by the test agent.

### 5.5 / Antigravity runtime — PASS, scoped

Reviewed against task 5.5: pinned IDE 2.9.0 / API 1.107.0 / `021820754b38bd33967f549fa46e3962c493e320`; fresh account-local default profile absent before launch; normal installation without force; actual Mittr chat in PID 77621/window 2682; complete model response `4`; exact one-time owner-approved workspace action; independent disk-effect comparison; scoped extension-host/Output inspection. Task 5.5 is now checked. This does not certify initial sign-in configuration, registry installation or another artifact.

The unchanged candidate is `techflowasia.mittr-coder` / `0.11.4`, source `a8c64e7c3c08a2634cc98cfff6e3853d04f808fa`, SHA-256 `3fbf4b0d2b66d35fee94aaf22699a8ef41b60398ed6eb5a26e3047c6e49cac78`. In each original editor installation, eight of nine packaged files were byte-identical; `package.json` retained all original fields and differed only by editor-added metadata. Antigravity disk content matched `MITTR_ACCEPTANCE_ANTIGRAVITY_20261205` plus newline (SHA-256 `9bc15abfc9815779a2ad935996665947e737502f1e9d0013af928de924ca88b2`). The test-agent report records file absence, waiting proposal and owner approval before Approve; the final AX excerpt alone cannot establish approval ordering.

Antigravity activation: `02:12:34.956Z`; scoped checkpoint: `02:29:27Z`. A pre-activation `IdeMigration` canceled-notification error at `02:12:30.832Z` and installer analytics warning remain recorded. No Mittr host-API errors were observed in the named extension-host/Output interval; this is not a claim that every host surface is error-free. Final assistant prose says “Awaiting your approval” despite tool Done; the reported approval sequence and exact disk effect, not that prose, support the action result. A stale accessibility waiting indicator is also retained as a limitation.

Sources in the return package: `acceptance-summary.md`, `artifact-build-effect.json`, `antigravity-ui-sanitized.txt`, `antigravity-catalog.txt`, `scoped-log-observations-final.json`. UI evidence is timestamped AX text, not screenshots or a full execution trace.

### 5.6 / Antigravity initial sign-in — BLOCKED; functional callback PASS

Normal initial flow started `02:25:59.062Z`; Mittr Output records signed in on prod at `02:26:49.276Z` for `antigravity-ide://techflowasia.mittr-coder/auth/callback`. The initiating window subsequently showed signed-in presence, nine catalog entries and authenticated model/tool operation. Owner handled credentials/MFA privately. This supports successful functional exchange, not merely an external-app dialog.

Missing: independent dated confirmation of the **effective deployed production allowlist**, with sanitized configuration/deployment reference. Successful callbacks do not prove exact entries rather than wildcard/other policy. No configuration inspection or mutation was performed. Keep 5.6 unchecked; scoped secret-inspection limits below also remain explicit.

### 5.7 / Stable — BLOCKED; functional regression PASS

Actual 1.149.0 / `fd90a6deb021003d28f232fd2199a70348aa3d28`; fresh account-local default profile; PID 80383/window 2747. Normal `vscode://techflowasia.mittr-coder/auth/callback` flow started `02:15:23.409Z`, signed in `02:18:37.482Z`. Actual Mittr UI, nine-entry catalog, complete response `4`, separately approved workspace-only action and exact disk effect succeeded. Marker `MITTR_ACCEPTANCE_STABLE_20261205` plus newline has SHA-256 `eaf75133231796ef6300c41e367501b2dd941da726cf66f460cd9c439623e6a4`. Named extension-host/Output surfaces had zero error lines through `02:29:27Z`; installer DEP0169 warning remains historical. Evidence: `stable-ui-sanitized.txt`, `stable-catalog.txt` and the shared artifact/log records. Independent exact deployed allowlist confirmation remains missing; do not repeat the successful functional run to address that access blocker.

### 5.7 / Insiders — BLOCKED; fresh-origin functional regression PASS

Preserve three different builds: handoff `aaed1d59c26b612ed7495a34b0e154da910b0bcc`; original test and fresh preflight `06da2aa90a61e6ecc0dcdefb5d17d56093c2b2e2`; latest successful fresh-origin run `0c612946931942497360d5b93f469aad99dcc113`, all 1.150.0-insider. Actual-build verification does not imply owner acceptance of the changed target.

Original PID 80568/window 2757 signed in at `02:21:05.064Z`, with independent catalog/model/action success. Its profile already existed and freshness remains unproven. Original action marker `MITTR_ACCEPTANCE_INSIDERS_20261205` plus newline matched SHA-256 `d5aad4443710548ba1f35e7620d611a27dd902accaa2db1162c0637ad7cd9af7`.

The subsequently authorized fresh root was absent before creation; no profile import/sync was performed. Nine packaged-file comparisons passed before the build transition. The first fresh flow **did not exchange in its initiating instance**: original-instance Output recorded callback ignored at `02:40:47.706Z` because no sign-in was started there. Later starts did not establish success in that attempt. CuaDriver and both editor processes stopped before an authorized close was delivered; installed build changed by `02:46:38Z`. Cause is not established; no agent-requested update or crash diagnosis is inferred.

The same fresh-origin profile reopened on `0c612946931942497360d5b93f469aad99dcc113`, PID 4392/window 3177. A new normal `vscode-insiders://techflowasia.mittr-coder/auth/callback` flow started `02:47:15.484Z` and signed in `02:48:25.277Z`. Signed-in state, nine-entry catalog, response `4`, waiting proposal/file absence and separately owner-approved creation of `acceptance.txt` with `MITTR_ACCEPTANCE_INSIDERS_FRESH_20261205` plus newline were reported and supported by saved AX/disk checks. Latest checkpoint `02:50:47.126421Z`. This resolves fresh-origin provenance for this run only, not retrospectively for the original profile. Contradictory post-action approval prose remains preserved; do not replay the action.

Evidence: `insiders-evidence-review.md`, `insiders-ui-sanitized.txt`, `insiders-catalog.txt`, `insiders-fresh-preflight.json`, `insiders-fresh-progress.json`, `insiders-fresh-results.json`, `insiders-fresh-proposal.txt`, `insiders-fresh-ui.txt`, `insiders-fresh-catalog.txt`. Fresh extension-host/Output reported zero error lines; main/renderer/agenthost surfaces retained DEP0169 and MCP policy-context-unavailable errors. No policy bypass or globally error-free claim. Outstanding: independent effective allowlist confirmation, owner disposition of build differences, and the stated inspection limitations. Combined task 5.7 remains unchecked.

### Inspection limits, delivery and next evidence

Named original extension-host/Output log runs (`20261205T090934`, `20261205T091317`, `20261205T091325`) were inspected through `02:29:27Z`; fresh Insiders runs (`20261205T093813`, `20261205T094648`) through its latest checkpoint. Reported bearer/JWT/callback-query/token-assignment pattern counts were zero in those named logs and saved sanitized Mittr AX excerpts. This does **not** establish absence from hidden state: no complete Developer Tools console, hidden DOM/storage, network payload or full browser-console inspection was performed. A normal host callback confirmation displayed authorization query data; it was excluded from exported evidence. No SecretStorage, Keychain, cookies or profile databases were read/exported. Security acceptance remains scoped, not an exhaustive audit.

Owner-approved sanitized Shared export was received and read back by the main-account reviewer. Statements in the source reports that files remain Home-only/no export occurred are historical pre-export statements, superseded by `RETURN-TO-MAIN.md` and this receipt. No private Home/socket permission broadening or runtime retry occurred in this review. Historical missing screenshots below remain missing; new evidence is text-only, not reconstructed images.

Backend owner still needs to provide UTC, effective prod configuration/deployment reference and per-URI status for all three exact callbacks. Existing requests: [first request](https://github.com/techflowasia/mittr-coder/pull/130#issuecomment-7398025803), [follow-up](https://github.com/techflowasia/mittr-coder/pull/130#issuecomment-7414153715). The test account's GitHub query was unauthenticated (exit 4); this review does not claim a newer backend response check. No configuration change is authorized. Owner build disposition is a separate Insiders gate.

Whole-task BLOCKED does not erase observed failed/incomplete subchecks or functional PASS results. Combined acceptance and publication readiness remain incomplete. No commit, push, PR, archive, publication, rebuild, version bump, tag/release, registry operation or backend mutation is authorized by this update. Windows acceptance is not substituted for these macOS results. Task 6.1 is outside this evidence reconciliation and remains unchanged.

## Historical snapshot — 2026-12-04 (superseded where noted above)

Report date: 2026-12-04. Sanitized summary of existing observations, not a new GUI test run or a report retrieved from the separate test-account agent. Source: [detailed verification record](publish-extension-open-vsx.md) and user-reported setup results in this session.

## Artifact and scope

- Candidate: `techflowasia.mittr-coder`, embedded version `0.11.4` (not the published artifact with that version).
- Source commit: `a8c64e7c3c08a2634cc98cfff6e3853d04f808fa`.
- VSIX SHA-256: `3fbf4b0d2b66d35fee94aaf22699a8ef41b60398ed6eb5a26e3047c6e49cac78`; staged bytes rehashed successfully after merge.
- Platform: macOS arm64. PR #130 merged; merge does not establish acceptance.
- Task status remains BLOCKED until every required check has matching evidence. Historical partial observations below are not acceptance PASS labels. BLOCKED does not establish a product failure; no confirmed product defect is classified as FAIL in this report.

## Task 5.5 — Antigravity IDE: BLOCKED

Target: IDE 2.9.0 / VS Code API 1.107.0 / build `021820754b38bd33967f549fa46e3962c493e320`.

Evidence:
- Historical partial observation: recorded non-forced candidate installation and installed runtime/webview byte comparisons.
- Historical original-account runtime observation: actual Mittr Code chat rendered and a model-backed message returned `2 + 2 = 4`. Supporting capture: `antigravity-response.png`, referenced in the detailed record.
- These observations do not establish complete isolated-profile acceptance: the later authenticated instance used the normal Antigravity profile.

Blockers: agent access to the isolated test desktop remains unverified; no completed approval-gated harmless tool action or complete scoped host-error inspection in that isolated instance. Required isolated runtime acceptance must still be completed.

## Task 5.6 — Antigravity initial sign-in: BLOCKED

Evidence:
- Historical limited observation: sanitized diagnostics recorded the actual `antigravity-ide://techflowasia.mittr-coder/auth/callback` redirect and a successful sign-in report. Signed-in account and Provider/Model controls were visible in the original-account instance.
- Independent deployed allowlist confirmation was requested from DevOps in [PR #130](https://github.com/techflowasia/mittr-coder/pull/130#issuecomment-7398025803). The request itself is not confirmation. Issue comments were rechecked through GitHub on 2026-12-04; no backend response was present in the returned comments. This does not exclude a response through another channel.

Blockers: complete test-account/isolated initial browser round trip and initiating-window code exchange, independently confirmed exact allowlist, complete account/catalog inspection and scoped runtime evidence that tokens are absent from webviews/logs. Automated SecretStorage tests cannot substitute for these runtime checks.

## Task 5.7 — VS Code stable: BLOCKED

Target: 1.149.0 / build `fd90a6deb021003d28f232fd2199a70348aa3d28`.

Evidence:
- Historical partial observations: candidate installation/byte comparison, trusted disposable workspace and actual `Mittr Code: Chat` webview with Login. Supporting capture: `stable-mittr-view.png`.
- Historical redirect construction observation only: sanitized diagnostics recorded `vscode://techflowasia.mittr-coder/auth/callback`.
- Earlier browser authentication reached external-app confirmation, but an earlier callback opened a non-test editor process; successful exchange in the initiating candidate window was not established. Latest recorded candidate view still showed Login.
- Copilot UI and synthetic dummy callback probes are excluded from Mittr authenticated acceptance.

Blockers: isolated account-local callback routing/agent access, successful initiating-window authentication, model-backed message, approval/tool regression and scoped secret/error checks. Independent allowlist confirmation also remains unverified in this report.

## Task 5.7 — VS Code Insiders: BLOCKED

Target: 1.150.0-insider / build `aaed1d59c26b612ed7495a34b0e154da910b0bcc`.

Evidence:
- Historical partial observations: recorded candidate installation/byte comparison, trusted disposable workspace, activation and actual Mittr chat rendering with Login.
- Historical redirect construction observation only: sanitized diagnostics recorded `vscode-insiders://techflowasia.mittr-coder/auth/callback`.
- Browser reached external-app confirmation; successful code exchange was not established. The initiating window disappeared during an earlier attempt; the reopened disposable workspace showed Login. No crash cause is inferred.

Blockers: complete isolated authenticated callback/chat, approval/tool and scoped secret/error regressions, account-local agent access and independent callback allowlist confirmation.

## Shared environment and automated evidence

- User-reported setup, not independently observed by this agent: user reported the preflight PASS in `mittrtest` and a running CuaDriver daemon with an account-local socket. One transcribed username omitted a character; no raw report was received. Do not equate this with test completion.
- BLOCKED (agent connection): this session's observed process remained in the original account. Access to the test-account socket was denied; permissions were not broadened. No report from the separate test-account agent has been received here.
- Previous automated results, not rerun for this summary: compile, workspace type checks, strict OpenSpec 30/30 and lint exit 0 with three existing warnings. Distribution 6, protocol 137, core 520, host 831, UI 318, extension 67, server 51 and CLI 205 passed. Host 21 and CLI 3 opt-in tests remained pending. Extension output included unsigned-in diagnostics, picker timeout and a Node deprecation warning; this is not an error-free authenticated GUI result.
- No original-account authenticated profiles, credentials or MCP configuration were copied to the test account. No authentication bypass, real callback-code replay or backend configuration change was performed for this preparation.

## Missing-evidence register (rechecked 2026-12-04)

Collection performed in this update: GitHub issue comments for PR #130, shared staging file inventory, and local process identity. The shared staging directory contained only the candidate, README and preflight script, not a test report. Local identity still returned the original username, original HOME and original console owner. No new GUI/model/tool tests were executed. Test-account private files were not accessed and permissions were not changed. The items below describe evidence still to collect, not checks performed in this update.

### Shared blocker E1 — account-local test control: BLOCKED

Needed: sanitized output from the test-account agent showing its own user/HOME/console, account-local CuaDriver endpoint and an observed test-desktop window; preflight output including Home probe; confirmation that editor/browser profiles are fresh without inspecting or exporting secrets. Record timestamp and host context to rule out a different host/session. User-reported setup alone does not prove this agent connection. Owner: test-desktop operator/account-local agent. This blocks isolated runtime collection for every editor.

### Shared blocker E2 — backend allowlist: BLOCKED

Needed: backend owner's dated confirmation of effective prod allowlist status for each exact URI, with sanitized deployment/config reference:

- `antigravity-ide://techflowasia.mittr-coder/auth/callback`
- `vscode://techflowasia.mittr-coder/auth/callback`
- `vscode-insiders://techflowasia.mittr-coder/auth/callback`

Owner: backend administrator via the linked DevOps request. Do not export the complete environment variable or make configuration changes. An observed browser redirect does not replace this confirmation.

### Task 5.5 / Antigravity — evidence outstanding: BLOCKED

- In the fresh account-local profile, record pinned IDE/API/build, candidate hash, normal installation outcome and hashes of installed runtime/webview files tied to that same running instance.
- Capture actual Mittr activation/chat and a complete model-backed request/response in that instance with timestamp, not the normal-profile result.
- Capture the exact harmless workspace-only proposal, explicit user approval, execution result and verified resulting file/content. Do not enable broad auto-approval.
- Inspect the relevant extension-host/Output interval for the run and record scoped host API errors or their absence. Accessibility-tree absence of errors alone is insufficient.

### Task 5.6 / Antigravity — evidence outstanding: BLOCKED

- Resolve E1/E2, then capture a new normal initial sign-in in the fresh profile, sanitized redirect diagnostics, initiating-window receipt and successful exchange result. Exclude codes and callback query strings; do not replay callbacks.
- Record account presence without unnecessary identifiers and actual catalog/model availability; picker controls alone are not complete catalog proof.
- Record which webview message/console and extension log surfaces/time interval were inspected for token exposure, the sanitized outcome and inspection limitations. Do not dump SecretStorage or copy tokens into a scanner/report. Scope conclusions to inspected surfaces.

### Task 5.7 / Stable — evidence outstanding: BLOCKED

- Resolve E1/E2 and verify actual installed build/bytes in the fresh profile; record actual Mittr activation/chat.
- Capture a normal `vscode` round trip and successful exchange in the initiating candidate window, then account/catalog and a complete model response. Record receiving-instance identity without callback query data.
- Record approval proposal, explicit approval and harmless workspace-only result; verify no execution before approval.
- Record scoped runtime webview/log secret and host-error inspections, including surfaces/time interval and limitations.

### Task 5.7 / Insiders — evidence outstanding: BLOCKED

- Independently repeat the Stable evidence set for the actual Insiders build and fresh profile, using the observed `vscode-insiders` callback. Do not reuse Stable results as Insiders proof.
- Establish successful initiating-window return/exchange, account/catalog/model response, approval-gated action and scoped runtime secret/error checks. The earlier disappearing window/external-app dialog does not establish success or a diagnosed crash.

Acceptance records must tie each result to task, editor build, artifact source/hash, timestamp, sanitized evidence location and limitations. Keep all task labels BLOCKED until the respective complete requirement is demonstrated; label a product check FAIL only if actual observed evidence establishes failure.

## Decision

### Latest collection attempt — 2026-12-04T14:09:27Z

Rechecked accessible sources without operating normal-profile editors or broadening account permissions:

- Shared candidate staging still contains only the VSIX, README and preflight script; no new acceptance report is available there.
- PR #130 issue-comment query returned no comments from authors other than the requesting account. No independent backend confirmation was obtained from that channel. This does not establish the absence of replies elsewhere.
- Agent username, HOME and console owner still identify the original account, not the isolated test account. Account-local GUI execution remains unavailable to this session.
- Checked the three previously referenced temporary screenshot paths (`antigravity-response.png`, `stable-mittr-view.png`, `insiders-chat.png`); all were missing at their recorded locations. Their historical observations remain documented in the detailed verification record, but these screenshots cannot currently be supplied as inspectable evidence. Do not present their filenames as available attachments or regenerate them from an unrelated profile. Fresh captures must accompany the corresponding isolated runs when access is established.

No new authenticated GUI run, model response, approved tool action, runtime secret inspection or allowlist confirmation was collected. Tasks 5.5–5.7 remain BLOCKED, not FAIL or PASS. The missing-evidence register above is unchanged; completion requires the account-local operator's sanitized results and backend owner's response, not another original-profile retry.

Tasks 5.5, 5.6 and 5.7 remain unchecked. Complete the isolated account-local runtime checks and obtain the backend confirmation before claiming Antigravity support or publication readiness. Bind any future results to the exact tested bytes/builds; a rebuilt release artifact requires its own matching evidence.

No publication, registry upload, version bump, tag or release is authorized or performed by this report. No tokens, authorization codes, callback query strings, cookies or credentials are included.
