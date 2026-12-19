# Tasks

## 1. Protocol

- [x] 1.1 Add the host-to-webview message `fill_draft { id: number; text: string }`, the webview-to-host messages `draft_fill_result { id: number; applied: boolean }` and `pinned_remove { kind: 'selection' | 'problems' }`, and `kind?: 'pinned_selection' | 'problems'` on `ContextChip`
- [x] 1.2 Test: `parseWebviewMessage` accepts `draft_fill_result` and `pinned_remove` with exactly these fields and types; it refuses missing, extra and wrongly typed fields, a non-integer or negative `id`, and an unknown `kind`

## 2. Core: shared diagnostics selection

- [x] 2.1 Move the filtering, sorting, cutting and limit from `diagnostics-tool.ts` into an exported `selectDiagnostics(items, { path?, severity, fromLine?, toLine? })` with an overlap-by-line filter, and make the tool call it
- [x] 2.2 Test: the existing `get_diagnostics` tests pass unchanged; the line filter keeps items that start or end inside the range or span it, and drops items outside it; secret-looking paths are dropped; there are at most 50 items with errors first; messages are cut to 200 characters; info and hint items are dropped with `warning`

## 3. Host: quick actions

- [x] 3.1 Add `packages/host/src/quick-actions.ts`: the prompt table (`explain`, `fix`) with the exact spec sentences, and `formatProblems(items)` producing one line per problem and the "no errors or warnings" sentence when empty
- [x] 3.2 Extend `context.ts` so `composeMessage` takes a pinned selection and an optional problems block. Apply the priority pinned selection, then problems, then mentions within `CONTEXT_LIMIT`, mark cuts, and wrap the problems in a `kind="problems"` reference inside the same data preamble
- [x] 3.3 Add `ChatController.quickAction({ action, snapshot, problems? })`:
  - check with `offerContext`;
  - refuse while a reply is running or starting, or while something is pending;
  - post `fill_draft` with a new id;
  - on `draft_fill_result` with `applied: true` for the outstanding id only, pin and refresh state;
  - return the outcome or the reason;
  - never touch mode, provider, model, settings or pending requests
- [x] 3.4 Show the pinned chips instead of the live file and selection chips. Clear the pinned context after `send` composes the message, on `new_chat`, `history_open` and `pinned_remove` (selection removes both, problems removes only problems). Record it in the sent message's attachments
- [x] 3.5 Test with fakes (each a separate case):
  - Explain and Fix fill the exact prompts and pin the captured text;
  - Fix composes the problems block and Explain does not;
  - a later editor change does not alter what is sent;
  - refusals for untitled, non-file, `.env`, outside-workspace and binary documents, with the exact reasons;
  - refusals while running, starting and pending, which change no state and leave a pending approval untouched;
  - `applied: false`, a stale id and a repeated result pin nothing;
  - removing the selection chip removes both pinned chips and keeps the live chips hidden only while pinned;
  - removing the problems chip sends the selection alone;
  - pinned context is cleared after send, on New chat and on opening History;
  - the pinned selection, problems and a mention share the 20,000-character limit in that priority, with cuts marked;
  - instruction-like text in the selection or a problem message reaches the model only inside the reference block and approves nothing;
  - no provider call happens until the user sends

## 4. Extension

- [x] 4.1 In `package.json`:
  - add `mittr-coder.explainSelection` ("Mittr Code: Explain Selection") and `mittr-coder.fixSelection` ("Mittr Code: Fix Selection");
  - add the submenu `mittr.editorActions` ("Mittr Code") in `editor/context` (group `mittr@1`, `when: editorTextFocus && editorHasSelection`) holding both commands;
  - add `menus.commandPalette` entries for both (see 7.1 for the `when`);
  - add no keybindings and no `editor/title` entry
- [x] 4.2 Register both commands:
  - capture the snapshot from the invoking editor, using the URI argument when the menu passes one and the active editor otherwise, with the existing line rule;
  - read that document's diagnostics through `diagnosticsAdapter` for Fix;
  - focus the chat and call `quickAction`;
  - show a refusal with `showWarningMessage`
