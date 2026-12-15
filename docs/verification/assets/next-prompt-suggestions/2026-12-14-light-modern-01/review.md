# Review: Run B, Default Light Modern (run ids 2026-12-14-light-modern-01 and 2026-12-14-light-modern-02)

Status: complete. All four paths (1, 2, 2b, 3) passed in Default Light Modern. No `fail` was recorded. Run B took two hosts: `light-modern-01` covered paths 1 and 2, then lost its window during path 2b. `light-modern-02` was a fresh host with a fresh profile and the same `settings.json`, and it covered paths 2b and 3. One attempt (light-modern-01 action 10) is `inconclusive` because of an outside interruption. It is not a product verdict.

Host: VS Code 1.150.0, extension 0.12.0, source commit `0aef0e90fe452f828cd7fd68ca0773d351d10fbc`, PR #8671 driver 0.61.4. Each bundle's `run-metadata.json` holds its settings.

- `light-modern-01`: Extension Development Host PID 70028, window 28899, profile `k/b`.
- `light-modern-02`: PID 98122, window 29171, profile `k/b2` (new `--user-data-dir` and `--extensions-dir`), window frame 1528x983 at (182,34).

## Where focus can be read

Same as Run A: the accessibility tree from the PR #8671 driver build has no keyboard-focus information. Every focus claim cites a screenshot (the blue focus outline or caret, with an active window shown by colored traffic lights) or a typing probe (typed text landing in Message). See Run A's `focus-finding.md`.

## How a decision is made

The rule is the one in Run A's review (design decision 4). The recorder accepts only `pass`, `fail` and `inconclusive`. Entries the operator labeled `pass (nav)`, `pass (probe)` or `pass (SETUP)` were therefore stored as `inconclusive` in `keyboard.jsonl`. The log was not edited. The reviewer decision below is authoritative, and `verdicts.json` records it.

How requests were counted: `grep -c '"side":false' fixture.out` on the shared fixture log. The count includes earlier runs, so only the per-action delta matters.

## Theme

Every entry in both logs has `theme: "Default Light Modern"`. Every screenshot shows the light theme.

## Setup (task 3.1)

- `light-modern-01`: the chat opened through the command palette (`Mittr Code: Open Chat`). "Setup turn one" was sent with the front check passing for `Code 70028`. Fixture main count went 7 → 8. Capture 0001 shows Light Modern, the empty Message with the blue focus outline, three suggestions and Dismiss. No click fallback.
- `light-modern-02`: the chat view was already open. "Setup turn one" was sent (front check `Code 98122`). Main count went 10 → 11. Capture 0000 shows the bar with three suggestions and Dismiss, and Message focused with a caret. No click fallback.

## Actions: light-modern-01

`keyboard.jsonl` sequence 1 to 10, no gaps. Checkpoints ax-0000 to ax-0021 all report `elements_complete: true`, `truncated: false`.

| # | Action | Before / after | Focus seen | Main requests before / after | Decision | Reason |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Shift+Tab | ax-0002 / ax-0003 | Message → Dismiss (screen-0001, 0003) | 8 / 8 | pass (nav) | Path 1 step 1 of 3 |
| 2 | Shift+Tab | ax-0004 / ax-0005 | Dismiss → "Review the change for accessibility" (screen-0005) | 8 / 8 | pass (nav) | Path 1 step 2 of 3. Stored `inconclusive` (see above). |
| 3 | Shift+Tab | ax-0006 / ax-0007 | Review → Thai suggestion (screen-0007) | 8 / 8 | pass (nav) | Path 1 step 3 of 3. Stored `inconclusive`. |
| 4 | Space | ax-0008 / ax-0009 | Thai suggestion → Message, Thai text (screen-0009) | 8 / 8 | **pass** | **Path 1.** ax-0009 Message value is exactly `ช่วยอธิบายขั้นตอนถัดไปและวิธีตรวจสอบผลการทดสอบให้ละเอียด`. Group gone. No request. |
| 5 | Return | ax-0010 / ax-0011 | Message, empty, focus outline (screen-0011) | 8 / 9 | pass (SETUP) | Sent the Thai draft. Bar back for path 2. Stored `inconclusive`. |
| 6 | Shift+Tab | ax-0012 / ax-0013 | Message → Dismiss (screen-0013) | 9 / 9 | pass (nav) | Stored `inconclusive`. |
| 7 | Space | ax-0014 / ax-0015 | Dismiss → Message region (screen-0015, ring ambiguous); confirmed by action 8 | 9 / 9 | **pass** | **Path 2 (Space).** Group present in ax-0014, absent in ax-0015. Composer empty. No request. Focus confirmed by the typing probe in action 8. |
| 8 | type "Setup turn two" | ax-0016 / ax-0017 | Message (text landed there, ax-0017) | 9 / 9 | pass (probe + SETUP) | Confirms focus returned to Message after Dismiss. Stored `inconclusive`. |
| 9 | Return | ax-0018 / ax-0019 | Message, empty, focus outline (screen-0019); traffic lights grey | 9 / 10 | pass (SETUP) | Sent. Bar back. Stored `inconclusive`. |
| 10 | Shift+Tab | ax-0020 / ax-0021 | Unknown: window inactive in screen-0020 and screen-0021 (frontmost Microsoft Teams) | 10 / 10 | inconclusive | **Invalid attempt.** The front check passed, but Teams took key status before the before capture. The bar was present in ax-0020 and absent in ax-0021, with no new turn and no request. The cause (focus loss or a key effect) is unknown. Not a product verdict. Path 2b was redone in light-modern-02. |

