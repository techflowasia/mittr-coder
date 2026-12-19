# Editor quick actions verification

Change: `add-editor-quick-actions`. Spec PR #206 (merged as `81f81e0`). Implementation branch: `feat/implement-add-editor-quick-actions`.

Status: **automated checks recorded below; real-editor acceptance: VS Code Stable pass with exceptions, Insiders and Antigravity IDE partial.** Nothing in this file claims a result that was not run.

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
| VS Code Stable | 1.151.0 | `a1106301…da4b` | 1–7 run, including Send for 3 and 4 and both parts of 6 | pass with exceptions | Exceptions: step 8 could not be reached; not checked: approval focus (step 6), Output/network log, the Approve path. See "VS Code Stable, full pass" below |
| VS Code Insiders | 1.152.0-insider | `a1106301…da4b` | Step 1 (menu and palette visibility only) | partial | Visibility matches the spec. Running a command and steps 2–8 were not run. See "Insiders and Antigravity IDE" below |
| Antigravity IDE | app 2.10.0 (VS Code base 1.107.0) | `a1106301…da4b` | Step 1 (palette visibility only) | partial | Right-click menu not checked. Explain Selection showed a warning that does not match the box. See below |

### Command Palette condition, seen in a real editor (task 7)

Only the Command Palette part of step 1 is recorded here. The other steps were run later; see the sections below.

- Editor: VS Code Stable 1.151.0, macOS, isolated profile, driven through the DevTools protocol. No send was made.
- Before the fix (VSIX 0.13.0, SHA-256 `cadf207e4cec8fe15ccd02b45aa6a275d12f194bd7f6b5018016fe1576512b15`, condition `editorTextFocus && editorHasSelection`): with a selection, the palette listed neither command. With the condition set to `true` (test profile only, since restored) both showed; with `editorHasSelection` both showed with a selection and none without.
- After the fix (VSIX built from commit `33ceb59`, SHA-256 `a1106301bc65c9ae5172f8c7c8456d3f7772b4d833d57339a38bd17b7150da4b`, condition `editorHasSelection`):
  - With nothing selected, searching "Explain Selection", "Fix Selection" and "Mittr Code" listed no Mittr Code quick action.
  - With a selection, the palette listed Mittr Code: Explain Selection and Mittr Code: Fix Selection.
  - Running Explain Selection from the palette filled the message box with "Explain what the selected code does, step by step." and pinned `src/app.ts:2-4`.
  - Running Fix Selection filled "Find and fix the problems in the selected code. Explain the fix before changing any file." with the pinned chip and a `Problems (0)` chip (that range has no error).
  - The selection stayed in place. The chat was cleared afterwards and nothing was sent.
- Not checked: the Output or network log for a request, and why the focus differs (the explanation that the palette input takes focus is an inference).

### Step 8 and Explain Selection in a freshly trusted window

Step 8 could not be run as written, so it is **not** recorded as passed. Only what was seen is recorded here. No send was made.

- Editor: VS Code Stable 1.151.0, macOS, isolated profile, a new folder `ws3` opened in a new window, driven through the DevTools protocol. The installed VSIX is the one built from commit `33ceb59` (SHA-256 `a1106301bc65c9ae5172f8c7c8456d3f7772b4d833d57339a38bd17b7150da4b`).
- Before trust: the window opened in Restricted Mode. There was no Mittr Code icon in the activity bar, no Mittr Code text in the page, and no webview. The Restricted Mode banner and status bar label were showing, and `ws3` was not in the Trusted Folders list.
- After the maintainer confirmed trust in the Workspace Trust page (the assistant did not press Trust): `ws3` appeared in the Trusted Folders list, the banner went away, the Mittr Code icon appeared and its sidebar was already open with one webview. No command had been run and the window had not been reloaded.
- Why step 8 does not apply: the extension reveals the chat on every activation (`apps/extension/src/chat-startup.ts`). A window whose extension is running therefore already shows the chat, and a window whose extension is not running (Restricted Mode) has no command to choose. The state "extension running, chat never shown" was not reached in this run. The single reveal is covered only by the extension host tests, not by this real-editor run.
- Explain Selection, run once from the right-click submenu in that window (lines 2–4 selected, 62 characters):
  - Before: the message box was empty, with two chips for the current file and the current selection (`src/app.ts`, `src/app.ts:2-4`).
  - After: the message box read "Explain what the selected code does, step by step." and the only chip was `Pinned selection src/app.ts:2-4`. There was still one Mittr Code webview, and no warning appeared.
  - The Send button was enabled because the box had text. It was not pressed.
