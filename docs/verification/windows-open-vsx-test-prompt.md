# Windows Open VSX acceptance handoff

Use this file on the other machine as a manual test checklist, or as a prompt for an available coding assistant. MittrCraft installation on Windows is not a prerequisite for manual testing. Do not assume an assistant has GUI access or claim actions it did not perform.

## Objective and boundaries

Collect sanitized evidence for `publish-extension-open-vsx` tasks 5.5–5.7. Record Windows results separately from macOS; Windows results do not resolve macOS-specific routing or Keychain checks. Do not silently redefine the existing acceptance scope or mark macOS checks complete. Keep tasks BLOCKED where required evidence is missing.

No publication, version bump, tag, release, registry upload, backend configuration change, protocol-handler shim, forced installation or account/namespace mutation. Do not copy browser/editor profiles, tokens, cookies, credentials or MCP configuration. Do not replay authorization codes or store callback query strings.

## Exact candidate — transfer separately

- Filename: `mittr-coder-0.11.4-open-vsx-a8c64e7.vsix`.
- Identity/version: `techflowasia.mittr-coder` / `0.11.4` (different from the published artifact with the same version).
- Source commit: `a8c64e7c3c08a2634cc98cfff6e3853d04f808fa`.
- SHA-256: `3fbf4b0d2b66d35fee94aaf22699a8ef41b60398ed6eb5a26e3047c6e49cac78`.

The VSIX is not included in this document or committed by this handoff. Transfer the existing candidate through an approved file-transfer method, without credentials or profiles. Do not substitute a Marketplace download or rebuild from the current checkout.

In PowerShell, adjust the path to the actual file:

```powershell
Get-FileHash "$env:USERPROFILE\Downloads\mittr-coder-0.11.4-open-vsx-a8c64e7.vsix" -Algorithm SHA256
```

Stop on mismatch.

## Environment preparation

- Use a dedicated Standard Windows account and sign into its desktop normally. Do not use Run as administrator or Run as different user as a substitute for an isolated desktop.
- Use fresh account-local browser/editor profiles; do not enable sync or import existing data. Create separate empty disposable workspaces for each editor.
- Record UTC time, Windows version/architecture and actual editor product/API/build. Do not include unnecessary machine/account identifiers in shared evidence.
- Antigravity target: IDE 2.9.0 / API 1.107.0. First confirm that the matching Windows release is available. If unavailable, report BLOCKED; do not substitute another release as passing the pinned target. Never copy the macOS build commit into a Windows result without verifying it.
- Recorded macOS comparison versions were stable 1.149.0 and Insiders 1.150.0-insider. Record actual Windows versions/builds independently and disclose any difference.
- Manual GUI testing is allowed. If an assistant has GUI access, use CuaDriver only, not Orca. Otherwise the operator performs GUI steps and returns evidence; the assistant must not invent observations.
- The macOS `preflight.sh` is not applicable to Windows.

## Backend prerequisite — read-only confirmation

Request the backend owner's dated confirmation from effective deployed prod configuration (`https://api.mittr.asia`) for each exact URI:

- `antigravity-ide://techflowasia.mittr-coder/auth/callback`
- `vscode://techflowasia.mittr-coder/auth/callback`
- `vscode-insiders://techflowasia.mittr-coder/auth/callback`

These are previously observed schemes, not substitutes for observing the actual Windows redirect diagnostics. Report any difference; do not guess or alter routing/configuration. Confirmation must state per-URI `allowlisted`, `not allowlisted` or `unknown`, UTC time, verifier role and sanitized deployment reference. Do not request the entire allowlist variable or environment files.

Existing requests:
- https://github.com/techflowasia/mittr-coder/pull/130#issuecomment-7398025803
- https://github.com/techflowasia/mittr-coder/pull/130#issuecomment-7414153715

A posted request, browser Open dialog or previous successful sign-in is not independent confirmation. If unavailable, keep the affected requirement BLOCKED and continue only independent safe checks.

## 5.5 — Antigravity runtime

1. Verify the pinned release, API base and candidate checksum. Install the local VSIX normally through the editor, without force or compatibility bypass.
2. Record the actual installed extension path and compare installed runtime/webview files with the candidate ZIP entries using SHA-256. Do not infer matching bytes from version alone. If file locations or comparison method are unknown, report that check BLOCKED rather than guess or dump profile contents.
3. Trust only the disposable workspace. Observe actual Mittr Code activation/chat, not built-in editor chat.
4. After normal authorized sign-in, submit a minimal model message and capture the complete response in that same instance.
5. Request a harmless workspace-only action, such as creating `acceptance.txt` with a fixed non-sensitive marker. Inspect the exact proposal and obtain explicit user approval before execution. Do not enable broad auto-approval. Record proposal, approval, execution result and verified file content; confirm no execution before approval.
6. Inspect the relevant extension-host/Output interval for host API errors. Record surfaces, interval, result and limitations; absence of visible UI errors alone is insufficient.

## 5.6 — Antigravity initial sign-in

1. Obtain the exact callback allowlist confirmation and the owner's authorization for the Microsoft test account. User enters password/passkey/MFA privately.
2. Start normal sign-in in the fresh initiating editor. Observe the actual scheme through sanitized diagnostics, browser completion, callback receipt and successful code exchange in that same candidate instance.
3. Observe current state before retrying. Never extract/replay a callback code. An external-app confirmation is not successful exchange.
4. Verify signed-in account presence and actual catalog/model availability without unnecessary account identifiers.
5. Inspect relevant webview messages/console and extension logs for secret exposure using a scoped, documented method. Record inspected surfaces, interval and limitations. Do not dump SecretStorage, paste tokens into tools or share entire raw log directories. If safe inspection cannot be performed, leave this check BLOCKED.

## 5.7 — Stable and Insiders, independently

For each editor, repeat the fresh-profile artifact/build, installation/bytes, trust, actual Mittr activation/chat checks. Verify its actual scheme-specific normal callback and successful initiating-window exchange, account/catalog/model response, explicitly approved harmless action and scoped secret/error inspection.

Keep separate evidence and status for stable and Insiders. Do not reuse one editor's result as proof for another. Record routing failures, disappearing windows and unknown-effect actions honestly without inventing a root cause.

## Return report

Create `acceptance-summary.md` and separate sanitized evidence files in a dedicated test evidence directory. Do not commit raw logs, credentials or private screenshots. Review text and images before sharing.

For each of the four groups (5.5 Antigravity, 5.6 Antigravity sign-in, 5.7 stable, 5.7 Insiders), use:

```text
Task / editor:
Platform scope: Windows only
Status: BLOCKED | FAIL | PASS
UTC timestamp:
Windows architecture / editor product / API / build:
Artifact source / identity-version / SHA-256:
Fresh-profile and initiating-instance evidence:
Checks performed / expected and actual outcomes:
Sanitized evidence filenames/references:
Approval and verified workspace effect:
Inspected secret/error surfaces, interval and limitations:
Missing evidence / blocker / responsible owner:
```

Use PASS only when all required checks for that reported scope have evidence. FAIL requires observed failed behavior, not unavailable access. Keep BLOCKED if anything required remains unverified. Preserve partial observations and failed/superseded runs. Passing Windows checks does not automatically complete the originally recorded macOS acceptance or authorize publication.
