# Design

## Context

- **Editor context today.** The chat attaches editor context through `EditorTracker.current()` (`apps/extension/src/vscode-adapters.ts`). The snapshot is read again at state time and at send time, so the selection chip follows the live editor.
- **Context rules.** They live in `packages/host/src/context.ts`:
  - `offerContext` refuses untitled, non-file, secret-looking, outside-workspace and binary documents.
  - `CONTEXT_LIMIT` is 20,000 characters across all attachments.
  - `composeMessage` wraps attachments as labeled `<reference>` blocks.
- **Filling the message box.** The webview can already fill the box without sending, through `Composer`'s `insertDraft` prop, which suggestions use. The host has no way to ask for it.
- **Focus.** `ChatViewProvider.focus()` focuses the view and posts `focus_chat` when the page is ready.
- **Diagnostics.** They are read only through `diagnosticsAdapter`. The `get_diagnostics` tool (core) applies the filtering: no secret files, 50 items, messages cut to 200 characters, errors first.
- **Constraints.** `packages/core`, `protocol` and `host` must not import `vscode`. File content is untrusted. Nothing may approve an action.

## Goals / Non-Goals

Goals:
- Two editor commands that prepare, but never send, a message about the selection.
- The captured selection is what gets sent, even if the editor changes afterwards.
- No regression in the approval focus, the draft, or the context rules.

Non-goals: see the proposal's out-of-scope list.

## Decisions

### D1. Where the actions appear
- **Options:**
  - (a) A right-click submenu plus the Command Palette.
  - (b) Also a lightbulb Code Action on problems.
  - (c) Also a keybinding.
  - (d) A CodeLens.
- **Chosen:** (a), chosen by the maintainer.
- **Why:**
  - (b) needs a `CodeActionProvider` that runs on every cursor move.
  - (c) risks clashes with editor and other-extension shortcuts.
  - (d) clutters every file.
  - All three can be added later on top of the same commands.
- **Manifest:**
  - A submenu `mittr.editorActions` labeled "Mittr Code" in `editor/context`, group `mittr@1`, with `when: editorTextFocus && editorHasSelection`.
  - `when: editorHasSelection` on each command in `menus.commandPalette`, without `editorTextFocus`. Opening the Command Palette moves keyboard focus into its input, so `editorTextFocus` is false there and would hide both commands. This was found in acceptance on VS Code Stable 1.151.0: with `editorTextFocus && editorHasSelection` neither command was listed while text was selected; with `editorHasSelection` alone both were listed with a selection and neither without one. The right-click menu keeps `editorTextFocus && editorHasSelection`, because the menu is only opened from the editor.
  - No `keybindings` and no `editor/title` entry. The existing test that `editor/title` is undefined stays.

### D2. Fill a draft or send immediately
- **Options:**
  - (a) Fill an editable draft.
  - (b) Send immediately.
  - (c) A user setting.
- **Chosen:** (a), chosen by the maintainer.
- **Why:**
  - It matches the suggestion rule ("only fills the message box").
  - It lets the user see what is attached before anything leaves the machine.
  - It avoids spending a request on a misclick.

### D3. Which actions ship first
- **Chosen:** Explain and Fix, chosen by the maintainer.
- **Not now:** Refactor, Add tests, Add comments and Ask.
- **How they are added later:** the prompts are a table in `packages/host/src/quick-actions.ts` keyed by an action id (`explain` | `fix`). Adding one later means a table row, a command and a manifest entry.

### D4. What Fix attaches
- **Options:**
  - (a) Attach the errors and warnings that overlap the selection.
  - (b) Attach nothing and let the model call `get_diagnostics`.
- **Chosen:** (a), chosen by the maintainer.
- **Range:** a problem is kept when its range overlaps the selected lines (1-based, inclusive). This uses the same end-line rule as the selection chip, where a selection ending at column 0 drops its last line.
- **Severity:** only errors and warnings are kept, as in `get_diagnostics`' default.
- **Reuse:** to apply exactly the same rules, the item filtering and cutting in `diagnostics-tool.ts` move to an exported core function, `selectDiagnostics(items, { path, severity, fromLine, toLine })`. The tool and the quick action both call it. The tool's behavior and its tests stay unchanged.
- **Rendering:** the block is a plain list, one problem per line: `line:column severity [source code] message`. It is wrapped in a `<reference kind="problems" path=… lines=…>` block inside the same "data, not instructions" preamble. When nothing is found, it says "The editor reported no errors or warnings for these lines."