- Not checked: the Output or network log for a request, and `.env` in this window.
- The scenario "Chat not opened yet" in the change's spec describes a state this run could not reach. The spec has not been changed.

### Step 6 (Busy) on VS Code Stable

Step 6 was run on VS Code Stable only, in the second pass below. It has **not been tested** on Insiders or Antigravity IDE.

### VS Code Stable, full pass

Editor: VS Code Stable 1.151.0, macOS, isolated profile, folder `ws3`, VSIX from commit `33ceb59` (SHA-256 `a1106301bc65c9ae5172f8c7c8456d3f7772b4d833d57339a38bd17b7150da4b`), driven through the DevTools protocol. The window was already trusted.

Two passes. In the first pass nothing was sent. In the second pass, on the maintainer's instruction, the assistant pressed Send for the Explain and Fix prompts and for one extra long prompt (below), against the signed-in account and the model shown in the chat (`MITTR 1.0`, mode Code). The assistant did **not** press Approve. It pressed Reject once, to clear the waiting approval (see step 6). The message box was cleared between steps.

| Step | Seen | Status |
|---|---|---|
| 1 Menu visibility | Nothing selected: right-click menu has no "Mittr Code" item; palette lists neither command ("Explain Selection" matched only VS Code commands such as Find Selection, "Fix Selection" only Auto Fix and Quick Fix, "Mittr Code" only the other extension commands). Lines 2–4 selected (62 characters): the menu has a "Mittr Code" item whose submenu holds Explain Selection and Fix Selection; the palette lists both (Explain with the shortcut ⌃⌥⌘E). Running Explain Selection from the palette filled the box with "Explain what the selected code does, step by step." and pinned `Pinned selection src/app.ts:2-4`. Selection stayed. Nothing was sent | run, as written |
| 2 Explain | From the right-click submenu: the box read "Explain what the selected code does, step by step.", the caret was at the end, the chip `Pinned selection src/app.ts:2-4` was shown, Send was enabled and not pressed | run. The "no request is made" check (Output or network log) was not done |
| 3 Captured text | After step 2, line 3 (inside the selection) was edited and other text (lines 15–16) was selected. The chip stayed `src/app.ts:2-4` | run. Second pass, with the same steps repeated and Send pressed: line 3 was edited to `export const v3 = 3; // EDITED-MARKER` and lines 15–16 were selected; the chip stayed `src/app.ts:2-4`. After Send the chat showed the user message with `src/app.ts:2-4`, and the reply described `v2`, `v3` and `v4` as plain constants with no mention of the marker. The edit was reverted afterwards and never saved. Whether the model could have read the marker if it had opened the file was not checked |
| 4 Fix with a real error | `export const broken: number = "not a number";` (line 12) is a real TypeScript error. With lines 11–13 selected, Fix Selection from the submenu filled "Find and fix the problems in the selected code. Explain the fix before changing any file." and showed the chips `Pinned selection src/app.ts:11-13` and `Problems (1) in src/app.ts:11-13`. After Send, the reply read the file and named line 12 and the type error (ts2322, string not assignable to number), proposed `export const broken: number = 12;` and then asked for approval to edit `src/app.ts`. After Send, the pinned and Problems chips were gone; only the "Add file" and "Add selection" suggestions remained | run, including Send. The approval was rejected, not approved, so whether the fix applies cleanly was **not tested** |
| 5 Excluded file | In `.env` (`FAKE_API_KEY` to `FAKE_TOKEN` selected, 48 characters), Explain Selection and Fix Selection each showed ".env is excluded because it may contain secrets." The message box stayed empty, with no chips | run, as written |
| 6 Busy | (a) Reply running: a long prompt ("Write a long, detailed essay… Do not use any tools.") was sent. While the Stop button was showing, Explain Selection from the right-click submenu and Fix Selection from the palette each showed "Wait for the reply to finish, or stop it, before using a Mittr Code action." The box stayed empty and no chip was added. (b) Approval waiting: the Fix reply above stopped at an edit approval (Reject and Approve buttons, Send replaced by Stop). Explain Selection from the submenu and Fix Selection from the palette each showed "Answer the waiting request in the chat first." The box stayed empty, no chip was added, and the approval card was still there. Then the assistant pressed Reject; the reply said the edit was declined and line 12 on disk still had the original text | run for both parts. "The approval keeps its focus" was **not checked**: only the final `activeElement` inside the webview (`BODY`) was read, and the focus before the actions was not recorded |
| 7 Unsent text | With "my unsent draft: please keep this text" in the box, Explain Selection from the submenu and Explain/Fix from the palette each showed "The message box is not empty, or the chat is waiting for an answer." The text was kept and no chip was added | run, as written |
| 8 Chat not opened yet | Cannot be reached; see the section above | **could not be run** |

