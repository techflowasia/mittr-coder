# Tasks

This change collects evidence and edits documentation. It adds no product behavior, so there are no product tests to add. The recorder script is tested only if a run forces a fix to it (task 6.3). Runs need a person at the Mac: tasks marked **(needs user)** must not start without them.

Evidence is written outside the repository first (the recorder refuses an existing directory) and copied in only after tasks 5.1 to 5.3. Run ids follow `<run-date>-<theme>-<nn>` under `docs/verification/assets/next-prompt-suggestions/`.

## 1. Preflight and run setup

- [x] 1.1 **(needs user)** Preflight the isolated driver (design decision 1): the PR #8671 daemon answers on its private socket, `accessibility` and `screen_recording` both report true, and a baseline `get_window_state` of the test window reports `elements_complete: true` and `truncated: false`. Verify by saving the three raw responses next to the run notes. If any check fails, stop, report which one, and leave this task and everything after it unticked. Do not continue on the installed driver.
- [x] 1.2 Open one raw capture from the isolated driver and check whether it exposes keyboard focus anywhere (design open question 1). Verify by one sentence in the first run's `README.md` and in `review.md` saying where focus can be read, or that the tree has no focus information and focus claims cite screenshots. Done 2026-12-14: no focus information found in full captures, so focus claims cite screenshots. The sentence is drafted in Run A's `README-notes.md` and `review.md` (kept outside the repository until task 5.1 assembles the bundle, because the recorder regenerates `README.md` and refuses an existing directory); the basis is `focus-finding.md`.
- [x] 1.3 Build the temporary loopback provider outside the repository: it streams a main reply, answers the separate suggestion request with the three fixture suggestions (`Run the tests and explain the results`, the Thai line from the earlier runs, `Review the change for accessibility`), and writes one timestamped line per request with a `side` flag. Verify with two `curl` calls (one main, one suggestion) that return the expected bodies and add two log lines.
- [x] 1.4 Prepare the isolated editor profile: separate `--user-data-dir` and `--extensions-dir`, `editor.accessibilitySupport: "on"`, `mittrCoder.suggestions.enabled: true`, `mittrCoder.history.enabled: false`, provider pointing at the fixture, and the theme set in that profile's `settings.json`, not through the UI. Build the extension from the current `origin/develop` with `pnpm run compile`. Verify by `pnpm run compile` exiting 0 and the source commit being written to the run metadata (`source_commit`, `vscode_version`, `extension_version`, `window_size`).
- [x] 1.5 **(needs user)** Make the desktop ready: no other window over the test window and no notification that can appear during a run (turning on Do Not Disturb is a system change and needs the user's agreement first). Verify with `cua-driver call list_windows '{}'` identifying the exact PID and window id of the Extension Development Host, and a screenshot showing no overlay.

## 2. Run A: Dark Modern

- [x] 2.1 Launch a fresh host with the Dark Modern profile, run `mittr-coder.openChat` from the command palette, and send one turn so the three suggestions appear. Do the setup with direct driver commands and write each to `setup.log` with its time; start the recorder with the metadata file. Verify by a `capture` showing the empty Message textarea with the focus outline, the three suggestions and the dismiss button, and a fixture log that accounts for the setup requests. If focus is not confirmed, fall back to one click on the textarea (design decision 3) and note it, or restart the run.
- [x] 2.2 Path 1, Thai with Space: Shift+Tab three times to the Thai suggestion, then Space. Verify by the keyboard log entries and checkpoints showing the full Thai text in the Message value, the bar gone, and the fixture's request count unchanged across the action. Then send the draft explicitly (setup) so the composer is empty again.
- [x] 2.3 Path 2, dismissal with Space: after a new turn that brings the suggestions back, Shift+Tab to the dismiss button, then Space. Verify by the checkpoint before (group present), the checkpoint after (group absent), the composer value unchanged, and the request count unchanged.
- [x] 2.4 Path 2b, dismissal with Enter: after a new turn, Shift+Tab to the dismiss button, then Return. Verify with the same three checks as 2.3.
- [x] 2.5 Path 3, typing while the bar is shown: after a new turn, with the composer focused, type a fixture string. Verify by the checkpoint after showing the bar gone and the typed text in the Message value, and a further typed string being added to the same draft.
- [x] 2.6 Review Run A: write `review.md` with a table from each action to its before and after checkpoints, the control seen focused in the screenshot (or the AX field from 1.2), the `elements_complete` and `truncated` values, the request counts read from the fixture log, and a `pass`, `fail` or `inconclusive` decision with the reason. Verify with the recorder's `keyboard.jsonl` left unedited, continuous sequence numbers, every referenced file present, and the Thai text intact in the log and the checkpoints. A failed action stays `fail`.

## 3. Run B: Light Modern

- [x] 3.1 Launch a fresh host with the Light Modern profile and repeat the setup of 2.1. Verify with the same checks, with the theme visible in the screenshots and in the `theme` field of the metadata.
- [x] 3.2 Repeat paths 1, 2, 2b and 3 as in 2.2 to 2.5, in that order, with a new turn before each. Verify with the same per-path checks, with `theme` set to the real theme name on every log entry.
- [x] 3.3 Review Run B as in 2.6. Verify with the same checks, and that the review says Default High Contrast was not repeated for these paths.

## 4. Run C: VoiceOver

- [x] 4.1 **(needs user)** Get the user's agreement to turn VoiceOver on, record its state before (on or off, caption panel, speech settings), launch a fresh host as in Run A, and complete the setup. Verify by the state being written to the run `README.md` and a `capture` showing the empty composer and the suggestions.
- [x] 4.2 Find a way to read VoiceOver's output (design decision 6 and open question 2): show the caption panel and capture it, and try reading `last phrase` through AppleScript once with a longer timeout than before. Verify by recording what each attempt returned, including `AppleEvent timed out (-1712)` if it happens again, and which source each later text came from.
- [x] 4.3 Move through the suggestion group, each suggestion, the dismiss button and the Thai suggestion with VoiceOver, and record what it announces, including what is said when suggestions arrive after a reply. If a synthetic VoiceOver key press does not reach VoiceOver, have the user drive it while the recorder captures. Verify by announcement text for each item labeled with its source (caption panel, AppleScript phrase, or the listener's own transcript), mapped to checkpoints.
- [x] 4.4 **(needs user)** Turn VoiceOver off, record its state after, and write `review.md`: each of the four items is **verified** (announcement text and source) or **not verified** (what was tried and why it failed). Verify by the README showing before and after states, no item left blank, and no accessibility-tree result described as a screen-reader result.

> Run C outcome (2026-12-15): closed as **not verified** by the user's decision after two attempts. VoiceOver never ran in the test session (no process, `voiceOverOnOffKey = 0`), so 4.2 and 4.3 were not carried out: no caption panel capture, no AppleScript `last phrase` read, no announcements. 4.1 recorded the before state and one capture of the empty composer; no setup turn was sent with VoiceOver on. What was tried and why it failed is in `2026-12-14-voiceover-01/review.md`.

## 5. Keep the evidence

- [x] 5.1 Apply the retention rule (design decision 7) to each run: gzip `raw-ax-*.json` and `raw-action-*.json`, write `sha256.json` with the hash of each decompressed original, write `verdicts.json` listing `elements_complete`, `truncated` and `element_count` per checkpoint, write `linkage-audit.json`, keep `keyboard.jsonl`, `setup.log`, `review.md`, `ax-*.txt` and the fixture log, and rewrite the README links to the committed names. Verify with a script that decompresses every raw file and matches its hash, checks every README and review link resolves, and prints the checkpoints that report anything other than `elements_complete: true`.
- [x] 5.2 Scan each bundle for credentials, e-mail addresses, account or avatar names and unrelated window content, including screenshots, before it enters the repository. Verify by a recorded scan result per bundle and a list of redactions in each README (or "none"). A redaction is never made silently, and a redacted raw file is stored under a name that says so.
- [x] 5.3 Check the size: the three bundles together stay near 20MB. If they do not, keep only the screenshots the reviews cite and list every omitted file in each README. Verify with `du -sk` of the three bundle directories and the omitted-file list.

## 6. Documentation and findings

- [x] 6.1 Update `docs/verification/next-prompt-suggestions.md`: one result line per path (Thai Space, keyboard dismissal with Space and Enter, typing while shown, Dark Modern and Light Modern, VoiceOver), each **verified** with the run id and bundle link, **failed** with the finding, or **not verified** with the reason. Rewrite the older "not covered" and "remain unexecuted" lines in place, and keep agent-operated runs distinct from a human listening session. Verify by `grep` showing no remaining line that calls a path unexecuted when a bundle covers it, and every new link resolving.
- [x] 6.2 Update `docs/verification/suggestions-keyboard-focus.md` the same way, including its closing line about VoiceOver. Verify by the same `grep` and link check, and by its verdict section matching `next-prompt-suggestions.md`.
- [x] 6.3 Handle what the runs found. For a product defect, add a finding with the bundle path and a note that it needs its own change; edit no product code. If the recorder misled (a wrong linkage check, for example), fix `scripts/capture-suggestions-evidence.py` and add a case to `scripts/capture-suggestions-evidence.test.py`. Verify by `python3 scripts/capture-suggestions-evidence.test.py` passing, or by a line in `review.md` saying no recorder change was needed.
- [x] 6.4 If the isolated driver build or its permissions changed during the runs, update `docs/verification/cua-pr8671-build.md`. Verify by the file's last section matching what was actually used, or by a line saying nothing changed.

## 7. Integration

- [x] 7.1 Tear down: close the test windows, stop the fixture, remove the temporary profile and driver sessions, confirm VoiceOver and any Do Not Disturb change are back to their prior state. Verify by `git status --short` showing only the intended files, with the 53 untracked `keyboard-full-03` files still left out, and no running fixture process.
- [x] 7.2 Run `openspec validate add-suggestion-keyboard-evidence --strict` and `openspec validate --strict --all`. Verify by both exiting 0.
- [x] 7.3 Run `pnpm run ci:local` and record the tested commit, the environment, the results and any skipped checks in the pull request, as `AGENTS.md` requires. Verify by exit 0 and the record present in the PR description. A check that did not run is reported as not run.

## Workflow follow-up

- Open the pull request with `--assignee @me` and the local CI record. Do not use or wait for GitHub Actions.
- After the pull request is merged, verify the change and archive it with the repository's OpenSpec workflow.
- Open a separate OpenSpec change for any product defect a run found.