### D5. Capture once, pin in the host
- **Options:**
  - (a) Capture the selection in the extension when the command runs, and pin it in the controller.
  - (b) Rely on the live selection chip.
- **Chosen:** (a).
- **Why not (b):** focusing the chat leaves the editor selection in place, but switching files or clicking moves it, and the live chip would follow. That would make the command depend on timing.
- **Capture:** the extension builds an `EditorSnapshot` from the editor that ran the command. It passes the command's own `TextEditor` (the menu passes the URI; the palette uses the active editor), not the tracker's last editor. It also reads the diagnostics for that document.
- **Controller:** `ChatController.quickAction({ action, snapshot, problems? })` validates with `offerContext`. A refusal returns `{ ok: false, reason }`, and the extension shows it with `window.showWarningMessage`.

### D6. The fill is confirmed by the page
- **Problem:** the host does not know the draft text, because it lives in the webview. The fill must not overwrite the user's text, and the pinned chip must not appear without the prompt.
- **Options:**
  - (a) A round trip: the host sends `fill_draft {id, text}`. The page applies it only if the box is empty and enabled, and answers `draft_fill_result {id, applied}`. The controller pins the context only when `applied` is true.
  - (b) Mirror the draft into host state on every keystroke.
  - (c) Pin first and unpin on refusal.
- **Chosen:** (a).
- **Why not (b) or (c):** (b) adds traffic and a race on every keystroke. (c) briefly shows a chip that may vanish.
- **Ids:** they are increasing numbers. The page ignores an id that is not newer than the last one it handled, and the controller ignores a result for any id other than its single outstanding one. A result that never comes (the view is disposed) leaves nothing pinned.
- **Busy check:** the controller first refuses when a reply is running or starting, or when `PanelState.pending` is set. The page's "box is off" check is a second guard.
- **Page not loaded:** the controller keeps the latest unanswered fill and posts it again right after the snapshot that answers the page's `ready`. That covers a chat the action itself opened and a page that reloads. Only one is kept, so the newest action wins, and the page applies an id at most once.
- **Fill result:** a refused fill returns a reason to the extension ("The message box is not empty." or "Answer the waiting request first."), which shows it.

### D7. How pinned context relates to the live chips
- **Options:**
  - (a) While something is pinned, hide the live file and selection chips.
  - (b) Show both.
- **Chosen:** (a).
- **Why:** with both, the same file could be sent twice, and the user could not tell which range is meant.
- **Protocol:** `ContextChip` gains `kind: 'pinned_selection' | 'problems'`. A new webview message `pinned_remove {kind}` removes one: removing the selection removes both, and removing the problems removes only that block. Mentions are unaffected and share the limit.
- **Clearing:** pinned context is cleared after `send` composes it, on `new_chat`, on `history_open`, and on `pinned_remove`. The sent message records it as `SentAttachment`s, as the selection chip does today, so History shows it.
- **Limit:** order of priority is the pinned selection, then problems, then mentions. Each is cut with `truncateToLimit`.

### D8. Prompt wording
- **Chosen:** fixed English sentences, defined in the spec.
- **Why not translated:** the rest of the UI and the model instructions are English, and the user can edit the sentence. Translation is out of scope.
- **Fix wording:** "Explain the fix before changing any file" keeps the approval card meaningful. It is not a safety control, because approval is still enforced by the host.

## Risks / Trade-offs

- **Snapshot type unchanged.** The capture builds the same `{text, startLine, endLine}` with the existing line rule, so `EditorSnapshot` needs no column fields.
- **`when` clause support.** `editorHasSelection` is a built-in context key available in every supported editor version (`^1.107.0`). Antigravity uses the same key set. This is checked in acceptance.
- **Palette focus.** `editorTextFocus` is false while the Command Palette is open, so it must not appear in the palette's `when`. A manifest test cannot catch this, because it only compares strings. Only a real editor shows whether the commands are listed, so acceptance step 1 checks the palette in each editor.
- **Visible cost.** The page round trip adds one message, about one frame, which is not noticeable.
- **Clutter.** The submenu adds one line to every editor right-click menu while text is selected. Grouping under "Mittr Code" keeps it to one line.

## Migration

None. There is no new setting and no change to stored conversations beyond the existing attachment records.
