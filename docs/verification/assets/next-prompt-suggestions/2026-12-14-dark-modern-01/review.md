# Review: Run A, Default Dark Modern (run id 2026-12-14-dark-modern-01)

Status: complete. All four paths (1, 2, 2b, 3) passed in Default Dark Modern. No `fail` was recorded. Three attempts are `inconclusive` because of outside interruptions. None of them is a product verdict.

Host: VS Code 1.150.0, extension 0.12.0, source commit `0aef0e90fe452f828cd7fd68ca0773d351d10fbc`, PR #8671 driver 0.61.4, Extension Development Host PID 78481, window 28131. Settings are in `run-metadata.json`.

## Where focus can be read

The accessibility tree from the PR #8671 driver build has no keyboard-focus information. Every focus claim here therefore cites a screenshot (the focus outline or caret, with an active window shown by colored traffic lights). A screenshot that does not show focus clearly makes the action `inconclusive`. Basis: [`focus-finding.md`](focus-finding.md), which records what was checked and its limits. It does not prove the driver cannot report focus.

Action 7's log entry says "AX focused element is Message". That wording is loose. The tree has no focus field, so the claim rests on `screen-0014.png`, which shows the focus outline on Message.

## How a decision is made

An action is `pass` only when all of these hold (design decision 4):

- Delivery succeeded.
- The before and after captures report `elements_complete: true` and `truncated: false`.
- The Message value in the tree and the screenshot agree with the expected postcondition.
- The screenshot shows the focus outline on the intended control.
- For test actions, the fixture request count is unchanged.

The reviewer decides, not the recorder. A failed action stays `fail`. Navigation steps (Shift+Tab on the way to a target) are judged `pass` only on focus moving to the expected control. Setup actions are labeled `SETUP (not a test path)`, and their `pass` means only that the setup step worked.

How requests were counted: `grep -c '"side":false' fixture.out`. That count includes the one `/v1/models` call (request 3), so it is one higher than the chat-completion count. The per-action delta is what matters, and the count method stayed the same for the whole run.

## Actions

Every listed file exists in the bundle. `keyboard.jsonl` has sequence numbers 1 to 21 with no gaps, and every entry has `theme: "Default Dark Modern"`. The log was not edited.