- [x] 4.3 Keep the newest unanswered `fill_draft` in the controller and post it again after the snapshot that answers the page's `ready`, so a chat opened (or reloaded) by the action receives it. The page applies an id at most once. A disposed controller settles it as refused, and nothing is pinned
- [x] 4.4 Manifest test:
  - both commands, the submenu and its `when` clauses exist exactly;
  - `editor/title` is still undefined;
  - there are no `keybindings`;
  - no other command gains a menu
- [x] 4.5 Extension-host test:
  - with a real document and selection, each command focuses the chat and fills the draft once;
  - on `.env` it shows the warning and fills nothing;
  - with no selection, the command is a no-op that shows nothing harmful;
  - the approval-focus tests stay green

## 5. Webview

- [x] 5.1 Handle `fill_draft` in `App.tsx` through the existing `insertDraft` path:
  - apply it only when the box is empty and enabled;
  - ignore ids not newer than the last one handled;
  - answer `draft_fill_result`;
  - keep the draft in `setState`
- [x] 5.2 Render pinned chips in the chip row (a pin icon plus "path lines a-b", and "Problems (n)"), removable with `pinned_remove`, with accessible names, at sidebar width and in the editor theme
- [x] 5.3 Test:
  - a fill into an empty box sets the text, focuses the box with the caret at the end, and answers `applied: true`;
  - a box with text or a box that is off answers `applied: false` and changes nothing;
  - a duplicate or older id is ignored;
  - the draft survives hide and show;
  - a fill never sends;
  - a fill while an approval waits does not move the approval's focus;
  - pinned chips render as plain text, can be removed with the keyboard, and wrap at narrow width

## 6. Documentation and verification

- [x] 6.1 Update `apps/extension/README.md` (the two commands, where they appear, that nothing is sent until the user sends, what Fix attaches), `apps/extension/CHANGELOG.md` under Unreleased, and replace the "Later phases add commands" line in `docs/architecture.md` §3.4
- [x] 6.2 Write a manual acceptance checklist in `docs/verification/editor-quick-actions.md`. For VS Code Stable, Insiders and Antigravity on macOS, check:
  - the submenu appears only with a selection;
  - Explain and Fix fill the prompt and the pinned chip;
  - Fix lists a real TypeScript error;
  - a `.env` selection is refused;
  - an action during a waiting approval changes nothing;
  - send and reply work;
  - the chips clear after sending.

  Record per editor what was and was not run
- [x] 6.3 Run `pnpm run compile`, `pnpm test`, `pnpm run ci:local` and `openspec validate add-editor-quick-actions --strict`

## 7. Command Palette condition (found in real-editor acceptance)

Acceptance step 1 on VS Code Stable 1.151.0 showed that with `editorTextFocus && editorHasSelection` neither command appears in the Command Palette while text is selected, because the palette's input holds keyboard focus. See design D1.

- [x] 7.1 In `apps/extension/package.json`, set `when` of both `menus.commandPalette` entries to `editorHasSelection`. Leave the `editor/context` submenu on `editorTextFocus && editorHasSelection`
- [x] 7.2 In `apps/extension/src/test/quick-actions.test.ts`, use separate expected clauses: `editorTextFocus && editorHasSelection` for the submenu and `editorHasSelection` for the palette, and assert that no palette `when` mentions `editorTextFocus`
- [x] 7.3 Update the text that says the palette uses the same condition: `docs/architecture.md` (§3.4 editor quick actions), `docs/verification/editor-quick-actions.md` (step 1 and the notes), and `apps/extension/CHANGELOG.md` if it claims more than "shown only while text is selected"
- [x] 7.4 Run `pnpm run compile`, `pnpm test`, `pnpm run ci:local` and `openspec validate add-editor-quick-actions --strict`
- [x] 7.5 Build the VSIX of the implementation PR's head and repeat acceptance step 1 in a real editor. Record only what is seen: the palette lists both commands with a selection and neither without one, and running one from the palette fills the draft and pins the chip without sending
