# Suggestion keyboard selection in VS Code

## Verdict

Verified on 2026-12-13 in a real VS Code Extension Development Host built from
`fix/suggestions-keyboard-selection` (base `31a5ad4`). No selection implementation
defect was reproduced. Added an integration regression test for the keyboard path.

Starting with the empty **Message** composer focused:

1. Shift+Tab focuses **Dismiss suggestions**.
2. Shift+Tab again focuses the last suggestion, **Review the change for accessibility**.
3. Enter inserts that text into the composer and removes the suggestions.
4. Typing ` edited` leaves **Review the change for accessibility edited** in the
   editable composer. Selecting the suggestion does not submit a message.

## Authoritative evidence

Directory: `assets/next-prompt-suggestions/2026-12-13-keyboard-focus-05/`.
Read the `proof-*` series in this order (each JSON has a corresponding PNG):

- `proof-before`: empty composer and available suggestions.
- `proof-dismiss`: first Shift+Tab, visible focus on Dismiss suggestions.
- `proof-suggestion`: second Shift+Tab, visible focus on the last suggestion.
- `proof-inserted`: Enter; Message value is exactly the selected suggestion.
- `proof-edited`: Message value includes the appended edit.

All five raw states explicitly report `elements_complete: true` and
`truncated: false`. For action responses the state is at `observation.state`;
the initial response is a direct state. Screenshots and AX values jointly prove
the result; successful key delivery alone is not treated as behavioral proof.
`proof-links.json` records reconstructed action arguments and before/after
checkpoints, with their provenance explicitly identified. `provider-final.log`
contains six requests total. The last pair corresponds to the explicit
`Verify keyboard selection` setup send and its suggestion request; there is no
later request in that log. A separately saved, timestamped pre-selection request
counter was not captured, so this is supporting evidence rather than an atomic
before/after counter comparison. The screenshots show the selected/edited text
remaining in the composer, and the integration test independently checks that
selection and editing emit no `send` event.

The conversation already contains an earlier message with the same
`Review the change for accessibility edited` text in `proof-before.png`.
That historical message is not a result of the authoritative selection sequence.
Compare the composer at the bottom across the five checkpoints: it starts empty
with suggestions visible and ends with the edited draft still present. A single
final screenshot cannot by itself establish the absence of an automatic send.

Driver: isolated PR trycua/cua#8671 commit
`fa89c90045447941e9f9ba12d416e5a97f663836`, reporting version `0.61.4`, from
`/Users/prawee.won/Applications/CuaPR8671/CuaDriver.app` on its private socket.
The installed driver was not replaced. Target PID 13317, window 24340.

## Earlier attempts retained for audit

Other files in this directory, including `recorded/`, are exploratory attempts,
not passing keyboard evidence. In particular `selected.png` shows Saved
conversations, not an inserted suggestion. `edited.json` contains an incomplete
observation. The recorder sequence did not establish the expected keyboard
postcondition. These artifacts are retained rather than relabeled as successes.

The earlier inconclusive sequence did not establish initial composer focus.
The authoritative sequence targets the Message textarea explicitly and uses
foreground delivery on each keyboard action. This demonstrates the functioning
path; it does not conclusively isolate every cause of earlier delivery failures.

## Checks

- `pnpm run compile`: passed.
- Webview UI tests: 361 passed, including the new Shift+Tab/Enter integration test.
- Webview lint: zero errors; existing curly-brace warning in `ModePicker.tsx`.
- Staged diff whitespace check: passed with `blank-at-eof` disabled for the
  preserved `recorded/ax-*.txt` captures. The default staged check flags their
  original trailing blank lines in nine files; raw evidence was not normalized.

VoiceOver speech and terminal-focus transitions were not tested in this run.

## Later recorded runs: 2026-12-14

The paths this run did not cover were recorded on 2026-12-14 with the same driver build (0.61.4), source commit `0aef0e9`, in Dark Modern and Light Modern. All 83 checkpoints report `elements_complete: true` and `truncated: false`. The verdicts match [Recorded keyboard evidence: 2026-12-14](next-prompt-suggestions.md#recorded-keyboard-evidence-2026-12-14):

- Thai suggestion selected with Space: **verified** in both themes.
- Dismiss with Space and with Enter: **verified** in both themes; focus returns to Message and no request is sent.
- Typing while the bar is shown: **verified** in both themes; the bar hides and the typed text stays as one draft.
- VoiceOver announcements: **not verified**. VoiceOver never ran in the test session; see the [Run C review](assets/next-prompt-suggestions/2026-12-14-voiceover-01/review.md).

Bundles: [`2026-12-14-dark-modern-01`](assets/next-prompt-suggestions/2026-12-14-dark-modern-01/README.md), [`2026-12-14-light-modern-01`](assets/next-prompt-suggestions/2026-12-14-light-modern-01/README.md), [`2026-12-14-light-modern-02`](assets/next-prompt-suggestions/2026-12-14-light-modern-02/README.md), [`2026-12-14-voiceover-01`](assets/next-prompt-suggestions/2026-12-14-voiceover-01/README.md). Terminal-focus transitions remain untested.