| # | Action | Before / after | complete / truncated (before, after) | Focus seen | Main requests before / after | Decision | Reason |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Shift+Tab | ax-0001 / ax-0002 | true/false, true/false | Message → Dismiss (screen-0001, 0002) | 3 / 3 | pass (nav) | Path 1 step 1 of 3 |
| 2 | Shift+Tab | ax-0003 / ax-0004 | true/false, true/false | Dismiss → "Review the change for accessibility" (screen-0004) | 3 / 3 | pass (nav) | Path 1 step 2 of 3 |
| 3 | Shift+Tab | ax-0005 / ax-0006 | true/false, true/false | Review → Thai suggestion (screen-0006) | 3 / 3 | pass (nav) | Path 1 step 3 of 3 |
| 4 | Space | ax-0007 / ax-0008 | true/false, true/false | Thai suggestion → Message, caret after Thai text (screen-0008) | 3 / 3 | **pass** | **Path 1.** ax-0008 Message value is exactly `ช่วยอธิบายขั้นตอนถัดไปและวิธีตรวจสอบผลการทดสอบให้ละเอียด`. Group gone. No request. |
| 5 | Return | ax-0009 / ax-0010 | true/false, true/false | Message (empty after send) | 3 / 4 | pass (SETUP) | Sent the Thai draft (fixture requests 6 and 7). Bar back for path 2. |
| 6 | Shift+Tab | ax-0011 / ax-0012 | true/false, true/false | Message → Dismiss (screen-0012) | 4 / 4 | pass (nav) | |
| 7 | Space | ax-0013 / ax-0014 | true/false, true/false | Dismiss → Message (screen-0014) | 4 / 4 | **pass** | **Path 2 (Space).** Group present in ax-0013, absent in ax-0014. Composer still empty. No request. |
| 8 | type "Setup turn two" | ax-0015 / ax-0016 | true/false, true/false | Message | 4 / 4 | pass (SETUP) | |
| 9 | Return | ax-0017 / ax-0018 | true/false, true/false | see action 10 | 4 / 5 | pass (SETUP) | Sent (fixture requests 8 and 9). Bar back. |
| 10 | Shift+Tab | ax-0019 / ax-0020 | true/false, true/false | before: **not** Message (screen-0019: orange border, no caret); after: model selector (screen-0020) | 5 / 5 | inconclusive | The entry's own focus-before ("Message") was wrong; its outcome text corrects it. Focus was not in Message after the setup send. Possible finding below. |
| 11–14 | Shift+Tab ×4 | ax-0021…0028 | all true/false | Walked back to Dismiss; ring on Dismiss in screen-0028 | 5 / 5 | pass (nav) | Recovery navigation for path 2b |
| 15 | Return | ax-0029 / ax-0030 | true/false, true/false | after: window inactive (screen-0030, grey traffic lights; frontmost `loginwindow`) | 5 / 5 | inconclusive | **Invalid attempt.** The external display (SAMSUNG) was detached at this moment, the window reflowed, and Return did not reach Dismiss. Bar still shown. Not a product verdict. |
| 16 | Shift+Tab | ax-0032 / ax-0033 | true/false, true/false | after: window inactive (screen-0033); another VS Code window (PID 92204) in front | 5 / 5 | inconclusive | **Invalid attempt.** The later capture screen-0034 shows the Shift+Tab did land on Dismiss in the test window. The verdict stays `inconclusive` because focus was not seen at the after checkpoint. |
| 17 | Return | ax-0035 / ax-0036 | true/false, true/false | Dismiss (screen-0034) → Message (screen-0036) | 5 / 5 | **pass** | **Path 2b (Enter).** Group present in ax-0035, absent in ax-0036. Composer empty. No request. |
| 18 | type "Setup turn three" | ax-0037 / ax-0038 | true/false, true/false | Message | 5 / 5 | pass (SETUP) | Return held back twice because another app took focus (see Interruptions). |
| 19 | Return | ax-0041 / ax-0042 | true/false, true/false | Message, empty (screen-0042) | 5 / 6 | pass (SETUP) | Sent (fixture requests 10 and 11). New bar in ax-0042. |
| 20 | type "path3 draft alpha" | ax-0043 / ax-0044 | true/false, true/false | Message, caret after "alpha" (screen-0044) | 6 / 6 | **pass** | **Path 3.** Group present in ax-0043, absent in ax-0044. Message value is `path3 draft alpha`. No request. |
| 21 | type " beta" | ax-0045 / ax-0046 | true/false, true/false | Message (screen-0046) | 6 / 6 | **pass** | **Path 3, continued.** Appended to the same draft: Message value is `path3 draft alpha beta`. Bar still hidden. No request. |

The Thai text is intact in the checkpoints (ax-0008 and ax-0010 contain it byte for byte). `keyboard.jsonl` does not contain it, because action 4 is a Space key and the log records the Message value only by reference to the checkpoint.

## Possible finding

After a Return send in action 9, focus was not in the Message textarea (screen-0019). After other sends (actions 5 and 19), it was. This was seen once and could come from outside focus loss, so it is not a confirmed defect. Details are in [`focus-finding.md`](focus-finding.md). Task 6.3 decides whether it becomes a finding for a separate change.

## Interruptions (environment, not product)

- 15:42: the external SAMSUNG display was detached during action 15. The test window moved to the built-in display and the chat sidebar widened.
- 15:59, 16:06: the user's other VS Code window (`mittr-pm`, PID 92204) came to the front. With the user's permission it was minimized twice through Window > Minimize. Its chat was not stopped.
- 16:10: LINE (PID 11937) came to the front with a new chat window. With the user's permission, LINE was hidden with LINE > ซ่อน LINE at 16:57.
- Before every Return from action 17 on, the frontmost app was checked to be `Code 78481`. Nothing was sent into another window.

## Corrections to `setup.log`

`setup.log` is kept as written. These lines are off by one:

- "setup type+send 'Setup turn two' via recorder actions 7-8" should read actions **8 and 9**.
- "action 9 (ax-0019/0020)" should read action **10**.

## Default High Contrast

Paths 1 to 3 were not repeated in High Contrast in this run. Select-and-edit in that theme is covered only by `keyboard-focus-05`.

## Recorder

No recorder change is needed for this run. Its linkage of actions to checkpoints matched the screenshots.
