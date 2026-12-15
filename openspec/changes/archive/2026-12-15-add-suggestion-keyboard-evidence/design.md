# Design

## Context

See `proposal.md` for why and for the five paths (Thai Space, keyboard dismissal, typing while the bar is shown, Dark and Light Modern, VoiceOver). This change adds evidence, not behavior, so the design is about how to collect evidence that can be trusted and kept in the repository.

What exists and shapes the approach:

- `scripts/capture-suggestions-evidence.py` records one action at a time (`key`, `type`, `capture`, `theme`, `quit`). Around each action it captures a full AX tree and a screenshot before and after, keeps the raw driver response, and asks the operator for focus, request counts, outcome and result. It cannot pass an `element_token` to a key press, it does not write `linkage-audit.json` or `sha256.json`, and it takes `--driver` to select an isolated executable.
- The installed Cua Driver 0.71.1 always reports `elements_complete: false`. The isolated build of upstream PR #8671 (`~/Applications/CuaPR8671/CuaDriver.app`, reports `0.61.4`, private socket `pr8671.sock`, see `docs/verification/cua-pr8671-build.md`) reports it truthfully. That build produced the `elements_complete: true` captures of `keyboard-pr8671-04` and `keyboard-focus-05`.
- The macOS AX tree of these captures has no focused flag. Earlier runs established focus from the focus outline in screenshots. `keyboard-focus-05` targeted the Message textarea explicitly (its first key press carries an `element_token`, per `proof-links.json`; this design did not check which element that token named). `-02` and `-03` pressed keys with no token and did insert the suggestion, but stayed `inconclusive` for other reasons. `-04` also had no token and Return did nothing. So the missing target is a plausible cause of the `-04` failure, not a shown one.
- The extension's loopback fixture is a temporary helper outside the repository. A replacement must answer both the streaming main request and the separate suggestion request (`docs/verification/next-prompt-suggestions.md`).
- Size: one capture is about 750KB of raw AX JSON (about 54KB gzipped) and about 430KB of PNG. A recorder run with nine actions already made a bundle of 8 to 11MB.
- VoiceOver output was never captured. The earlier attempt to read `last phrase` through AppleScript ended with `AppleEvent timed out (-1712)`; the cause was not found.

## Goals / Non-Goals

**Goals:**
- Every result for the five paths is either linked to checkpoints a reviewer can open, or recorded as not verified with the reason.
- A result never rests on delivery success, on node counts, or on a driver that cannot report completeness.
- The three bundles stay small enough to commit without hiding what was omitted.

**Non-Goals:**
- No new harness in the repository: no checked-in fixture, no launcher, no VoiceOver automation. The proposal allows a recorder fix only when a run shows the recorder misleads.
- No attempt to make a run repeatable by CI or by another person without a Mac, an accessibility grant and the isolated driver.

## Decisions

### 1. Which driver: the isolated PR #8671 build, with no silent fallback

Options: (a) the installed 0.71.1 driver, whose completeness verdict is a constant `false`; (b) the isolated build; (c) wait for upstream to ship the fix.
Chosen: (b), selected with the recorder's `--driver`. The first task is a preflight: the daemon answers on `pr8671.sock`, both permissions report true, and a baseline capture reports `elements_complete: true`. If the preflight fails, collection stops and the failure is reported. It does not continue on the installed driver, because that would produce a bundle that cannot support the completeness claim the proposal depends on. (a) is acceptable only for a clearly labeled run whose results stay `inconclusive` for completeness. (c) has no date.

### 2. Run layout: one fresh launch and one bundle per theme, a separate bundle for VoiceOver

Options: one long session that switches themes; one bundle per path; one bundle per theme.
Chosen: per theme. The recorder's theme is a label, so switching inside a run risks mixing evidence, and each path consumes the suggestion bar and needs a new turn. Each run is a fresh Extension Development Host with an isolated profile, so a restored draft cannot leak in (the cause of the dirty setup noted in `-04`). The theme is set in that profile's `settings.json` before launch, not through the UI, so no click changes keyboard focus.

