# Approval recovery verification

Branch: `feat/restore-pending-approval`, based on updated `develop`. This is a
new implementation, not the previously packaged Reject-focus candidate.

## Verification summary

Recorded results as of 2026-12-03 for the exact shared-baseline candidate
`mittr-coder-0.11.4-recovery-api107.vsix` (SHA-256 below):

| Editor tested | API version | Normal isolated install | Reload recovery | Quit/relaunch recovery |
| --- | --- | --- | --- | --- |
| VS Code | 1.149.0 | Passed | Passed | Passed |
| Devin 3.16.11 | 1.141.2 | Passed | Passed | Passed |
| VS Code Insiders | 1.150.0-insider | Passed | Passed | Passed |
| Antigravity IDE | 1.107.0 | Passed | Passed | Passed |

Each lifecycle pass means the unanswered built-in `write_file` proposal was
revealed automatically with its recovered review, Reject focus and disabled
Message composer, and the run's target was absent at the recorded checkpoints.
Detailed evidence and historical prerequisite blockers follow. These are
version-specific observations, not certification of all IDE features. Installed
GUI runs did not exercise `edit_file`, approving/executing a recovered proposal,
or abrupt process/OS crashes; relevant automated coverage is listed separately.
Final proposals were left unanswered at the end of their respective runs.

### Evidence location and retention

All temporary artifact, screenshot and disposable-directory names below are
relative to this local evidence root:

```text
/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/
```

`{p,e,w}` denotes isolated user-data, extensions and workspace directories,
respectively. The shared-baseline CI transcript is `recovery-api107-ci.log`.
These artifacts are local temporary evidence, not committed repository assets
or permanent links; a fresh checkout does not include them. Preserve the
isolated directories and unanswered proposals. Do not copy authenticated
profiles or sessions into the repository. SHA-256 values identify the VSIX and
bundles but do not replace the recorded GUI observations.

## Automated evidence

The following results are from the implementation validation run, not a new
test execution during the documentation-only review:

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

### Spec-coherence and trust-gate follow-up (2026-12-03)

This follow-up changes documentation and fake-host regression tests only, not
production behavior or the previously tested VSIX. The original test counts
above remain historical evidence for that candidate; the updated source suite
has 24 recovery cases and 831 host tests passing / 21 opt-in pending. UI 318,
extension 67, server 51 and CLI 205 passing / 3 opt-in pending are unchanged.

History-enabled and workspace-trusted gates are independently mutable in the
fixture. For each disabled initial gate, startup with an existing proposal
preserves it without journal load/save/consume, recovered UI, provider traffic
or file writes. Live proposals use manual consent without journal access and
remain unwritten while unanswered and after rejection, including with configured
auto-approve in an untrusted workspace. A separate test loses trust after
restored review, then approves: the record is consumed without a write or
provider request, and a later trusted controller cannot replay it. The prior
history-disabled-after-review test remains separate.

`pnpm run compile`, `pnpm run check-types`, `pnpm run lint` (zero errors, the
same three existing warnings), `pnpm test`, strict OpenSpec validation (30/30)
and `git diff --check` passed. Local transcripts are `recovery-trust-compile.log`,
`recovery-trust-types.log`, `recovery-trust-lint.log` and
`recovery-trust-tests.log` under the evidence root above. An initial test run
failed because two new tests read a snapshot before the first state arrived;
they now wait for a pending state using the existing fixture pattern, without
weakening assertions. No installed-editor lifecycle tests were repeated and no
user profiles, settings, MCP configuration or final unanswered GUI proposals
were changed.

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

Initial candidate on Devin API 1.141.2 arm64: **blocked before lifecycle
testing**. Normal installation refused the exact candidate because its manifest
requires VS Code `^1.146.0`.
No forced install, engine edit, extension-development bypass or app update was
used. The older candidate was uninstalled from disposable `u-qfiuu40c/d/e`
before this attempt. This initial compatibility failure is superseded for the
new baseline candidate below, not retroactively a pass for the original VSIX.

No MCP configuration was accessed, no real pending approval was answered, and
no release, registry operation or version bump was performed.

## Shared-baseline candidate and Devin lifecycle (2026-12-03)

