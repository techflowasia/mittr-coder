## 1. Protocol

- [x] 1.1 Add `ModeId` (`code`, `architect`, `debug`), `PanelState.mode`, and the `set_mode` message with strict parsing (unknown mode and extra fields rejected or dropped)
- [x] 1.2 Tests: parsing accepts each mode, rejects an unknown or non-string mode

## 2. Extension: modes and enforcement

- [x] 2.1 Add `modes.ts`: the mode table (allowed tool names), `filterTools(registry, mode)`, and the per-mode system prompt built from sections
- [x] 2.2 Controller: hold `mode` (default Code), handle `set_mode` only while not running and only for known modes, offer the filtered registry, use the mode's prompt, reset to Code on New chat, include it in `PanelState`
- [x] 2.3 Tests: the table names only real tools; each mode offers exactly its tools; a call to a disallowed tool fails as unknown without asking and without running (edit and command in Architect, edit in Debug); Debug command still asks; auto-approve does not widen Architect; the prompt names every offered tool and no other and states the mode; `set_mode` ignored while running and for an unknown mode; change keeps the history; New chat resets
- [x] 2.4 Update the agent-config prompt tests for the sectioned prompt

## 3. History

- [x] 3.1 Save the optional `mode` with the conversation (version unchanged); `parseConversation` accepts a missing or unknown mode as Code
- [x] 3.2 Opening a conversation restores its mode
- [x] 3.3 Tests: round trip of each mode; an older file without a mode opens in Code; an unknown value opens in Code

## 4. Webview

- [x] 4.1 Mode picker next to the provider and model pickers: labelled, keyboard usable, disabled while running, sends `set_mode`
- [x] 4.2 Tests: shows the current mode, sends the message on change, disabled while running; styles test for the control

## 5. Live checks, docs and manual check

- [x] 5.1 Live tests for both providers: after a turn that used an edit tool in Code, switch to Architect and send another message; the provider accepts the history and the model answers without an edit tool (resolves D7)
- [x] 5.2 Update `docs/architecture.md` (modes, Phase 3 status), the extension README (modes, what each can do) and CHANGELOG (Unreleased)
- [x] 5.3 Run `pnpm run check-types`, `pnpm run lint`, `pnpm test` from the repo root and verify all pass; `openspec validate add-modes --strict`
- [x] 5.4 Manual check in the Extension Development Host with the window targeted exactly (relative clicks, window-only screenshots, the chat box confirmed to take input; if the window takes no input, say so and do not claim the check): pick each mode, see the picker locked while a reply runs, ask for an edit in Architect and see no approval card, ask for a command in Debug and see the approval card; record what was seen and what was not in the PR description (Seen: the picker with its hint for each mode; in Architect an edit request showed an Unknown tool card with no approval and the file unchanged, and the request log showed only Architect's five tools; in Debug a command asked with the exact command and folder, the picker was dimmed while it waited, and Reject ended it as Declined. Not seen by eye: the picker locked during a running reply other than the approval wait, and the mode restored from History (covered by tests only).)