- Run A: Dark Modern. Run B: Light Modern. Both run the same sequence (decision 4), so paths 1, 2 and 3 are covered twice and path 4 is covered by the pair.
- Default High Contrast is not repeated for paths 1 to 3. It stays covered for select-and-edit by `keyboard-focus-05` only. The review says so.
- Run C: VoiceOver (decision 6), in whichever theme Run A used, so it can be compared to a keyboard-only bundle.

Run ids follow `<run-date>-<theme>-<nn>` under `docs/verification/assets/next-prompt-suggestions/`. Evidence is first written outside the repository, because the recorder refuses an existing directory and the docs already require review before adding anything.

### 3. Putting focus in the composer, and doing setup outside the recorder log

Options for the first key press: (a) let it go to whatever has focus; (b) run `mittr-coder.openChat`, which the chat-panel spec says focuses the chat, through the command palette; (c) press the first key with an `element_token` on the textarea, as `keyboard-focus-05` did, which needs a recorder change; (d) one driver click on the textarea.
Chosen: (b), then confirm in a capture that the Message textarea has the focus outline, and fall back to (d) once if it does not. (a) is what failed before. (c) would change the recorder only for convenience, which the proposal does not allow.

Setup steps (open chat, send a turn so suggestions appear, send again to bring them back) are real input but not tests. They go through direct `cua-driver call run_steps` commands in a second shell, with the same session value as the recorder, written to `setup.log` with the exact command and time. Each setup step is followed by a recorder `capture` so the state is on record. Running setup through the recorder would double the checkpoints for no evidential value. Setup sends are explicit sends, so each adds a main request and a suggestion request that the provider log must account for.

### 4. The sequence and what counts as a pass

Fixture suggestions: `Run the tests and explain the results`, `ช่วยอธิบายขั้นตอนถัดไปและวิธีตรวจสอบผลการทดสอบให้ละเอียด`, `Review the change for accessibility` (the same three as the earlier runs, so the Thai wrap case stays). Composer starts empty and history is off.

| Path | Test actions (recorder) | Pass needs |
| --- | --- | --- |
| 1 Thai with Space | Shift+Tab three times to the Thai suggestion, then Space | Composer value is the full Thai text, bar gone, no main request added by the action |
| 2 Dismiss with Space | after a new turn: Shift+Tab to Dismiss, Space | Group present before, absent after, composer unchanged |
| 2b Dismiss with Enter | after a new turn: Shift+Tab to Dismiss, Return | Same as 2 |
| 3 Typing while shown | after a new turn: type one fixture character string into the focused composer | Bar gone, typed text in composer, composer still accepts the rest of the text |

Between paths, the composer is emptied by an explicit send (setup), which also brings suggestions back. Path 1's Thai draft is sent that way, which also shows that selection did not send it earlier.

An action is `pass` only when all of these hold, and the reviewer, not the recorder, decides: delivery succeeded; before and after captures report `elements_complete: true` and `truncated: false`; the AX value of the Message textarea and the screenshot agree with the expected postcondition; for focus, the screenshot shows the outline on the intended control (the tree gives no focus flag); and the fixture's request count, read from its log before and after, is unchanged for test actions. The recorder already downgrades a `pass` to `inconclusive` when delivery, completeness or the outcome text is missing. Operators are told to read the checkpoint files before answering its prompts.

Counts are read from the fixture log in a second terminal window and typed in, because `keyboard-focus-05` had no timestamped before-count. The operator does not click in VS Code between actions; the recorder foregrounds the window itself.

### 5. Reviewing, linkage and what the log may contain

`keyboard.jsonl` is never edited. Observed focus, which the recorder logs as `unknown` unless the operator enters it, goes into a `review.md` per run: a table from checkpoint to the control seen focused in the screenshot, with the pass/fail/inconclusive decision per action. `linkage-audit.json` and `sha256.json` come from a one-off check at review time, as in the earlier bundles, because the recorder does not write them. A failed action stays `fail` with its evidence. A product defect becomes a finding with its bundle path in the docs and a note to open a separate change; this change still completes once the result is recorded.

### 6. VoiceOver: capture what VoiceOver says as text, label the source, accept "not verified"

