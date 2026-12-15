# Review: Run C, VoiceOver (run ids 2026-12-14-voiceover-01 and 2026-12-15-voiceover-02)

Status: **not verified**. No VoiceOver announcement was captured for any item. No keyboard action was recorded in this run, so it gives no keyboard result either. The decision to stop came from the user on 2026-12-15, after two attempts.

Host: VS Code 1.150.0, extension 0.12.0, source commit `0aef0e90fe452f828cd7fd68ca0773d351d10fbc`, PR #8671 driver 0.61.4, theme Default Dark Modern (same `settings.json` as Run A, design decision 2).

## VoiceOver state

| When | State | How it was read |
| --- | --- | --- |
| Before (2026-12-14 17:53) | Off. No VoiceOver process. `voiceOverOnOffKey = 0`. Caption panel setting `SCRDisplayTextEnabled = true`. No custom speech rate or voice keys. | `pgrep`, `defaults read com.apple.universalaccess`, a copy of the VoiceOver preference files |
| After (2026-12-15 08:44) | Off. No VoiceOver process. `voiceOverOnOffKey = 0`. Preference files byte-identical to the copies taken before. | Same checks, plus `cmp` against the copies |

No VoiceOver setting was changed by this run.

## What was tried

1. **voiceover-01, 2026-12-14.** A fresh host (PID 30934, window 29302) was launched and the recorder took one capture (`ax-0000`, `elements_complete: true`, `truncated: false`). It shows the empty composer with the focus outline. No setup turn was sent yet, so no suggestions are shown in it.
   - 17:54: VoiceOver was started with `open /System/Library/CoreServices/VoiceOver.app`, with the user's agreement. The process (PID 33079) exited on its own within seconds. Only the helper processes `scrod` and `BrailleTranslationService` stayed.
   - The user then turned VoiceOver on with Cmd+F5 and confirmed it. At 18:28 no VoiceOver process existed, and the test host had exited: its extension host stopped at 18:19:54, and the main process exited. The cause was not found.
   - No action was sent. The recorder was stopped on 2026-12-15 at 07:37.
2. **voiceover-02, 2026-12-15.** A fresh host (PID 77806, window 29519, fresh profile) was launched. The user turned VoiceOver on with Cmd+F5 and reported hearing it speak.
   - At 08:22 and 08:42, no VoiceOver process existed for any user. `launchctl` reported the `com.apple.VoiceOver` job as exited, and `voiceOverOnOffKey` stayed 0. Two console sessions were logged in (the operator account and a second test account).
   - The front app was MittrCraft, not the test host. The recorder was not started and no action was sent.
3. **AppleScript `last phrase`** (design decision 6): not tried. With no VoiceOver process in this session, there was nothing for it to read.
4. **Caption panel:** not captured, for the same reason.

The mismatch between what the user heard and what the session showed was not resolved. One possible explanation is VoiceOver running in the other console session. That was not checked, and nothing here depends on it.

## Items

| Item | Result | What was tried, and why it failed |
| --- | --- | --- |
| Announcement when suggestions arrive after a reply | **not verified** | No VoiceOver process in the test session; no setup turn was sent with VoiceOver on |
| Suggestion group | **not verified** | Same |
| Each suggestion, including the Thai suggestion | **not verified** | Same |
| Dismiss button | **not verified** | Same |

No accessibility-tree result is described here as a screen-reader result. The accessible names in Runs A and B (`Suggested next prompts`, the three suggestion buttons, `Dismiss suggestions`) show what the tree exposes, not what VoiceOver says.

## Recorder

No recorder change is needed. The recorder was not involved in the failure.
