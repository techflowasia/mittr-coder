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

OpenSpec verification/archive remain after the implementation PR merges, following the repository spec-first workflow.