## Actions: light-modern-02

`keyboard.jsonl` sequence 1 to 6, no gaps. Checkpoints ax-0000 to ax-0012 all report `elements_complete: true`, `truncated: false`.

| # | Action | Before / after | Focus seen | Main requests before / after | Decision | Reason |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Shift+Tab | ax-0001 / ax-0002 | Message (screen-0000) → Dismiss, blue ring (screen-0002) | 11 / 11 | pass (nav) | Path 2b step. Stored `inconclusive`. |
| 2 | Return | ax-0003 / ax-0004 | Dismiss (screen-0002) → not visible: Chrome took key status after the Return (screen-0004) | 11 / 11 | **pass** | **Path 2b (Enter).** Group present in ax-0003, absent in ax-0004. Composer empty. No request (total 20 → 20). The front check confirmed `Code 98122` before the Return. Focus after is confirmed by action 3. |
| 3 | type "Probe after dismiss" | ax-0005 / ax-0006 | Message: text landed there, caret and blue ring, window key (screen-0006) | 11 / 11 | pass (probe) | Confirms focus returned to Message after Enter on Dismiss. Stored `inconclusive`. |
| 4 | Return | ax-0007 / ax-0008 | Message composer, blue outline, window key (screen-0008) | 11 / 12 | pass (SETUP) | Sent the probe text as the setup turn (total 20 → 22). Bar back for path 3. Stored `inconclusive`. |
| 5 | type "Draft while bar shown" | ax-0009 / ax-0010 | Message, caret after the text, window key (screen-0010) | 12 / 12 | **pass** | **Path 3.** Group present in ax-0009, absent in ax-0010. Message value is `Draft while bar shown`. No request. |
| 6 | type ", appended" | ax-0011 / ax-0012 | Message (value updated; `Code 98122` frontmost) | 12 / 12 | **pass** | **Path 3, continued.** Message value is `Draft while bar shown, appended`. Bar still hidden. No request. |

The Thai text is intact in light-modern-01 ax-0009, byte for byte.

## Focus after a setup send (Run A's possible finding)

Not reproduced. After every setup send in Run B (light-modern-01 actions 5 and 9, light-modern-02 action 4), the screenshot shows the focus outline on Message. In light-modern-02 action 4 the window was key. Task 6.3 decides on the finding with this result in mind.

## Interruptions (environment, not product)

- 17:15: Microsoft Teams (PID 953) became frontmost during light-modern-01 action 10. Teams later quit on its own.
- About 17:15 to 17:17: test window 28899 disappeared. The extension host exited at 17:16:26. Window 29148 appeared at 17:17:55 and was gone by 17:18:10. Host 70028 then exited on its own. Around this time the external display PM161Q J was reattached and Music launched (17:16:10). The cause was not found. It is not attributed to the extension.
- 17:19: the user asked for a retry. A fresh host (light-modern-02) was launched.
- 17:23: Google Chrome (on the external display) took key status right after the Return in light-modern-02 action 2. The Return reached Code: the front check passed before it was sent.
- Before every action, the test window was brought to the front, and the action was aborted unless the frontmost app was the test host.

## Corrections to `setup.log`

`setup.log` is kept as written. In `k/b2/setup.log`, "recorder quit after action 8" should read action **6**.

## Default High Contrast

Paths 1 to 3 were not repeated in Default High Contrast in this run. Select-and-edit in that theme is covered only by `keyboard-focus-05`.

## Recorder

No recorder change is needed for this run. Its linkage of actions to checkpoints matched the screenshots. Its result field rejects qualified labels such as `pass (nav)`. That is by design, so `verdicts.json` carries the reviewer decision.