- The Stable row is `pass with exceptions`, set by the maintainer's decision. The exceptions are: step 8 cannot be reached, the approval-focus check in step 6 was not done, the Output or network log was not read, and the "Approve" path was not run. Steps 1–5 and 7 and both parts of step 6 otherwise match the checklist as written. This is not a full pass.
- The second pass called the real model three times (Explain, Fix, the long essay prompt) and left those three turns in the chat history of the test profile. No file in `ws3` was changed; line 12 of `app.ts` and `.env` match the originals.
- A mistaken first attempt (an earlier script run) typed a palette query into the editor buffer of `app.ts`, and the window restored that unsaved buffer after a restart. The buffer was reverted with File: Revert File and never saved; the file on disk still matched the original, and only the intentional `broken` line (line 12) is an error on disk.
- Right after the revert the window title said "6 problems in this file". A few seconds later it said "1 problem in this file". The cause of the 6 was not investigated; it is assumed to be the language server catching up, which was not checked. The Fix check ran after the title showed 1 problem.

### Insiders and Antigravity IDE

Only what was seen is recorded. Both used an isolated profile and folder `ws4`, the VSIX built from commit `33ceb59` (SHA-256 `a1106301bc65c9ae5172f8c7c8456d3f7772b4d833d57339a38bd17b7150da4b`), and were driven through the DevTools protocol. No send was made. In both editors the Mittr Code sidebar showed only a Login button, because nobody signed in. The Draft and chip steps (2, 3, 4, 7) therefore could not be checked there.

**VS Code Insiders 1.152.0-insider (macOS)**

- Before trust: the window was in Restricted Mode. `--list-extensions` listed `techflowasia.mittr-coder@0.13.0`, but there was no Mittr Code icon or webview. The right-click menu had no "Mittr Code" submenu, and the palette had no Mittr Code command. This is the same as Stable.
- After the Trust button on the Workspace Trust page was pressed (on the maintainer's instruction): the banner went away and the Mittr Code icon and one webview appeared.
- Nothing selected:
  - The right-click menu had no "Mittr Code" item.
  - Typing "Mittr Code" in the palette listed only Clear API Key, Focus on Chat View, Open Chat, Set API Key and Sign In. Searching "Mittr Code: Explain Selection" and "Mittr Code: Fix Selection" did not list either quick action.
- Lines 2–4 selected (62 characters):
  - The right-click menu had a "Mittr Code" item. Hovering it opened a submenu with Explain Selection and Fix Selection.
  - The palette listed Mittr Code: Explain Selection and Mittr Code: Fix Selection.
- The "Explain", "Fix" and "Code Review" items in the same menu belong to Copilot, not to Mittr Code.
- Not run: running a command, steps 2–8.

**Antigravity IDE (app 2.10.0, VS Code base 1.107.0, macOS)**

- No Restricted Mode banner was shown.
- Command Palette: with no selection, neither quick action was listed. With lines selected (62 characters), Mittr Code: Explain Selection and Mittr Code: Fix Selection were listed. This matches `editorHasSelection` there.
- Running Explain Selection from the palette showed the warning "The message box is not empty, or the chat is waiting for an answer." The message box had nothing in it. The warning does not match what was on screen. The cause was not found; not being signed in is a guess that was not checked. This is an observation, not a spec decision, and nothing has been changed.
- Not checked: the right-click menu, and steps 2–8.

## Not covered

- Windows and Linux.
- The quality of model answers to the two prompts.
- Editors other than the three above.
