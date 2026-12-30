# Extension Development Host manual checks — 2026-12-15

## F5 results — four functional checks passed on `34be272`

After Workspace Trust cleared, F5 from `manual (Workspace)` opened `[Extension Development Host] sample` (VS Code 1.150.0 arm64, macOS, PID 38576, window 31872). Cua Driver 0.71.1 operated the locally compiled extension in an isolated profile. The disposable workspace used a scripted OpenAI-compatible SSE provider (`local-check`, `127.0.0.1:18746`). Observations come from the window accessibility tree, window captures and separate disk reads. The fixture was stopped after testing.

### Edit tools 5.4 — PASS

![Mittr Code shows the proposed change from before to after in check.txt, with Reject and Approve buttons.](assets/manual-2026-12-15-edit.png)

- [Edit card](assets/manual-2026-12-15-edit.png): `check.txt`, red `- before`, green `+ after`, focus outline on Reject. One Return attempt left the card pending; clicking Reject showed Declined and disk stayed `before`. Approve on a fresh request wrote `after`. Hiding and reopening the sidebar preserved a pending edit.
- A search for absent text returned a not-found error without an approval card. An approved creation produced `new.txt` containing `created`. Writing `.env` was refused and its dummy content remained intact.
- Saving `before changed` during approval caused the subsequent write to be refused; disk retained that edit. Separately, approving an edit to the dirty buffer `before UNSAVED` produced `after UNSAVED` in the editor while disk still held `before changed`.

### Tool approval 6.4 — PASS for the current sidebar UI

![Mittr Code asks permission to read .env and send its contents to the local provider at 127.0.0.1:18746.](assets/manual-2026-12-15-read.png)

- [Read card](assets/manual-2026-12-15-read.png): `.env`, OpenAI-compatible destination and port, Reject focus outline, disabled composer. Approve returned the dummy `DEMO=SUNRISE`; separate Reject and Stop attempts showed Declined and Cancelled respectively.
- `ask_user` returned the selected `Blue`, typed `Green`, and Declined for Don't answer on separate turns.
- A delayed request arriving while the sidebar was hidden produced `Mittr Code is waiting for you.` Reopening showed the waiting card. The pending count `1` appeared on the Activity Bar icon per the [current spec](../../openspec/specs/chat-panel/spec.md), replacing the historical tab-title count. Badge removal and the notification action were not independently checked.

### Context condensing 5.4 — PASS

With `mittrCoder.contextWindow` at 8,000, read an 18,000-character file and send `next`, twice. Notices reported one shortened result (6,875 → 2,382 and 6,943 → 2,449 estimated tokens). The transcript retained both `big` prompts, both results, both `next` prompts and both `OK continued` replies. A 33,000-character input triggered `The conversation is too long for the context window (about 10631 of 8000 tokens)` after summarization. This exercised overflow by enlarging input at the same limit.

### Host extraction 6.4 — PASS

In the same post-extraction editor session, sending `edit` and approving changed `check.txt` from `before` to `after` on disk. Clicking **Undo this change** showed `Undid the assistant's changes to check.txt.` A separate disk read confirmed `before`. Optional MCP and sub-agent cards were not exercised.

## Earlier evidence at `34be272`

The historical gaps below describe the earlier PRs only. The F5 results above supersede their verification status for this build.

## [Edit tools 5.4](../../openspec/changes/archive/2026-11-15-add-edit-tools/tasks.md) — partial

[PR #11](https://github.com/techflowasia/mittr-coder/pull/11) could not enter chat input. Later, [auto-approve](../../openspec/changes/archive/2026-11-15-add-auto-approve/tasks.md) recorded the edit diff, Reject focus and Declined. [PR #27](https://github.com/techflowasia/mittr-coder/pull/27) observed approved edits and creation, then Undo restoring the original and removing the new file. [Registry checks](publish-extension-open-vsx.md) verified rejection left a new file absent.

Still verify the existing-file path and marked lines, unchanged contents after rejection, no card for a mismatch, unsaved text preservation, secret-path refusal, stale write refusal after a change **while approval waits**, and switching tabs during the pending edit. A change before Undo tests a different guard.

## [Tool approval 6.4](../../openspec/changes/archive/2026-11-15-add-tool-approval/tasks.md) — partial

[PR #9](https://github.com/techflowasia/mittr-coder/pull/9) could not target the window. [Auto-approve](../../openspec/changes/archive/2026-11-15-add-auto-approve/tasks.md) observed a prompt for `.env` even with auto-approval enabled. [Run command](../../openspec/changes/archive/2026-11-15-add-run-command/tasks.md) observed Reject focus, disabled input, title count and a waiting card surviving tab switches for a command.

Still verify the sensitive-read card fields, focus, disabled input, approval and use of dummy content, rejection, question answer/suggestion/decline, Stop while pending, tab restoration and count, and notification when a request starts in the background. Stopping an executing command does not cover cancelling a pending request.

## [Context condensing 5.4](../../openspec/changes/archive/2026-11-16-add-context-condensing/tasks.md) — GUI not verified

[PR #20](https://github.com/techflowasia/mittr-coder/pull/20) reported no keyboard input and unchanged screenshots. Controller and live-provider tests passed, but the scripted GUI run still needs to show the notice after a large tool result, intact transcript, successful continuation and the tiny-window error.

## [Host extraction 6.4](../../openspec/changes/archive/2026-11-16-extract-host-package/tasks.md) — partial

[PR #34](https://github.com/techflowasia/mittr-coder/pull/34) observed MCP connection, chat input, the exact diff, approval changing the file and the Undo bar. The run stopped before clicking Undo. Repeat the edit after extraction and verify Undo restores the file in the editor. [PR #27](https://github.com/techflowasia/mittr-coder/pull/27) predates extraction and [PR #38](https://github.com/techflowasia/mittr-coder/pull/38) exercised CLI `/undo`. An MCP call or sub-agent card is optional.
