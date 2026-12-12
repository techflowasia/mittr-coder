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
- A human end-to-end click-through of suggestions in a real VS Code window, and real Mittr service token expiry. Automated extension-host tests and fake HTTP cover the wiring, not those live experiences.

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