At the user's direction, used one VSIX with `engines.vscode: ^1.107.0`, exact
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
the original candidate, not a complete retest of this package. The exact-package
VS Code retest is recorded separately below.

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
or skipped to obtain the result. Insiders and Antigravity were initially
blocked at prerequisites, then completed the lifecycle checks below. The VS Code
GUI retest of this exact new manifest was initially outstanding and subsequently
completed as recorded below.
No MCP configuration or normal editor profile was accessed or modified.
Commit/push of the implementation branch is authorized after these checks;
no publication or release is authorized.

## Insiders and Antigravity baseline attempt (2026-12-03)

Used the exact shared-baseline VSIX identified above, without repackaging or
changing its manifest. Normal CLI installation succeeded in both isolated
extensions directories, without `--force`, development-mode loading or an
editor update. Both installed manifests declare `^1.107.0`; installed
`dist/extension.js` and `dist/webview/index.js` match the VSIX byte-for-byte
and have the runtime/UI SHA-256 hashes recorded above. These are artifact and
installation checks, **not a recovery lifecycle pass**.

- Insiders API `1.150.0-insider`, commit
  `aaed1d59c26b612ed7495a34b0e154da910b0bcc`, disposable
  `u-qfiuu40c/i/{p,e,w}`, PID 2473 / window 13793: Mittr Code displayed
  **Login**, not a composer or a pending proposal. Clicking Login reached the
  editor's external-website confirmation for the normal Mittr desktop login
  endpoint. Stopped there for user-mediated authentication; did not open the
  authentication website or copy credentials/sessions from another profile.
- Antigravity IDE API `1.107.0`, commit
  `021820754b38bd33967f549fa46e3962c493e320`, disposable
  `r-2xejnt9k/a/{p,e,w}`, PID 6622 / window 13796: the visible window remained
  at **One last thing before getting started…**, with data-collection choices
  and a **Continue** button. Left this user onboarding/consent screen unchanged.
  Mittr authentication and a live pending proposal were not established.

No pending proposal was created in either initial attempt, so Reload Window and full
Quit/relaunch recovery, automatic card reveal, Reject focus, disabled composer
and no-write lifecycle observations were **untested at that checkpoint**, not
failed or passed. The successful follow-up below supersedes this status.
An attempted command-palette shortcut did not visibly open the palette; no
Reload execution was verified in that attempt. Continuation required resolving
the prerequisites in these disposable profiles before creating real unanswered
`write_file` proposals and verifying both lifecycle transitions. Neither Approve
nor Reject was to be activated during the continuity test.

Screenshots in the approved temporary directory:
`insiders-recovery-initial.png`, `insiders-recovery-auth-blocked.png`,
`antigravity-recovery-initial.png`. The latter two show the prerequisite
blockers, not recovered approvals. No MCP configuration was accessed, normal
profiles were not modified, and no approval/rejection, release or publication
was performed.

## Insiders and Antigravity lifecycle follow-up (2026-12-03)

This supersedes the prerequisite-blocked attempt above, preserving that attempt
as historical evidence. Insiders subsequently showed an authenticated Mittr
composer. At the user's explicit direction, continued Antigravity onboarding
without changing the displayed settings; its Mittr composer then appeared.
A draft-only readiness check enabled Send and was cleared without sending.
No credentials or sessions were copied between profiles.

Used the same installed shared-baseline VSIX and disposable directories above.
Submitted real model requests limited to built-in `write_file`, proposing:

- Insiders: `pending-recovery-insiders.txt`, content `RECOVERY-INSIDERS`.
- Antigravity: `pending-recovery-antigravity.txt`, content `RECOVERY-ANTIGRAVITY`.

Both produced live approval cards and were left unanswered. Earlier Antigravity
history visible in screenshots is not part of this continuity test.

- Developer: Reload Window was selected from the actual command palette in
  each IDE. Both returned the recovered-interrupted-proposal notice and the
  same actionable file review automatically. Accessibility reported Message
  `enabled=false`. Foreground screenshots show Reject's keyboard-focus outline;
  neither approval button was activated. Both target files were absent.