Options: (a) read `last phrase` through AppleScript again; (b) show VoiceOver's caption panel and capture it with the same screenshots and AX checkpoints; (c) record system audio; (d) a person listens and writes it down.
Chosen: (b) with (d) as the cross-check, and (a) tried once with a longer timeout because its failure cause is unknown. (c) needs a loopback audio device that is not installed and would change the machine. The captured text is labeled by source: caption-panel text, AppleScript phrase, or listener's transcript. Caption text shows what VoiceOver produced, not that audio played, so a result built only on it says so. If no source yields the announcements for the suggestion group, a suggestion, the dismiss button and a Thai suggestion, that item is recorded as **not verified** and the docs keep their current wording for it.

VoiceOver is a system setting, so it is turned on only with the user present and agreeing, and turned off again at the end. The state before and after is noted in the run README. Navigation keys are sent through the same recorder, so they are logged. Whether a synthetic VoiceOver-modifier key press reaches VoiceOver at all is unknown; if it does not, the person drives and the recorder only captures.

### 7. What is committed

Raw AX responses dominate the size, and the `elements_complete` verdict depends on them, so they cannot be dropped. Options: commit everything (earlier bundles of 9 to 13 checkpoints were 8 to 15MB each, so three runs would likely be tens of megabytes; not measured for these runs); commit trimmed copies of the raw files; commit lossless gzip.
Chosen: keep the full bundle in a local archive outside the repository, and commit (a) every `raw-ax-*.json` and `raw-action-*.json` gzipped, with `sha256.json` recording the hash of the decompressed original, and `verdicts.json` listing `elements_complete`, `truncated` and `element_count` per checkpoint; (b) `keyboard.jsonl`, `setup.log`, `review.md`, `linkage-audit.json`, the fixture log, and the `ax-*.txt` files; (c) the screenshots the review cites. README links are rewritten to the committed names, and the README lists every screenshot left out. If the total for the three bundles would pass about 20MB, only cited screenshots stay, as was done for `keyboard-full-03`. The size figures in this design are measured on earlier bundles, not on these runs.

Before anything is added, each bundle is searched for credential patterns, e-mail addresses, account and avatar names, and unrelated window content. Redactions are listed in the README.

### 8. How the docs change

`next-prompt-suggestions.md` and `suggestions-keyboard-focus.md` get one result line per path: verified with a link to the bundle and run id, failed with the finding, or not verified with the reason. The older "not covered" lines are rewritten in place, so the file never says both. Wording distinguishes agent-operated runs from a human listening session. A path ending as `not verified` is a valid end state for this change, as long as the attempt and the reason are recorded.

## Risks / Trade-offs

- [The isolated driver or its permission grant is gone, or its daemon is not running] → Preflight first; stop and report; never fall back silently (decision 1).
- [Another window, a notification, or a meeting window covers the test window, as in an earlier stopped run] → Check each screenshot for overlays before trusting it; a run with an overlay mid-sequence is repeated, not repaired. Turning on Do Not Disturb is a system change and needs the user's agreement first.
- [Composer focus is wrong at the first key press, so a run proves nothing] → A focus-confirming capture before the first test action; restart the run if not confirmed.
- [Focus can only be read from screenshots, so a reviewer may disagree with the call] → Each focus claim cites a checkpoint image in `review.md`; ambiguous ones are `inconclusive`.
- [Setup sends blur the "no automatic send" evidence] → Setup sends are logged with times and the fixture log is reconciled against them at review; test actions need unchanged counts.
- [VoiceOver changes how keys are handled, or never yields text] → Treated as an outcome, not an error; recorded as not verified with what was tried (decision 6).
- [Evidence grows past what the repository should carry] → Retention rule and 20MB budget (decision 7), with omissions listed.
- [A product defect appears and tempts a fix here] → Record as a finding and open a separate change; this change edits no product code.
- [Large raw files make review hard] → `verdicts.json` and `review.md` are what a reviewer reads first; raw files back them up.

## Open Questions

- Does the PR #8671 build expose keyboard focus anywhere in its output (a different field, or an element property that was not in the extracted fields)? A first look at one raw capture answers it. If it does, focus claims can cite the tree as well as the screenshot; the plan does not change if it does not.
- Which caption-panel and speech settings give a readable transcript on this machine? This is settled when the VoiceOver run starts and is written into that run's README.
