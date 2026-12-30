# Real VS Code recorder smoke run

This is an executed recorder smoke run, not completion of every planned interaction.
See [README.md](README.md) for environment and capture commands and
[linkage-audit.json](linkage-audit.json) for the file-linkage audit.

## Observations

- Six actions were delivered to the isolated Code PID 46964, window 23434:
  Shift+Tab three times, Tab, Return, and typing ` edited`.
- Checkpoint 0000 is the initial capture. Actions 1–6 reference pairs
  0001/0002, 0003/0004, 0005/0006, 0007/0008, 0009/0010 and 0011/0012.
  All referenced AX files, raw captures, action responses and screenshots exist.
- Screenshots show focus moving from the composer to dismissal, then the
  third English suggestion, then the Thai suggestion, then back to the third
  English suggestion. This is a screenshot review, not an AX focus property.
  The original log retains `unknown` focus because observations were reviewed
  after capture; no inferred focus was entered while running the recorder.
- Checkpoint 0010 exposes `Review the change for accessibility` in Message,
  an enabled Send button and no suggestion group. Checkpoint 0012 exposes
  `Review the change for accessibility edited`. Both values are also visible
  in the screenshots. The draft was populated and remained editable.
- The provider log contains one explicit setup main request and one suggestion
  request, with no further requests during the six recorded actions. The
  transcript remains the setup turn in the screenshots. The counts entered
  during capture were subsequently checked against this retained log.
- The full Thai suggestion is preserved in the earlier trees. Screenshots
  show Default High Contrast; the source commit is the checked-out source,
  with uncommitted documentation/recorder work. No product source was edited
  for this run. Capture image dimensions differ from logical window bounds;
  both are retained in the raw response.

## Limits

Every snapshot reports `elements_complete: false` and `truncated: false`.
The relevant controls and values are present, but complete accessibility-tree
coverage is not established. All six original results remain `inconclusive`;
successful input delivery has not been promoted into a whole-test pass.

The run used piped recorder answers with pending-review outcomes, then reviewed
the stored evidence. It does not validate the ergonomics or focus behavior of
switching between the recorder terminal and Code for interactive answers.
No redactions were applied; paths and snapshot tokens remain historical data.

Not executed in this run: first English suggestion activation, Thai Space
selection, dismissal activation, typing while the bar is visible, complete
forward/backward traversal, Dark Modern/Light Modern repetitions or VoiceOver
speech. The deterministic fixture does not measure live-model quality.

`sha256.json` records the captured bundle and audit at review time. This review
note was added afterwards and is not listed in that manifest.
