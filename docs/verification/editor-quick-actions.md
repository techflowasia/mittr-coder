# Editor quick actions verification

Change: `add-editor-quick-actions`. Spec PR #206 (merged as `81f81e0`). Implementation branch: `feat/implement-add-editor-quick-actions`.

Status: **automated checks recorded below; real-editor acceptance pending.** Nothing in this file claims a result that was not run.

## Implementation notes

- The editor runs the command with the document's URI (right-click menu) or nothing (Command Palette). `invokingEditor` uses the editor showing that document, else the active editor. Both commands are plain commands, not text-editor commands, so no empty edit is ever applied to the document.
- `ChatController.startQuickAction` checks first. If it refuses, the chat is not opened and the editor shows the reason. If it goes ahead, the chat is focused and `fill_draft` is posted. The controller pins the captured context only after `draft_fill_result {applied: true}` for its single outstanding id.
- If the page has not loaded, the same fill is posted again after the snapshot that answers `ready`. The page applies each id at most once. In the page, suggestion fills use negative ids and host fills keep the host's ids, so the two cannot collide, and only host fills are reported back.
- With only the Mittr sign-in shown there is no message box, so a host fill is answered as not applied.
- A waiting request is reported before a running reply ("Answer the waiting request in the chat first."), because a reply is also running while a request waits.
- The right-click submenu is shown with `editorTextFocus && editorHasSelection`. The Command Palette entries use `editorHasSelection` alone: opening the palette moves keyboard focus into its input, so `editorTextFocus` is false there and hid both commands in VS Code Stable 1.151.0 (task 7, PR #208). A manifest test only compares strings, so only a real editor shows this.
- `DiagnosticItem` gained an optional `endLine`, which the VS Code adapter fills for a problem that spans several lines. `selectDiagnostics` uses it for the overlap test. `get_diagnostics` output is unchanged.
- Saved conversations accept the new `problems` attachment kind. Older saved conversations load as before.

## Automated checks

Recorded on the implementation branch with macOS ARM64, Node 24.21.0 and pnpm 12.21.0. The commit and the full `ci:local` result are in the implementation PR.

| Package | New tests | What they cover |
|---|---:|---|
| protocol | 15 | `draft_fill_result` and `pinned_remove`: accepted shapes, refused types, ids and kinds, and unknown fields dropped |
| core | 8 | `selectDiagnostics`: line overlap including multi-line ranges, secret files, path, severity, cap with errors first, message cut without mutating input, and `formatDiagnostic` |
| host | 32 | Exact prompts; Fix problems and their absence; the captured text being sent; every refusal reason; running, waiting and not-applied cases; stale, repeated and replaced fills; re-offer after `ready`; chip removal; clearing on send, New chat and opening History; shared limit order; instruction-like text staying data; mode, provider and model unchanged; dispose |
| webview | 12 | Fill into an empty box (focus, caret and saved draft); refused when the box has text or is off with Reject keeping focus; repeated and older ids; fill before the first snapshot; reload; no send; the sign-in gate; suggestion ids; pinned chips by mouse and keyboard; markup shown as text; chip CSS |
| extension host | 11 | Manifest contributions (the palette condition has no `editorTextFocus`), plus no keybinding, title button or other menus; capture from a real editor and selection; Fix reading real diagnostics; `.env` refused without opening the chat; no editor or selection; not-applied warning; `invokingEditor`; the real command registered and not refused; the adapter's `endLine` |

## Real-editor acceptance (pending)

Run once per editor on macOS with an isolated profile, installing the VSIX of the implementation PR's head. Use a TypeScript project, with the TypeScript language features running. Record the editor build, the VSIX SHA-256 and what was and was not run. The maintainer performs every click and every send.

1. **Menu visibility.** With nothing selected, right-click in the editor: there is no "Mittr Code" submenu, and the Command Palette lists neither command. Then select lines: the submenu shows Explain Selection and Fix Selection, and the palette lists both. Check the palette by opening it with the selection kept and typing "Mittr Code", because the palette takes keyboard focus from the editor. Run one command from the palette: it fills the draft and pins the chip, and sends nothing.
2. **Explain.** On a selection, choose Explain Selection. The chat opens and the message box reads "Explain what the selected code does, step by step." with the caret at the end. A pinned chip shows the path and lines. No request is made (check the Mittr Output or network log).
3. **Captured text.** After step 2, change a line inside the selection and select other text. The pinned chip is unchanged. Send: the reply is about the original text.
4. **Fix with a real error.** Introduce a TypeScript error inside a selection. Choose Fix Selection. A "Problems (1)" chip appears. Send: the reply addresses that error. The chips clear after sending.
5. **Excluded file.** Select text in `.env` and choose either action. A warning says that `.env` is excluded, and the chat does not change.
6. **Busy.** Start a reply, then choose an action: a warning, and nothing in the chat changes. Ask for a file creation so an approval waits, then choose an action: a warning, the approval keeps its focus, and nothing is filled.
7. **Unsent text.** Type text in the message box, then choose an action. The text is kept, and a warning says the box is not empty.
8. **Chat not opened yet.** In a new window where the chat was never shown, choose Explain Selection. The chat opens with the prompt and the chip, once.

| Editor | Build | VSIX SHA-256 | Steps run | Result | Notes |
|---|---|---|---|---|---|
| VS Code Stable | | | | pending | |
| VS Code Insiders | | | | pending | |
| Antigravity IDE | | | | pending | Checks that `editorHasSelection` works there |

## Not covered

- Windows and Linux.
- The quality of model answers to the two prompts.
- Editors other than the three above.