- Full Cmd+Q: verified original PIDs 2473 (Insiders) and 6622 (Antigravity)
  exited before relaunching with the same isolated profile, extensions and
  workspace arguments. Insiders returned as PID 38937 / window 14016;
  Antigravity returned as PID 38939 / window 14025.
- After relaunch, both automatically displayed the same recovered proposal,
  review content and actionable Approve/Reject controls. Reject had a visible
  focus outline when foregrounded; accessibility again reported Message
  `enabled=false`. Both target files remained absent on a direct path check.

Final proposals remain unanswered. No Approve, Reject, Stop or New chat was
invoked during these lifecycle transitions. No MCP configuration was accessed,
normal profiles were not modified, and no publication or release occurred.
These are GUI recovery/no-observed-target-write results for these installed
versions, not blanket IDE certification or a complete provider/tool trace.
No-provider/no-execution guarantees remain separate automated evidence above.

Screenshots in the approved temporary directory:
`insiders-recovery-pending.png`, `insiders-recovery-after-reload.png`,
`insiders-recovery-after-restart.png`, `antigravity-recovery-pending.png`,
`antigravity-recovery-after-reload.png`,
`antigravity-recovery-reload-focused.png`,
`antigravity-recovery-after-restart.png`. The focused Antigravity reload
screenshot records the focus outline after returning that window to foreground.

## VS Code exact shared-baseline retest (2026-12-03)

Used the exact `mittr-coder-0.11.4-recovery-api107.vsix` above; SHA-256 again
verified as `feada69cc495682368f1e87a23091367080484a5bdecdbdf19262cd2540640c5`.
VS Code at the time of this retest was **1.149.0 arm64**, commit
`fd90a6deb021003d28f232fd2199a70348aa3d28`, not the 1.148.0 of the historical
original-candidate test. No editor update was performed for this run.

Reused only disposable `u-qfiuu40c/s/{p,e,w}`. With VS Code not running,
uninstalled the prior extension from that isolated extensions directory and
installed this VSIX normally, without `--force` or a development-mode bypass.
The installed manifest declares `^1.107.0`; installed `dist/extension.js` and
`dist/webview/index.js` match this VSIX byte-for-byte and the hashes above.

At this run's start, the old `pending-recovery-vscode.txt` already existed and
the composer showed no pending card. Its intervening history was not established
by this run; the earlier no-write observations are historical checkpoints, not
a claim that the old target remains absent now. Left that file untouched and
used a new target, `pending-recovery-vscode-api107.txt`, verified absent before
submitting a real model request limited to built-in `write_file`, with content
`RECOVERY-VSCODE-API107`. A live approval card appeared and remained unanswered.
The old file is visible as editor/context content in screenshots; it is not this
run's proposed target.

- Developer: Reload Window was selected from the actual command palette.
  The interrupted-proposal notice and same file review returned automatically.
  Accessibility reported Message `enabled=false`; the screenshot shows Reject's
  keyboard-focus outline. The new target remained absent on a direct path check.
- Full Cmd+Q: verified PID 42434 exited before relaunching with the same explicit
  isolated profile, extensions and workspace arguments. New PID 46530 / window
  14076 automatically displayed the same recovered notice and actionable review,
  including `RECOVERY-VSCODE-API107`. Reject's focus outline was visible and
  accessibility again reported Message `enabled=false`. The new target remained
  absent after relaunch.

Final proposal remains unanswered. No Approve, Reject, Stop or New chat was
invoked during this continuity test. No MCP configuration was accessed or
modified; normal editor profiles were not modified. No credentials/sessions were
copied, and no publication, release or version bump occurred. These observations
demonstrate GUI recovery and no observed write to this run's target, not a full
provider/tool trace or blanket certification; automated guarantees remain
separate evidence above.

Screenshots in the approved temporary directory:
`vscode-api107-initial.png`, `vscode-api107-pending.png`,
`vscode-api107-after-reload.png`, `vscode-api107-after-restart.png`.
The initial image records the pre-existing old target and empty composer, not
a recovered proposal. The lifecycle screenshots show the recovered review and
Reject focus; the notice text and disabled Message state were also confirmed
through accessibility.
