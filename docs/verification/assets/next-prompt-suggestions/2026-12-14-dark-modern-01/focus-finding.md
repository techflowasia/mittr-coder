# Task 1.2: does the isolated driver (PR #8671 build, cua-driver 0.61.4) expose keyboard focus?

Date: 2026-12-14. Target: `[Extension Development Host] workspace`, pid 91341, window 27535, Default Dark Modern.

## Conclusion

No focus information was found in any full capture. Focus claims in the runs must cite screenshots (the focus outline), not the accessibility tree. This is the same as in `keyboard-focus-05`. It is a statement about what was looked at below, not a proof that the driver cannot report focus.

## What was checked

1. `get_window_state` full capture (`baseline-3.json`, 651 elements, `elements_complete: true`, `truncated: false`).
   - Top-level keys: none mention focus.
   - Element keys (counted over all 651): `actions, depth, element_index, element_token, enabled, frame, label, role, subrole, title, in_web_content, parent_index, selected, description, value, placeholder`. No focus key.
   - The string "focus" (any case) and `AXFocused` do not occur anywhere in the response.
   - `selected` is true for 2 elements: the "Mittr Code" and "Chat" activity-bar radio buttons. That is the active view, not keyboard focus. The Message textarea has `selected: false`.
2. The same check on the five `proof-*` responses of `keyboard-focus-05` (677 or 673 elements, all complete): no focus-like key at top level or on elements. Same two `selected: true` radio buttons in all five. The one "focus" string in each file is part of a screenshot file name.
3. The schema from `cua-driver describe get_window_state` says a diff read (`since`) that finds no change ends with `no change since …; focused element is …`. Nine reads with `since` were made. Four returned a full read (all four passed `full_output`, `max_elements`, `max_depth` and `tree_format`). Five returned a diff: four showed one changed row (the `Help` menu bar item) and one was `no_change`. The `no_change` response reads `no change since s0000003e. Rows and indices are as before; use snapshot_id s0000003f in element_tokens (s0000003f:N).` There is no focused-element text in it.
4. `list-tools` shows no tool whose name or one-line description mentions focus. `type_text` mentions "the pid's focused element" as a target, not as something it reports.

## Limits

- Diff reads that did not pass explicit `max_elements`, `max_depth`, `full_output` and `tree_format` fell back to the default budget (`max_elements=250`) and came back `truncated: true`, `elements_complete: false`. They are not usable as evidence and were not used for any completeness claim.
- Diff reads that did pass those arguments always returned a full read (no `since_status`), so a `since` diff on a complete scope was not obtained. The focused-element line may appear in a case that was not reached. One `no_change` sample is all that was seen.
- The Message textarea has a highlighted border in `baseline-3.png`. Nothing in the capture says the browser focus is there, and nothing was pressed in this session to move it.
- The window frame changed between captures (1513x804 at y=213 in `baseline-3`, 1529x983 at y=34 in the diff reads). Screenshot sizes differ for that reason. Element coordinates are per capture.

## What to carry into runs

Put one sentence in each run's README and review: the tree has no focus information, so every focus claim cites a screenshot checkpoint, and an ambiguous screenshot is `inconclusive`.

## Possible finding: focus after a setup send (action 10)
- After the SETUP send (action 9), focus was not in Message; the next Shift+Tab started from the model selector (actions 10-14 needed to reach Dismiss).
- After Dismiss with Return (action 17, task 2.4) focus did return to Message as designed (screen-0036).
- Not a verdict on Paths 1/2/2b; candidate for a separate change if reproduced in Runs B/C.
