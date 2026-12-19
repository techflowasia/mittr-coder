# Proposal

## Why

To ask about code today, the user selects it, opens the Mittr chat, checks that the selection chip is there, and types the question. The two most common questions, "what does this do?" and "fix this", are typed again every time, and the chip can be lost when focus moves. Other editor assistants offer these as editor commands. `docs/architecture.md` (§3.4) already lists "commands such as explain/fix/refactor selection" as later work.

## What Changes

- Two new commands, **Mittr Code: Explain Selection** and **Mittr Code: Fix Selection**, offered in a **Mittr Code** submenu of the editor's right-click menu and in the Command Palette. Both appear only when the editor has a non-empty selection.
- Running a command:
  - captures the selection at that moment;
  - opens and focuses the chat;
  - attaches the captured selection as a **pinned selection chip** that stays the same if the editor selection later changes;
  - puts a short, editable prompt in the message box.

  **Nothing is sent.** The user reviews, edits, and sends.
- **Fix** also captures the editor's errors and warnings that overlap the selected lines. It attaches them as one more labeled reference block, with the same filtering and limits as the `get_diagnostics` tool (no secret-looking files, at most 50 items, messages cut to 200 characters).
- The existing context rules apply unchanged:
  - Untitled, non-file, secret-looking, outside-workspace and binary documents are refused, with the same reason shown in the editor.
  - Everything attached shares the 20,000-character limit.
  - Attached text is data, not instructions.
- A quick action never sends, approves, changes mode, provider or model, or turns on auto-approve. While a reply is running or the assistant is waiting for an answer, it changes nothing and says so.
- The user's own unsent text is never overwritten.

Out of scope:

- Other actions: Refactor, Add tests, Add comments, and free-form "Ask about selection". The mechanism is shared, so they can be added later with a new prompt and command.
- Lightbulb (Code Action) entries on problems, CodeLens, keybindings, and editor title-bar buttons.
- Sending immediately, a setting to send immediately, and running without a selection (for example on the current line or the whole file).
- Translated prompt text. The prompt is a fixed English sentence that the user can edit.
- The terminal host, `mittr serve` and the browser page: there is no editor there. They ignore the new message.
- Any change to approval, auto-approve, modes, providers, or the reference/limit rules.

Roadmap phase: after Phase 5. This is editor-facing work that is not part of a numbered phase, in the same group as `settings-page` and `add-next-prompt-suggestions`. It fulfills the "Later phases add commands such as explain/fix/refactor selection" note in `docs/architecture.md` §3.4.

## Capabilities

### New Capabilities
- `editor-quick-actions`: which commands exist and where they appear, what is captured, what the chat shows, what Fix adds, when an action is refused, and what it can never do.

### Modified Capabilities
- `chat-panel`: the host can put text into an empty message box without sending it, delivered once the page is ready.
- `editor-context`: a pinned selection chip from a quick action, how it relates to the live file and selection chips, and when it is cleared.

## Impact

- `packages/protocol`:
  - a host-to-webview `fill_draft` message (`{ id, text }`);
  - `ContextChip` kinds for a pinned selection and for problems, and a `remove_pinned` (or equivalent) webview message;
  - parser and type tests.
- `packages/host`:
  - `quick-actions.ts`: the prompt table, the capture and validation through the existing `offerContext`, and diagnostics selection by range;
  - `controller.ts`: holding, showing, sending and clearing the pinned context, and the busy and refused outcomes;
  - `context.ts`: composing the pinned selection and the problems block within `CONTEXT_LIMIT`;
  - fakes and tests.
- `apps/extension`:
  - `package.json`: the two commands, the `mittr.editorActions` submenu in `editor/context`, and `commandPalette` `when` clauses;
  - `extension.ts` and `chat-view.ts`: register the commands, capture with columns, read diagnostics through the existing adapter, focus, and queue the draft until the page is ready;
  - manifest and command tests; README and CHANGELOG.
- `apps/webview-ui`: handle `fill_draft` through the existing `insertDraft` path in `Composer`, show the pinned chips, and add tests.
- `docs/architecture.md`: replace the "Later phases" line with a short description.
- Security and privacy:
  - No new data leaves the machine until the user sends. When they do, it is the same kind of reference material that the selection chip already sends, plus diagnostic messages that the `get_diagnostics` tool can already return.
  - No new setting, no new destination, and no new permission.
