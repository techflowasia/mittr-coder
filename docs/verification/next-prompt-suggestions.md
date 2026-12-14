# Next-prompt suggestions verification

Date: 2026-12-12. Spec PR: #179 (merged). Implementation branch: `feat/implement-add-next-prompt-suggestions`.

## Scope and implementation notes

- Extension-only opt-in dependency; shared controller users without it never request suggestions.
- Same provider instance and model as the completed main turn, with a separate abort signal, a 15-second deadline and a generation guard.
- Only the raw latest user message and final assistant reply enter the side request. Suggestions never enter transcript or saved/model history.
- `suggestions_clear` is a clear-only protocol command used on edits and dismissal, including edits before a side request has returned. It carries no prompt and cannot send or approve.
- Protocol parsers retain the existing convention of stripping unknown fields rather than rejecting the whole message. Task 1.2's reference to refusing extra fields is implemented as refusing their influence; only the known boolean key/value survives.
- Sub-agents forward tool events, not completion/message events. Only the main session completion starts suggestions; secret-looking reads in either context suppress them.
- Settings are application-scoped and explicitly read via `inspect().globalValue`, ignoring workspace overrides. No new credential or endpoint.

## Automated checks

- `pnpm run compile`: passed, including both UI bundles and extension type checks.
- `pnpm run lint`: passed across the workspace.
- `pnpm test`: passed: distribution 6, protocol 177, core 520, host 885, webview 360, extension-host 88, server 51 and CLI 208. Host live checks (22) and CLI opt-in checks (3) skipped by default.
- Added controller tests cover disabled/absent capability, completed/cancelled/failed/truncated/step-limit turns, secret-file reads, stale-result cancellation, 15-second timeout, history isolation and ordinary subsequent sends.
- Added Mittr test uses the real provider factory with fake HTTP/session services: token refresh uses the renewed bearer token at the configured gateway; refresh network failure keeps the session signed in. Side failures do not create chat errors.
- Added webview tests cover editable insertion, literal markup, Thai text, draft storage, focus, repeat selection, existing-draft protection, dismiss, typing before results, running/pending states, no automatic send/approval and the Settings switch.
- Existing extension-host settings tests verify user-level reads/writes; the new test also attempts a workspace override and verifies the application-scoped user value remains effective.

## Browser observation

Loaded the built extension webview bundle in a temporary local fixture with a fake VS Code messaging API, using a 170px root. Both long Thai and English suggestion buttons wrapped inside the available 138px content width. Clicking the Thai button removed the bar and filled the focused textarea; Send became enabled. A screenshot confirmed the Thai draft. This is a real browser render of the shipped bundle, not a real VS Code webview interaction.

The fixture was outside the repository and is not shipped. The fixture used partial theme tokens, so it does not establish full editor theme fidelity. No real account, token or model request was used for this observation.

## Not measured

- Live-model suggestion quality, language consistency and token cost. An opt-in English/Thai observation test is included in `packages/host/src/test/live.test.ts` under `MITTR_LIVE=1`; it was not run because this verification uses fake providers.
- At the original verification date, real VS Code interaction and real Mittr service token expiry were not measured. The real-editor follow-up below adds keyboard, accessibility-tree and theme observations; real-service token expiry remains unmeasured.

## Post-merge OpenSpec verification

