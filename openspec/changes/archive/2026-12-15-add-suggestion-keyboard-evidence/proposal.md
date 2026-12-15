# Proposal

## Why

The next-prompt suggestions are archived and merged, but the verification record (`docs/verification/next-prompt-suggestions.md`, `docs/verification/suggestions-keyboard-focus.md`) still lists keyboard and assistive-technology checks as not covered by linked evidence. The one recorder-grade run (`2026-12-13-keyboard-focus-05`) proves a single path: Shift+Tab to the last suggestion, Enter to insert it, typing to edit it, in Default High Contrast. Several paths were seen once by hand, with no linked checkpoints, and VoiceOver was never captured: the attempt ended with `AppleEvent timed out (-1712)`. Until these are recorded, the record cannot honestly say that a keyboard or screen-reader user can use the bar, and it is cheap to fix now while the recorder script, the isolated driver build and the fixture are fresh.

## What Changes

Collect and review evidence, in real VS Code, for the five paths the record still lists as open, using the recorder bundle layout already described in `docs/verification/next-prompt-suggestions.md`:

1. **Thai suggestion with Space.** Select the Thai suggestion with Space after keyboard navigation. Keep the full Thai text in the composer value and show that nothing is sent.
2. **Dismissal with the keyboard.** Reach the dismiss button with Tab or Shift+Tab and activate it with Space (and with Enter). Show the suggestion group before, its absence after, and the composer value unchanged.
3. **Typing while suggestions are visible.** Type into the composer while the bar is shown. Show that the bar goes away, the draft stays editable and the typed text is kept.
4. **Dark Modern and Light Modern.** Repeat the keyboard sequence (traverse, select, edit, dismiss) under each theme, with the theme on every log entry and screenshot, as Default High Contrast already has for the select-and-edit path.
5. **VoiceOver.** Run a real VoiceOver session and keep the spoken output (a transcript or a recording), mapped to checkpoints: how the suggestion group, each suggestion and the dismiss button are announced, whether a Thai suggestion is read, and what is said when suggestions arrive. If spoken output cannot be captured, the result is recorded as **not verified**, with the failure, and the record is not upgraded.

Alongside the evidence:

- Each run keeps its own bundle under `docs/verification/assets/next-prompt-suggestions/<run-id>/` with a README, a keyboard log, accessibility snapshots, screenshots, raw driver responses, the provider log and a checksum manifest, and a short review that links results to checkpoints.
- A completeness verdict is only claimed from a driver response that reports `elements_complete: true`. The driver installed on the machine reports it as always false, so runs that need that verdict use the isolated PR #8671 build described in `docs/verification/cua-pr8671-build.md`. Runs on the installed driver keep their results `inconclusive` for that reason and say so.
- `docs/verification/next-prompt-suggestions.md` and `docs/verification/suggestions-keyboard-focus.md` are updated so that each of the five paths is either **verified** (linked to a bundle) or **not verified** (with the reason), and the earlier "not covered" lines are replaced, not left standing next to the new result.
- If a run shows a product defect, it is recorded as a finding with its evidence and fixed in a separate change. This change does not touch product code.
- Small fixes to `scripts/capture-suggestions-evidence.py` are allowed only where a run shows the recorder itself misleads (for example, a wrong linkage check), with its tests.

No capability changes: no requirement in `openspec/specs/` is added or modified, so the change sets `skip_specs: true` in `.openspec.yaml`. The behavior under test is already specified by `next-prompt-suggestions` and `chat-panel`.

Out of scope:

- Any change to the extension, the webview, the protocol or the host. A defect that a run finds is reported and handled in its own change.
- Live-model quality, language consistency, token cost and real Mittr service token expiry. The fixture is a local deterministic provider and cannot measure them.
- Measured contrast ratios, other zoom levels and viewport sizes, and themes other than Dark Modern, Light Modern and Default High Contrast.
- Screen readers other than VoiceOver, and operating systems other than macOS (NVDA, JAWS, Orca, Narrator).
- Other hosts: the terminal, `mittr serve` and the browser page.
- Automating these checks in `ci:local`. They need a real editor window, accessibility permissions and a person at the machine, so they stay manual evidence runs.
- Re-running Default High Contrast select-and-edit, already covered by `keyboard-focus-05`, except as needed to keep a run self-contained.
- Replacing or upgrading the installed Cua Driver.

Roadmap phase: after Phase 5, editor-facing work that is not part of a numbered phase, in the same group as `add-next-prompt-suggestions`, `add-skill-loading` and `settings-page`. This change is verification of that work, not new product behavior.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
None. This change declares `skip_specs: true`.

## Impact

- `docs/verification/next-prompt-suggestions.md` and `docs/verification/suggestions-keyboard-focus.md`: results for the five paths, and the removal of the matching "not covered" lines.
- `docs/verification/assets/next-prompt-suggestions/<run-id>/`: new evidence bundles. Screenshots and raw driver responses are large (about 10MB for a nine-checkpoint run), so runs keep only what the review links to, as the previous evidence pass did, and say what was left out.
- `scripts/capture-suggestions-evidence.py` and its test: only if a run shows the recorder is wrong.
- `docs/verification/cua-pr8671-build.md`: only if the isolated driver build changes.
- No change to `apps/`, `packages/`, `openspec/specs/` or `docs/architecture.md`.
- Needs a person at the machine: macOS Accessibility and Screen Recording permissions for the driver, a free desktop with no other window over the test window (an earlier run was stopped for that reason), VS Code with the extension built from `develop`, and VoiceOver enabled for the fifth path.
- Privacy and safety: runs use the local loopback fixture and non-sensitive prompts. Each bundle is reviewed for credentials and unrelated workspace content before it is added, and redactions are recorded rather than made silently.
