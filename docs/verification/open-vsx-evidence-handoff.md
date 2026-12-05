# Open VSX acceptance evidence handoff

## Receipt update — 2026-12-05

The historical collection checklist below is preserved, not a request to repeat completed actions. Main-account review received the owner-approved sanitized package at `/Users/Shared/mittr-acceptance-a8c64e7-return-20261205T025724Z/`; all 17 manifest entries matched SHA-256 and were readable. The later continuation prompt is outside the manifest. Integrity verification does not independently prove runtime claims. See the [current reviewed acceptance summary](acceptance-summary.md#current-reviewed-status--2026-12-05) and detailed record for evidence mapping and limitations.

- 5.5 is now scoped PASS and checked: pinned Antigravity, isolated account-local profile, exact candidate, actual Mittr model response, explicitly approved harmless file action and scoped host-API inspection.
- Functional initial sign-in/callback, catalog/model and separate approved actions succeeded for Antigravity, Stable and Insiders, including the later fresh-origin Insiders run. No further runtime retry is needed solely for missing configuration evidence.
- 5.6 and combined 5.7 remain BLOCKED/unchecked: Handoff A's independent effective production allowlist confirmation is still missing. Preserve limited secret/log coverage rather than claiming an exhaustive security audit.
- Insiders additionally needs owner disposition of actual build `0c612946931942497360d5b93f469aad99dcc113`, distinct from original `06da2aa90a61e6ecc0dcdefb5d17d56093c2b2e2` and handoff `aaed1d59c26b612ed7495a34b0e154da910b0bcc`. Preserve the first fresh callback's wrong-instance/ignored result and unknown-cause process stop/build transition. Fresh-origin proof applies only to the later isolated profile.
- Export approval applies only to the selected sanitized return package; it does not authorize private profile/raw-log copying, permission broadening, commit/push/PR, archival or publication. Home-only/no-export statements in pre-export reports are historical, not the current delivery status.

The remaining handoff is to the backend owner for dated per-URI effective-prod confirmation and to the test owner for Insiders build disposition. Do not reinstall, sign in, call models or replay tool effects to solve these evidence/decision gates. Record observed failed checks separately even when the whole task remains BLOCKED.

## Historical collection instructions — 2026-12-04

Date: 2026-12-04. Purpose: collect missing evidence for tasks 5.5–5.7, not authorize publication. See [acceptance summary](acceptance-summary.md) and [detailed record](publish-extension-open-vsx.md). All three tasks remain BLOCKED until their complete requirements are demonstrated.

## Delivery record

- Backend checklist posted to DevOps with a request to forward to the responsible backend owner: https://github.com/techflowasia/mittr-coder/pull/130#issuecomment-7414153715. Delivery to the PR thread is confirmed; owner acknowledgement and evidence are not.
- Account-local agent instructions staged at `/Users/Shared/mittr-acceptance-a8c64e7/AGENT-HANDOFF.md` without credentials. This session cannot directly message the other macOS account's agent. Staging is not agent receipt/execution; the owner must ask that chat to read the file. No claim of a dispatched worker or automatic cross-account return is made.

## Shared rules and artifact

- Use CuaDriver only for GUI work; no Orca, authentication bypass, forced extension installation, protocol-handler shims or real callback-code replay.
- Do not copy normal-account profiles, cookies, credentials, Keychain or MCP configuration. Do not broaden socket/Home permissions to bridge accounts.
- No publication, version bump, tag, release, registry upload or account/namespace mutation. This handoff does not authorize backend configuration changes, restarts or deployments.
- Candidate: `/Users/Shared/mittr-acceptance-a8c64e7/mittr-coder-0.11.4-open-vsx-a8c64e7.vsix`.
- Identity/version: `techflowasia.mittr-coder` / `0.11.4`; this is not the published artifact with the same version.
- Source: `a8c64e7c3c08a2634cc98cfff6e3853d04f808fa`.
- SHA-256: `3fbf4b0d2b66d35fee94aaf22699a8ef41b60398ed6eb5a26e3047c6e49cac78`.
- Do not rebuild or substitute an artifact. Record any changed IDE build separately rather than inherit prior results. Do not silently move the pinned Antigravity target.

## Handoff A — backend administrator

Existing request: https://github.com/techflowasia/mittr-coder/pull/130#issuecomment-7398025803. Reply there, or provide a sanitized confirmation that can be linked in the acceptance record. If not the responsible owner, identify/forward to the owner; do not guess deployed state.

Requested read-only checks for prod (`https://api.mittr.asia`):

- [ ] Confirm effective deployed allowlist status independently for each exact URI:
  - `antigravity-ide://techflowasia.mittr-coder/auth/callback`
  - `vscode://techflowasia.mittr-coder/auth/callback`
  - `vscode-insiders://techflowasia.mittr-coder/auth/callback`
- [ ] Record confirmation time, environment, verifier's role and a sanitized deployment/configuration reference.
- [ ] Distinguish `allowlisted`, `not allowlisted` and `unknown`. Source-code defaults alone do not prove deployed configuration.
- [ ] If a URI is missing or inaccessible, report the blocker only. Request separate authorization before any change.

Return format:

```text
Environment: prod / https://api.mittr.asia
Verified at (UTC):
Verifier role / owner:
Sanitized deployed configuration reference:
antigravity-ide callback: allowlisted | not allowlisted | unknown
vscode callback: allowlisted | not allowlisted | unknown
vscode-insiders callback: allowlisted | not allowlisted | unknown
Verification method / limitations:
Changes performed: none
```

Do not include the entire `DESKTOP_REDIRECT_URIS` variable, environment files, secrets, tokens, cookies, authorization codes or query-bearing callback URLs. A browser redirect or successful historical login does not replace independent deployed confirmation.

## Handoff B — agent operating inside mittrtest

### B1. Verify the actual control context

- [ ] Read `/Users/Shared/mittr-acceptance-a8c64e7/README.md`.
- [ ] Confirm the agent's own username, HOME and active console are `mittrtest`, `/Users/mittrtest` and `mittrtest`; record timestamp and a non-sensitive host identifier.
- [ ] Record preflight output, including candidate checksum and Home create/read/delete checks. If already run and evidence exists, inspect it before repeating.
- [ ] Confirm the selected CuaDriver endpoint belongs to this account and observe a test-desktop window through that daemon. A running daemon alone is insufficient.
- [ ] Verify account-local Accessibility/Screen Recording permissions; owner handles missing OS approvals. Do not change security settings or use sudo to bridge accounts.
- [ ] Verify fresh editor/browser profiles without exporting stored secrets or importing normal-account state. Use separate disposable workspaces under `~/MittrAcceptance/`.

Stop GUI execution on a context mismatch and report actual values. Do not repeatedly ask the user to switch accounts when the agent connection itself still belongs to the original account.

### B2. Task 5.5 — pinned Antigravity runtime

Target: Antigravity IDE 2.9.0, API 1.107.0, build `021820754b38bd33967f549fa46e3962c493e320`, macOS arm64.

- [ ] Verify actual product/API/build and unchanged candidate hash.
- [ ] Install normally in the fresh account-local default profile; capture installation outcome and compare installed runtime/webview bytes with ZIP entries. Do not infer identity from displayed version alone.
- [ ] Capture actual Mittr activation and chat rendering in that same instance, not built-in IDE chat.
- [ ] Complete a minimal model-backed message and capture the complete response. Previous normal-profile chat is not a substitute.
- [ ] Request one harmless proposal restricted to the disposable workspace, such as creating `acceptance.txt` with a fixed marker. Inspect the exact proposal and obtain explicit user approval before execution. Do not enable broad auto-approval.
- [ ] Capture proposal, approval, execution result and independently verified resulting file/content; confirm no execution before approval.
- [ ] Inspect the relevant extension-host/Output interval for host API errors; record surfaces, interval, result and limitations. Missing errors in an accessibility tree alone are insufficient.

### B3. Task 5.6 — initial Antigravity sign-in

- [ ] Obtain Handoff A's exact Antigravity allowlist confirmation; do not mark this requirement complete from browser behavior.
- [ ] Use the authorized Microsoft account supplied for this test. The user enters passwords/passkeys/MFA privately; never request them in chat or capture them.
- [ ] Start the normal sign-in from the fresh initiating editor. Record sanitized scheme diagnostics, browser completion, receipt in that same instance and successful code exchange. Observe current state before any retry; never replay a callback code.
- [ ] Capture signed-in state without unnecessary account identifiers and actual account/catalog/model availability; controls alone do not prove catalog contents.
- [ ] Record scoped inspection of relevant webview messages/console and extension logs for credential exposure. Describe surfaces, time interval, method and limitations. Do not dump SecretStorage, log tokens or make an unbounded claim that all runtime surfaces are secret-free.

### B4. Task 5.7 — separate stable and Insiders regressions

Recorded builds: stable 1.149.0 / `fd90a6deb021003d28f232fd2199a70348aa3d28`; Insiders 1.150.0-insider / `aaed1d59c26b612ed7495a34b0e154da910b0bcc`. Verify actual installed builds and record any difference.

For each editor independently:

- [ ] Verify fresh profile, candidate bytes, workspace trust, activation and actual Mittr chat.
- [ ] Obtain its exact scheme-specific allowlist confirmation from Handoff A.
- [ ] Complete normal authentication and successful exchange in the initiating candidate window; record receiving-instance identity without query strings. An external-app Open dialog is not success.
- [ ] Verify account/catalog, complete model response, explicit approval-gated harmless action and resulting workspace state.
- [ ] Inspect scoped runtime secrets and host errors, recording method/interval/limitations.
- [ ] Do not reuse Stable results for Insiders. Preserve disappeared-window/routing failures without inventing a crash diagnosis.

If blocked, continue independent safe checks where possible and identify the exact unavailable prerequisite. Do not use another profile or editor as a substitute.

## Evidence package and completion criteria

Save sanitized outputs under `~/MittrAcceptance/evidence/`; include `acceptance-summary.md` and separate per-editor evidence files. Earlier temporary screenshot paths are missing; capture fresh evidence during the matching isolated runs, not reconstructed images.

For each result record:

```text
Task / editor:
Status: BLOCKED | FAIL | PASS
UTC timestamp / host context:
Product / API / build / platform:
Artifact source commit / embedded identity-version / VSIX SHA-256:
Profile-isolation and initiating-instance evidence:
Check performed / expected result / actual result:
Sanitized evidence filename or durable reference:
Approval and workspace effect (if applicable):
Inspected secret/error surfaces and time interval:
Blocker / responsible owner / missing evidence:
Limitations:
```

Keep the whole task BLOCKED while any required check is missing, even if partial checks succeeded. Use FAIL only for an observed failed check; distinguish it from unavailable access. Use PASS only once all requirements for that task/editor are demonstrated. Do not overwrite failed/superseded evidence or mark OpenSpec tasks complete from partial observations.

Before sharing, remove tokens, authorization codes, callback query strings, cookies, credentials and unnecessary account identifiers from text and images. Do not share raw profiles or entire log directories. Show the sanitized summary in the test-account chat; the owner may attach that report in the coordinating chat. Cross-account copying, permission changes and publication are not authorized by this handoff.