Implementation PR [#180](https://github.com/techflowasia/mittr-coder/pull/180) merged on 2026-12-12 at 15:02:26Z. Verification ran on updated `develop` (`1c33d99`), using the separate `docs/archive-next-prompt-suggestions` branch.

### Scorecard

| Dimension | Result |
| --- | --- |
| Completeness | 26/26 tracked tasks complete; implementation located for all 16 added requirements across four capabilities. No removed or renamed requirements. |
| Correctness | All 16 requirements mapped to implementation. All 42 scenarios reviewed against code and available tests/observations; full real-editor theme and assistive-technology behavior not verified. |
| Coherence | Design and code-pattern review completed. Provider/port boundaries, separate request lifecycle, user-level opt-in and editable insertion follow the design. |

### Requirement and scenario evidence

- `next-prompt-suggestions` (10 requirements, 27 scenarios): `packages/host/src/controller.ts:610` and `:696` gate completion, secret reads and minimum reply length; `:703`–`:726` implement cancellation, deadline, stale-generation checks and silent failure. `packages/host/src/suggest.ts:9`–`:35` bounds inputs, omits tools/history and cleans results. Controller lifecycle and suggestion helper tests cover the guards, failures, limits, scripts, late results and transcript/model-history isolation. The side result never mutates the saved conversation. The existing controller lifecycle clears suggestions at navigation/model/send/wait transitions. `apps/webview-ui/src/App.tsx:159`–`:168` and `components/Composer.tsx:85`–`:94` implement editable, draft-preserving insertion and typing cancellation. App/Composer tests cover literal text, repeat insertion, draft protection and send/approval isolation. The cost/data statement is covered by Settings page tests.
- `chat-panel` (2 requirements, 7 scenarios): `apps/webview-ui/src/components/SuggestionBar.tsx:3` uses native buttons, text nodes and a labelled group; `apps/webview-ui/src/styles.css:1354` supplies wrapping and theme styling. App tests cover visibility, typing and dismissal; Composer tests cover guarded insertion and draft updates. The browser observation above covers narrow wrapping and focus. Native keyboard semantics are present, but a real screen-reader/keyboard pass and full editor-theme observation were not performed.
- `llm-providers` (1 requirement, 2 scenarios): `packages/host/src/controller.ts:697` passes the completed turn's provider instance and captured model directly to the side request. Lifecycle tests exercise model-change cancellation. `packages/host/src/test/mittr-wiring.test.ts` verifies configured gateway credentials and refresh/session behavior through fake HTTP with the real provider factory.
- `settings-page` (3 requirements, 6 scenarios): `apps/extension/package.json` registers application scope/default false; `apps/extension/src/vscode-adapters.ts:71` restricts reads to the user's global value. `packages/host/src/settings-rules.ts:98` accepts only booleans without confirmation; controller setting handling refuses writes while running and clears on disable. Settings page and extension-host settings tests cover the switch, cost/data text and user-level behavior.

### Findings and limits

- **Critical: 0.** No missing implementation or incomplete tracked task found.
- **Warning: 1 — task wording differs from the established parser contract.** Task 1.2 says extra fields are refused; the implementation strips them, as documented above. The parser tests establish that unknown fields have no effect. Preserve the existing parser convention; if strict message rejection is desired, specify it in a follow-up protocol change rather than treating this report as evidence that extra-field messages are rejected.
- **Not verified:** full real-editor theme fidelity and the real keyboard/screen-reader experience. Code review, native controls, automated tests and the narrow browser observation support these scenarios, but do not replace those manual checks. Complete a real VS Code keyboard/assistive-technology/theme pass when assessing the live experience.
- Live-model quality, language consistency, cost and real-service token expiry remain unmeasured as stated above; they are not claimed by the fake-provider test results.

Final assessment: no critical issues found in the checks that ran; one warning to retain. Full real-editor theme and assistive-technology behavior are not verified. Verification is advisory; archival follows the completed artifact/task checks and the user's explicit request.

### Post-merge commands and archival

- `pnpm run compile`: passed after syncing merged `develop`.
- `pnpm test`: passed after syncing merged `develop`, with the same suite totals and opt-in skips recorded above.
- `openspec validate add-next-prompt-suggestions --strict`: passed before archival.
- Synced all four delta specs into main specs: 16 added requirements and 42 scenarios. Existing main-spec titles, purposes and unrelated requirements were preserved; the new capability uses its authored Purpose.
- `openspec validate --specs --strict`: 31 specifications passed after sync.
- Archive destination: `openspec/changes/archive/2026-12-12-add-next-prompt-suggestions/` (schema: `spec-driven`).
- `openspec validate --strict --all`: 31 specifications passed after archival; `openspec list --json` reports no active changes.

## Real VS Code follow-up — 2026-12-13

This follow-up supersedes the earlier keyboard/theme limitations only for the observations listed here. It does not establish a completed screen-reader spoken-output pass.

### Setup and reproduction

- macOS, Visual Studio Code `1.150.0`, Extension Development Host running the merged extension source (`0.12.0`) after a successful `pnpm run compile`. The normally installed `0.11.6` extension predates this feature and was not used for this verification.
- Separate temporary user-data and extensions directories; `editor.accessibilitySupport: "on"`, `mittrCoder.suggestions.enabled: true`, and `mittrCoder.history.enabled: false`.
- A temporary loopback OpenAI-compatible SSE provider at `http://127.0.0.1:18741/v1`, model `ui-verification-fixture`, supplied a deterministic main reply and three suggestions through the actual extension/provider pipeline. No external model service or account was used. The provider fixture and isolated profile were outside the repository.
- Suggestions: `Run the tests and explain the results`, `ช่วยอธิบายขั้นตอนถัดไปและวิธีตรวจสอบผลการทดสอบให้ละเอียด`, and `Review the change for accessibility`.
- Cua Driver `0.71.1` delivered foreground keyboard input and captured the real window's macOS accessibility tree and screenshots. This was agent-operated real-editor UI verification, not a human listening session or the earlier fake-VS-Code browser fixture.

To reproduce: compile the extension, launch VS Code with `--extensionDevelopmentPath=<repository>/apps/extension` and isolated `--user-data-dir` / `--extensions-dir`, configure a provider and the settings above, then run `mittr-coder.openChat`. Complete a turn, navigate suggestions with Tab/Shift+Tab, activate them with Enter/Space, and inspect the composer before sending. Repeat with Dark Modern, Light Modern and Default High Contrast. The deterministic provider used here was a temporary test helper, not a checked-in reproduction harness; a replacement must support both the main streaming reply and the separate suggestion request.

### Observed results

| Check | Result and evidence |
| --- | --- |
| Keyboard traversal | Tab and Shift+Tab reached suggestion controls, including dismissal, in the real webview. Forward traversal was also exercised under Light Modern. |
| Enter selection | Enter inserted `Review the change for accessibility` into the composer. Typing ` edited` continued in the focused composer, confirming the selected prompt remained editable. See the editable-insertion screenshot below. |
| Space selection | Space activated the Thai suggestion after keyboard navigation and populated the composer. No automatic send was observed for either selection method. |
| Keyboard dismissal | Tab followed by Space activated dismissal; the subsequent filtered accessibility tree no longer contained the suggestion group/buttons. |
| Accessibility semantics | The macOS tree exposed `AXGroup (Suggested next prompts)`, three individually named `AXButton` controls containing the suggestion text, and `AXButton (Dismiss suggestions)`. This verifies exposed names/roles, not what a screen reader actually speaks. |
| Dark Modern | Suggestions were visible in the actual editor theme. See the Dark Modern screenshot. |
| Light Modern | Suggestions remained visible; the long Thai label wrapped inside its button. See the Light Modern screenshot. |
| Default High Contrast | Suggestions and wrapped Thai text remained visible, with a visible keyboard-focus outline. See the High Contrast screenshot. |

Theme findings are qualitative screenshot observations at the captured window size. They do not claim measured contrast ratios, all zoom levels, all viewport sizes, or every VS Code theme.

### Evidence

Screenshots are retained in this repository so the observations do not depend on temporary local paths:

- [Dark Modern](assets/next-prompt-suggestions/vscode-suggestions-dark.png)
- [Editable insertion after Enter](assets/next-prompt-suggestions/vscode-keyboard-enter.png)
- [Light Modern](assets/next-prompt-suggestions/vscode-suggestions-light.png)
- [Default High Contrast](assets/next-prompt-suggestions/vscode-suggestions-hc.png)

### Incomplete checks and limits

- **Actual VoiceOver announcements: not verified.** Attempting to launch VoiceOver and read its `last phrase` via AppleScript ended with `AppleEvent timed out (-1712)`. No successful spoken-output capture or listening result is available. Announcement order, Thai pronunciation, suggestion-arrival announcements and VoiceOver-specific interaction remain open; accessibility-tree success must not be reported as a screen-reader pass.
- **Additional existing-draft UI check: inconclusive.** A later input sequence could not locate the Message textarea in the accessibility tree, so its attempted draft assertion is not counted as a pass or a product failure. Existing automated draft-protection coverage remains the evidence for that case.
- Live-model quality, language consistency, token cost and real Mittr service token expiry remain unmeasured. A deterministic local provider cannot establish these properties.

Follow-up assessment: keyboard selection/editing/dismissal and qualitative dark/light/high-contrast rendering were observed in real VS Code. Accessible control names and roles were observed through macOS accessibility APIs. A complete screen-reader experience still requires a successful VoiceOver session and spoken-output verification.

## Evidence capture for the next real-editor run

This is the capture plan for the next test run, not additional evidence for the 2026-12-13 observations. Retain both keyboard actions and accessibility-tree checkpoints so a reviewer can follow the interaction sequence without inferring it from screenshots.

### Evidence bundle

Store the reviewed evidence under `docs/verification/assets/next-prompt-suggestions/<run-id>/`, using a date plus a short unique suffix for `<run-id>`:

- `README.md`: timestamp with timezone, OS/VS Code/extension and driver versions, extension source commit, theme, window size, accessibility settings, provider/fixture identity, exact fixture suggestions, initial composer state, and the commands used to collect evidence.
- `keyboard.jsonl`: one JSON object per action, in execution order. Include a sequence number, timestamp with timezone, exact key/modifiers or typed fixture text, theme, intended target, observed focus before/after (or `unknown`), driver result, before/after checkpoint paths, observed outcome, and `pass`, `fail`, or `inconclusive`. A successful input-delivery result alone is not a pass.
- `ax-<checkpoint>.txt`: raw accessibility-tree snapshots before navigation and after each keyboard action. Record capture time and the query/depth/element limits used. Include the suggestion group, every suggestion and dismissal button, composer value, and Send state when exposed. Record focus separately if the tree does not expose it; do not infer focus solely from element order. Mark truncated or missing state explicitly and capture a wider snapshot when needed.
- `screen-<checkpoint>.png`: screenshots tied to the same checkpoint identifiers for selected draft values, keyboard-focus styling and theme rendering. Reference all retained files from the run's `README.md`.

Keep driver responses alongside the normalized log when they contain useful delivery/error details. Snapshot-bound element tokens are historical identifiers only; collect a fresh snapshot before using a token for a subsequent action. Use deterministic non-sensitive prompts, review the bundle for credentials or unrelated workspace content before adding it, and record any redactions without silently changing observed results.

### Required interaction checkpoints

#### Recorder setup

Use the interactive [capture script](../../scripts/capture-suggestions-evidence.py) with Python 3 and Cua Driver installed and permitted to inspect/control the isolated Extension Development Host. Start with the composer focused and suggestions present. Identify its exact PID and window ID using `cua-driver call list_windows '{}'`; do not target another editor window.

Create a metadata JSON file outside the repository with the following keys (replace example values with the actual environment):

```json
{
  "theme": "Dark Modern",
  "vscode_version": "1.150.0",
  "extension_version": "0.12.0",
  "source_commit": "REPLACE_WITH_TESTED_COMMIT",
  "window_size": "1366x911",
  "accessibility_settings": {"editor.accessibilitySupport": "on"},
  "provider": "deterministic loopback fixture; include request-log path",
  "suggestions": ["Run the tests and explain the results", "ช่วยตรวจสอบผล", "Review the change for accessibility"],
  "initial_composer": "empty"
}
```

From the repository root, run the recorder in a terminal, replacing PID, window ID and paths:

```sh
python3 scripts/capture-suggestions-evidence.py --pid 123 --window-id 456 --metadata /absolute/path/metadata.json --output /absolute/path/2026-12-13-keyboard-01
```

The output directory must not exist. Capture outside the repository first, review it, then copy the bundle into the evidence directory above. The recorder does not launch VS Code, change themes, generate suggestions or start a provider; prepare these using the setup described earlier.

Recorder commands are `key tab`, `key tab shift`, `key return`, `key space`, `type <fixture text>`, `capture`, `theme <actual theme name>` and `quit`. Each key/type command captures a full bounded tree and screenshot before and after one action, retains raw driver JSON and asks for observed focus, main-request counts, outcome and result. Check the checkpoint files before entering observations. Return to the recorder terminal to answer prompts; it foregrounds the target window for input. Avoid clicking the composer or other controls while moving between applications, since that changes keyboard focus. Any external interaction that changes the test state requires a new `capture` and an explanation in the run report.

Theme commands label subsequent evidence only: switch the real editor theme separately and confirm it in a capture. Unknown focus/counts stay `unknown`; default results are `inconclusive`. Missing/truncated snapshots, missing screenshots, unsuccessful delivery or blank outcomes prevent a `pass`. Capture uses `full_output: true` to walk menus rather than leaving them collapsed on macOS, with bounds of 2,000 nodes, depth 50 and a 10-second tree budget and no query filter. Headers retain the native `elements_complete` verdict and walk diagnostics; an exhausted budget queue does not override a false completeness verdict. If bounds are insufficient, retain the incomplete attempt and capture wider evidence separately before drawing conclusions. Do not treat the recorder as an automatic assertion of suggestion text, request isolation or VoiceOver speech.

On interruption, raw action/capture files may exist without a completed action entry: retain and reconcile them in the run report before accepting the bundle. `quit` releases the recorder's Cua authorization scope. The script does not start a server or watcher. Check the recorder itself with:

```sh
python3 scripts/capture-suggestions-evidence.test.py
```

These checks simulate driver responses to verify file linkage, Thai preservation, non-overwrite behavior and conservative failure classification; they are not real-editor test results.

#### Interaction sequence

1. Capture an empty composer after suggestions arrive, including the complete suggestion group and disabled Send state.
2. Log each Tab and Shift+Tab separately. Capture the observed focused control after each action, covering all suggestions, dismissal and the return to the composer. Preserve the actual order, including unexpected stops.
3. Activate an English suggestion with Enter. Capture the inserted composer value and Send state, then type a fixture suffix and capture the edited value. Confirm the transcript and provider request log show no additional main request until an explicit send. Record request counts before and after the action; an enabled Send button alone does not prove that nothing was sent.
4. Regenerate suggestions with an explicit test turn and repeat selection using Space on the Thai suggestion, retaining the full Thai composer value and the same no-automatic-send evidence.
5. Regenerate suggestions, navigate to dismissal and activate it with Space. Capture the group before and its absence after dismissal, plus the unchanged composer value.
6. Capture typing into the composer while suggestions are visible, then verify the bar disappears and the draft remains editable. Record an unavailable textarea or missing observation as inconclusive rather than passing the check.
7. Repeat navigation/focus checkpoints under Dark Modern, Light Modern and Default High Contrast. Put the theme on every action entry and screenshot reference to avoid mixing evidence between themes.

For a VoiceOver run, additionally retain the screen-reader version/settings and an actual spoken-output transcript or recording mapped to checkpoints. If spoken output cannot be captured or confirmed, report it as not verified even when the accessibility tree is correct.

### Review gate for the resulting report

Link each reported keyboard result to its action sequence and before/after checkpoints. Check that sequence numbers are continuous, referenced files exist, Thai text is preserved, and failures or missing observations are included. Keep planned checks separate from executed results, and report any unexecuted cases explicitly.

### Executed recorder smoke run: 2026-12-13

Ran the recorder against a real isolated VS Code Extension Development Host with the loopback fixture and Default High Contrast. The reviewed [evidence bundle](assets/next-prompt-suggestions/2026-12-13-keyboard-02/REVIEW.md) retains the keyboard log, AX snapshots, screenshots, raw driver responses, provider log and checksum manifest.

- **Linkage audit passed:** six continuous action entries, thirteen checkpoints (one initial plus before/after for each action), and no missing referenced AX, raw-response or screenshot files. Thai suggestion text is preserved. See the [machine-readable audit](assets/next-prompt-suggestions/2026-12-13-keyboard-02/linkage-audit.json).
- **Observed behavior:** Enter inserted `Review the change for accessibility`; subsequent typing changed it to `Review the change for accessibility edited`. The retained provider log has only the setup main request and its suggestion request; the recorded selection/editing did not trigger an additional request.
- **Incomplete AX coverage:** every capture reports `elements_complete: false`, despite `truncated: false` and the relevant controls being present. All six original test results remain `inconclusive`; complete-tree coverage is not claimed.
- This was a six-action recorder smoke run with post-capture observation review. Thai Space selection, dismissal activation, typing while suggestions are visible, complete traversal, other themes and VoiceOver speech remain unexecuted in this run. The bundle review describes the exact action/checkpoint mapping and limitations.

### Full-output rerun and completeness diagnosis

The [full-output rerun](assets/next-prompt-suggestions/2026-12-13-keyboard-full-03/REVIEW.md) repeated six actions against real VS Code with thirteen linked checkpoints and no missing references when it was captured. Only its `REVIEW.md` is retained in this repository; the raw captures, screenshots, probes and the README it mentions were left out to limit repository size (about 15MB), so the review's references to those files do not resolve here. Every capture returns `truncated: false` and `nodes_pending: 0`, but still `elements_complete: false`. Full output includes the previously collapsed menu rows; no completeness verdict was changed locally.

The installed macOS Cua Driver 0.71.1 [source](https://github.com/trycua/cua/blob/cua-driver-rs-v0.71.1/libs/cua-driver/rust/crates/platform-macos/src/tools/get_window_state.rs) assigns `elements_complete` a constant false. Larger depth/node/time bounds cannot fix that. Upstream [PR #8671](https://github.com/trycua/cua/pull/8671) was open when checked. True-completeness acceptance remains blocked on a driver with a verified implementation; this run does not claim that acceptance passed.

### Keyboard selection: superseding result (2026-12-13)

The keyboard-selection checks that the smoke run (`2026-12-13-keyboard-02`), the full-output rerun (`2026-12-13-keyboard-full-03`) and the PR #8671 run (`2026-12-13-keyboard-pr8671-04`) left `inconclusive` are now answered by the run recorded in [Suggestion keyboard selection in VS Code](suggestions-keyboard-focus.md), merged in #183. Its evidence directory is `assets/next-prompt-suggestions/2026-12-13-keyboard-focus-05/`.

Reviewed again for this document (all five `proof-*` raw states, the two focus screenshots, and `SHA256SUMS`):

- **Completeness:** all five raw states report `elements_complete: true` and `truncated: false`. Every file listed in `SHA256SUMS` matches.
- **Sequence observed (Default High Contrast, real VS Code):** empty composer with three suggestions and dismissal → Shift+Tab: Dismiss suggestions focused → Shift+Tab: the last suggestion focused → Enter: composer value is exactly `Review the change for accessibility` and the suggestion buttons are gone → typing ` edited`: composer value is `Review the change for accessibility edited`.
- **Focus evidence is visual:** the macOS accessibility tree in these captures exposes no focused flag, so focus after each Shift+Tab is established from the focus outline in `proof-dismiss.png` and `proof-suggestion.png`, not from the tree.
- **No automatic send:** `provider-final.log` has six requests, the last pair being the explicit `Verify keyboard selection` setup send and its suggestion request. No pre-selection counter snapshot was saved, so this supports, but is not an atomic before/after comparison of, the absence of a send. The integration test added in #183 asserts that selection and editing emit no `send` event.
- **Why the earlier runs were inconclusive, by run:**
  - `-02` and `-03`: their reviews show the composer did receive `Review the change for accessibility` and then `... edited`. Their normalized results stayed `inconclusive` because focus was recorded as `unknown`, outcomes were left pending review, and `elements_complete` was `false` with the installed driver. These runs were not failures.
  - `-04`: Return left the composer empty and typing produced only `edited`, so that sequence did not show selection.
  - The #183 run targets the Message textarea explicitly and uses foreground delivery for every action, and the sequence then behaves as specified. No product defect was reproduced, so the `-04` result is best read as an input-targeting problem in the harness. That is an inference; it does not isolate every cause, and the earlier bundles are kept unchanged.

Not covered by this run's recorded evidence: Thai Space selection, keyboard activation of dismissal, typing while suggestions are visible, the Dark Modern and Light Modern sequences, and VoiceOver spoken output. The earlier manual real-editor follow-up above did observe Space selection of the Thai suggestion, Tab then Space dismissal, and forward traversal under Light Modern, but without recorder-grade linked checkpoints. Retaining those under the recorder bundle layout described above is still open, and VoiceOver spoken output remains unverified.
