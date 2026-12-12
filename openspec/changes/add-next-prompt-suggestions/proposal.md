# Proposal

## Why

After every reply the user has to decide what to type next, and often the next step is predictable: run the tests, explain a change, fix what just failed. Typing it again each time is slow, and some users do not know what to ask. Other coding assistants show a guess at the next prompt. Mittr Coder can do the same with the model the user already chose, without a new service, a new key or a new destination for their text, as long as the user can see the guess, edit it, and send it only when they decide to.

## What Changes

- After a reply that completed normally, the host asks the same provider and model as the chat for up to three short prompts the user might type next. They are shown as buttons above the message box.
- Pressing a button puts its text in the message box and focuses it. The text can be edited. Nothing is sent until the user sends it. A suggestion never approves anything, never sends a message, and never chooses a skill, a mention or a mode.
- The feature is off by default. A new user-level setting `mittrCoder.suggestions.enabled` turns it on, from the Settings page (Behavior group). It is not readable from a workspace, so a workspace cannot turn it on.
- Each suggestion costs one extra request to the model. The Settings page says so, and says that the latest message and the latest reply are sent to the same provider as the chat.
- The request carries only the user's latest message (cut to 2,000 characters) and the assistant's latest reply (cut to 6,000 characters). No tool results, no history, no file text. It is skipped after a reply that read a secret-looking file.
- A failed, empty, malformed or late result shows nothing and says nothing. The chat is never blocked and never shows an error for this.
- Suggestions go away when the user starts typing, sends a message, starts a new chat, changes provider or model, opens History or Settings, or when something is waiting for an answer.
- Suggestion text is untrusted: it is shown as plain text, stripped of control and direction characters, and limited in length.

Out of scope:

- The terminal host, `mittr serve` and the browser page. They receive the same state but show nothing, and the setting is off by default.
- Ghost text inside the message box, choosing several suggestions and merging them, scoring or ranking, and reducing how often suggestions appear when they go unused.
- A separate cheaper model, Jev, or any provider other than the one the chat uses.
- Fixed rule-based suggestions that need no model request.
- Sending a suggestion with one click, or any change to approval, auto-approve, mode or skill rules.

Roadmap phase: after Phase 5, editor-facing work that is not part of a numbered phase, in the same group as `add-skill-loading`, `add-mittr-sign-in` and `settings-page`. It touches the protocol (Phase 1), the host controller and settings (Phase 3 and the Settings page), and the chat UI.

## Capabilities

### New Capabilities
- `next-prompt-suggestions`: when suggestions are requested and skipped, what is sent, how the result is cleaned and shown, how it is used and cleared, and what it can never do.

### Modified Capabilities
- `settings-page`: a new setting, `suggestions.enabled`, in the Behavior group, user level only.
- `chat-panel`: a suggestion bar above the message box, and a way to put text into the message box without sending it.
- `llm-providers`: the "where data is sent" report also covers the suggestion request, which goes to the same endpoint as the chat.

## Impact

- `packages/protocol/src/index.ts`: `suggestions?: string[]` in `PanelState`; `suggestions.enabled` in `SETTING_KEYS` and `SettingsValues`; tests for the parser and key list.
- `packages/host`: new `suggest.ts` (build the request, clean the result), `controller.ts` (start after a completed turn, cancel and clear), `settings-rules.ts` (the new key, its label, no confirmation), shared control-character cleaning with `skills.ts`, fakes and tests.
- `apps/extension`: register `mittrCoder.suggestions.enabled` in `package.json` with application scope, wire the key in `vscode-adapters.ts`, README and CHANGELOG.
- `apps/webview-ui`: a `SuggestionBar` component, a prop on `Composer` to insert text, `SettingsPage.tsx` row, tests.
- `docs/architecture.md`: a short note on suggestions and their safeguards.
- Security and privacy: the latest user message and the latest reply are sent in one extra request to the provider the user already chose. Safeguards: off by default, user-level only, the cut lengths above, no tool results, skipped after a secret-file read, output treated as untrusted text and never sent automatically.
- Cost: one extra request per completed reply while the setting is on. For the `mittr` provider this counts against the account's allowance.
