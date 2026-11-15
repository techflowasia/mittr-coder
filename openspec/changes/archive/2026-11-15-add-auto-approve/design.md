# Design

## Context

See proposal.md for motivation. What exists today, read from the code:

- The core loop asks an `ApprovalPort` for every call that declares a need, and runs it only on `approve`; with no port the call is refused. The host's port is `PendingInteractions`, which queues requests as cards. `ApprovalRequest` carries `kind` (`secret_read`, `edit_file`, `create_file`, `run_command`), the path or command, and for a command its exact text.
- The controller marks a call's card `waiting` while its request is open, and builds `PanelState` for the webview. `SettingsPort` reads `mittrCoder.*` through `vscode.workspace.getConfiguration`, which merges user, workspace, and folder values.
- Constraints from `openspec/config.yaml`: core and protocol never import `vscode`; any write or command needs approval unless the user has explicitly enabled auto-approve for that tool; file contents and command output are untrusted and never approve anything.

## Goals / Non-Goals

**Goals:**
- Fewer questions for the kinds of change the user trusts, with the choice out of reach of the workspace, the assistant, and anything it reads.
- A state that is always visible and can be switched off in one click.
- No change to the core loop or to what a call checks before it runs.

**Non-Goals:**
- Sandboxing, pattern matching of commands, a "remember" button, covering secret reads or future tools. See proposal.md.

## Decisions

### D1. The decision is made by a port in front of the queue; the core does not change

Options: (a) a flag on the tool or the request that the core honours; (b) a host `ApprovalPort` that answers `approve` itself when the policy allows and otherwise passes the request on.

Chosen (b). The loop's contract stays "nothing needing approval runs unless the port approves, and no port means no run", which is the property every earlier change relies on. An `AutoApprovingPort` wraps `PendingInteractions`: for each request it asks the policy; on `auto` it tells the controller (to mark the card) and resolves `approve` without a card, otherwise it delegates. All the checks that happen before approval (`review`, validation) and after it (`write` with `expect`, limits) are untouched.

### D2. Settings: three, off by default, user level only

`mittrCoder.autoApprove.editFile` (boolean), `mittrCoder.autoApprove.createFile` (boolean), `mittrCoder.autoApprove.commands` (array of strings), all `"scope": "application"` in `package.json`, which makes VS Code refuse them in workspace and folder settings. The host also reads them with `inspect()` and uses only the user-level value, so even a value that slipped in (a file written by hand, an old profile) has no effect. A value of the wrong type counts as off or empty. The description of each setting states the risk in a sentence.

Why not a single "level" setting: the three kinds differ in reach (an edit is diffable and undoable, a command is not), and a user can sensibly trust edits and not commands.

### D3. Workspace Trust

The policy asks a host function (`vscode.workspace.isTrusted`) on every request and answers `ask` when it is false. VS Code already limits what an untrusted workspace can do; auto-approve joins that list.

### D4. Commands: exact equality with simple entries

A command is auto-approved only when `command === entry` for some entry of the list. An entry is used only if it is simple: 1 to 200 characters, one line, made of letters, digits, spaces, and `_ . / : = @ % + , -`, not starting or ending with a space. The list is cut to its first 50 simple entries. There is no prefix, glob, or regular expression matching, and the character set has no way to chain, quote, redirect, or substitute, so a longer command that merely starts with an entry never matches. The command the loop checks is the same text the card would have shown, already validated for hidden characters.

What this does not do is make a listed command safe: `npm test` runs whatever `package.json` and the tests hold. The known risk in proposal.md is about exactly that, and the README says it.

### D5. A policy class with no `vscode`

`AutoApprovePolicy` takes functions for the settings snapshot and for trust, and keeps two pieces of state: `paused` (set by the UI) and the count for the current message. `decide(request)` returns `auto` or `ask`: `ask` when paused, untrusted, over the limit, or the kind is not covered; otherwise `auto` for `edit_file` when the setting is on, `create_file` likewise, and `run_command` when the text equals an entry. `secret_read` and every other kind are `ask` unconditionally. The settings are read at each request so a change takes effect at once. `startMessage()` resets the count at each user message. When the limit is hit, the policy tells its owner once per message so the controller can add the notice.

### D6. Marks, bar, and pause in the protocol

- `TranscriptItem` tool cards gain `auto?: true`, set by the controller when the port approved the call. `applyToolEvent` keeps it (it spreads the card).
- `PanelState.autoApprove?: { kinds: Array<'edit_file' | 'create_file' | 'commands'>; paused: boolean }` is present only when at least one kind is on (an empty command list counts as off, as does an untrusted workspace, so the bar tells the truth about what would be approved now).
- `WebviewToHost` gains `{ type: 'auto_approve', paused: boolean }`, validated like the others. It only ever makes the tab ask more (`paused: true`) or returns to the user's settings (`paused: false`); it cannot turn anything on that the settings did not.

### D7. The bar

A bar above the message box: "Edits and listed commands are approved without asking." with the button "Ask me every time"; when paused: "Auto-approve is paused: every call asks." with "Resume". It is a normal landmark with buttons, so keyboard and screen readers reach it. The card shows "Approved automatically" next to its state.

### D8. Limit per message

The count resets in the controller at each `send`. Twenty is a number chosen to cover a normal fix-and-test loop while stopping a runaway one; it is a constant, not a setting, so it cannot be raised from the workspace. The notice text: "Auto-approve paused for this message after 20 automatic approvals. The next change asks you."

### D9. Settings changes are live

The controller reads the policy on every request and rebuilds `autoApprove` on every state push. `ChatPanel` listens to configuration and trust changes and refreshes the webview, so the bar appears and disappears when the user edits their settings.

### D10. No prompt change

The assistant is not told whether auto-approve is on. Telling it would invite it to behave differently ("you may go ahead without asking"), and it changes nothing about what it should do.

## Risks / Trade-offs

- [Auto-approved edits plus an auto-approved command that runs project code let the assistant run its own code with no human in the loop] → stated in the proposal, README, and setting descriptions; off by default, user level only, trust required, visible, 20 per message, one-click pause. Not preventable without sandboxing.
- [A listed command is unsafe in itself (`rm -rf /` is simple)] → the list is the user's own decision; nothing is listed by default.
- [A user turns it on and forgets] → the bar is shown on every chat while it is on.
- [An auto-approved edit is not reviewed before it happens] → editors keep undo, files have version control, and the card says what was changed; diffs are not shown for these.
- [The pause is per tab and lost when the tab closes] → that is the safe direction (it returns to what the settings say, which the user set on purpose).
- [`application` scope hides the setting from the workspace tab] → intended.

## Migration Plan

No data migration; the settings are new and off. `PanelState`, `TranscriptItem` tool cards, and `WebviewToHost` gain optional parts. A host that does not install the port keeps working as before. Rollback is reverting the change.

## Open Questions

- Whether a command list should also accept per-folder entries for the user's own projects. Not needed now; it would have to stay user-level.
