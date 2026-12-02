# Approval recovery verification

Branch: `feat/restore-pending-approval`, based on updated `develop`. This is a
new implementation, not the previously packaged Reject-focus candidate.

## Automated evidence

- `pnpm run compile`: passed.
- `pnpm test`: passed; host 827 passing / 21 opt-in pending, UI 318 passing,
  extension 67 passing, server 51 passing, CLI 205 passing / 3 opt-in pending.
- Recovery-specific tests: 20 cases including controller replacement without
  provider traffic or writes, fresh IDs, reject/stop/new chat, explicit approval,
  stale and duplicate responses, competing controllers, storage failure, privacy
  gate, exact edit baseline, post-review drift, real Node atomic claim races,
  record tampering after load, claimed-record non-replay, and Stop/dispose race.
- `pnpm -r run check-types`: passed.
- Extension lint via compile: passed. Full workspace lint: zero errors; existing
  curly warnings in mittr-catalog.test.ts and ModePicker.tsx, and an unused
  eslint-disable warning in the CLI pack script.
- Strict OpenSpec all validation: 30 passed. `git diff --check`: passed.

An integration run found a regression when Stop awaited the running provider;
removed that wait without weakening tests. Cancellation is non-blocking as
before, with journal consumption completing through the approval waiter. Explicit
Stop is distinguished from shutdown so immediate disposal cannot preserve that
cancelled proposal. A hard process kill before asynchronous cancellation is
persisted can still restore a proposal, but never consent or tool execution.

## Scope and limits

Only top-level built-in write_file/edit_file proposals are durable. Live
auto-approve stays unchanged; recovery always asks anew. No commands, MCP tools,
secret-file reads, questions or sub-agents are resumed. Ordinary history is not
an executable continuation. Recovery is independent of a provider/model turn;
after the decision the user sends another message to continue model work.

Atomic consumption before execution prevents replay, including after a crash
between claim and write. Such a crash may leave an uncertain outcome, not an
exactly-once guarantee. Owner-only editor storage contains proposal source text;
history/trust gates apply. Claimed records are not loaded. Invalid or stale data
does not execute. Full filesystem/OS compromise is outside the storage trust
model; disk data is shape-checked and regenerated through safe built-ins before
being presented for fresh consent.

## Installed GUI evidence (2026-12-03)

Built with `pnpm run compile` and packaged with `vsce package --no-dependencies`.
Candidate: `mittr-coder-0.11.4-approval-recovery.vsix` in the approved temporary
directory. SHA-256:
`15bac4529cbf77a8d9a922aa51bb8d6d5ebe647e3847db16ddc0e90a2b4df2f0`.
Installed VS Code runtime and UI matched the source build byte-for-byte:

- Runtime: `5e7d9cb0f8c96081aeedcdc4b634691f60f9abba44de551aa80bc665afbf6528`.
- UI: `3e3084549afccc5170b9b750ff4e9da19de69a438051c13ee4ee71a8abceac58`.

Used existing disposable profile/extensions/workspace under
`u-qfiuu40c/s/{p,e,w}` only. VS Code 1.148.0 arm64 received a real model
request to propose `write_file` creating `pending-recovery-vscode.txt` with
`RECOVERY-TEST`; no other tools were requested. The live approval remained
unanswered through both lifecycle transitions:

- Developer: Reload Window: recovered notice and actionable card returned
  automatically, Reject had a visible keyboard-focus outline, Message was
  disabled in accessibility state, proposed file remained absent.
- Full Quit/relaunch: old PID 50816 exited; relaunched PID 92457, window 13586.
  Same recovered card, Reject focus outline and disabled composer returned;
  proposed file remained absent. No approval/rejection was sent.

Screenshots in the approved temporary directory:
`recovery-before-reload.png`, `recovery-after-reload.png`,
`recovery-after-restart.png`. Final pending request was deliberately left
unanswered. GUI absence of the proposed file proves no observed target write,
not a complete runtime trace of all tool/provider calls; the no-provider/no-run
property is separately covered by automated tests.

Initial candidate on Devin 1.141.2 arm64: **blocked before lifecycle testing**. Normal installation
refused the exact candidate because its manifest requires VS Code `^1.146.0`.
No forced install, engine edit, extension-development bypass or app update was
used. The older candidate was uninstalled from disposable `u-qfiuu40c/d/e`
before this attempt. This initial compatibility failure is superseded for the
new baseline candidate below, not retroactively a pass for the original VSIX.

No MCP configuration was accessed, no real pending approval was answered, and
no release, registry operation or version bump was performed.

## Shared-baseline candidate and Devin lifecycle (2026-12-03)

At the user's direction, use one VSIX with `engines.vscode: ^1.107.0`, exact
`@types/vscode: 1.107.0`, and a compatible Activity Bar contribution. Inspected
installed API bases: VS Code 1.148.0, Insiders 1.150.0-insider, Antigravity IDE
1.107.0, Devin 1.141.2. Type-checking the current extension with the exact
baseline succeeds; this is not runtime certification of every editor or every
API path. No IDE-name branching or compatibility bypass is used.

Candidate: `mittr-coder-0.11.4-recovery-api107.vsix`, SHA-256
`feada69cc495682368f1e87a23091367080484a5bdecdbdf19262cd2540640c5`.
Installed normally in disposable `u-qfiuu40c/d/{p,e,w}`. Installed runtime and
webview hashes match this VSIX exactly and equal the runtime/UI hashes above;
the manifest is different, so the earlier VS Code run remains evidence for
the original candidate, not a complete retest of this package.

Devin product 3.16.11, VS Code API 1.141.2, arm64, commit
`75828d707425c83ac9e1d740c8acc55c015af069`:

- Submitted a real model request for `write_file` proposing
  `pending-recovery-devin.txt` containing `RECOVERY-DEVIN`; left it unanswered.
- Reload Window: card and recovered notice returned automatically, Reject had
  a visible focus outline, and accessibility reported Message `enabled=false`.
- Full Cmd+Q: verified PID 11560 exited before relaunching the same isolated
  directories. New PID 15662, window 13692: same recovered proposal, Reject
  focus outline, disabled Message. No Approve or Reject was sent.
- After both transitions, the proposed file was absent. Final request remains
  unanswered. This demonstrates no observed target write; no-provider/no-tool
  guarantees are separately tested automatically, not inferred from screenshots.

Screenshots in the approved temporary directory:
`devin-recovery-pending.png`, `devin-recovery-after-reload.png`,
`devin-recovery-after-restart.png`.

`pnpm run ci:local` passed after the baseline change: build, exact-baseline
type checks, lint (warnings above), full tests, strict OpenSpec validation
(30/30), local CLI packaging and all CLI smoke checks. No tests were weakened
or skipped to obtain the result. Insiders and Antigravity recovery GUI tests,
and a VS Code GUI retest of this exact new manifest, remain unperformed.
No MCP configuration or normal editor profile was accessed or modified.
Commit/push of the implementation branch is authorized after these checks;
no publication or release is authorized.
