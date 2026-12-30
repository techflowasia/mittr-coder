# Phase 3: Agentic

Status: **done and archived.** All four changes are merged and their specs are synced to [`openspec/specs/`](../../openspec/specs/). The source of truth for behavior is those specs; this page is a readable summary of what was built, the safeguards, and the known limits.

Roadmap context: [architecture.md](../03-contributing/architecture.md), Phase 3. Exit criterion: **multi-step tasks run reliably across a long session.** What makes that hold: a long conversation is shortened before it overflows, conversations survive a restart, the user can point the assistant at files and at the editor's problems, and a mode can limit what the assistant may do.

## 1. The four changes

| # | Change | What it added | Specs |
|---|---|---|---|
| 1 | `add-history-persistence` | Conversations saved per workspace in the editor's own storage, a History list (open, delete, delete all), strict reading of saved files | `chat-history` |
| 2 | `add-context-condensing` | Before every request the conversation is estimated; over 75% of `mittrCoder.contextWindow` old tool results are shortened and, if needed, earlier turns are summarized by the same model; the user is told every time | `context-condensing` |
| 3 | `add-mentions-and-diagnostics` | `@` picker for workspace files (chips, host re-checks every path) and the read-only `get_diagnostics` tool | `file-mentions`, `diagnostics-tool`, `editor-context` |
| 4 | `add-modes` | Code, Architect and Debug, enforced by the set of tools offered | `agent-modes`, `chat-panel`, `chat-history` |

## 2. Modes at a glance

| Mode | Tools | Edits | Commands |
|---|---|---|---|
| Code | all | with approval | with approval |
| Architect | read tools, `get_diagnostics`, `ask_user` | no | no |
| Debug | Architect's plus `run_command` | no | with approval |

A mode only removes tools. A call to a tool the mode lacks is an unknown tool: nobody is asked and nothing runs, and auto-approve cannot widen it. The mode changes only between replies, returns to Code on New chat, and is saved with the conversation.

## 3. Safeguards, in one place

- Saved conversations: secret-file results are replaced by a note, other results cut to 4,000 characters, 50 conversations, about 1,000,000 characters each; saved files are untrusted on reading.
- Condensing: results of reading secret-looking files never reach the summarizer; the summary is labelled as background data, not instructions; above the window the turn ends with a plain message instead of a doomed request.
- Mentions: only a chosen file attaches; secret-looking names, binary files, `node_modules`, `.git` and files outside the workspace are never offered or read; at most 5 files, sharing the 20,000-character limit.
- Diagnostics: secret-looking files are refused or dropped; at most 50 items, errors first; messages are cut; no approval needed because it only reads.
- Modes: enforced by the host, not by a prompt.

## 4. Settings added in this phase

| Setting | Default | Purpose |
|---|---|---|
| `mittrCoder.history.enabled` | `true` | Save conversations per workspace |
| `mittrCoder.contextWindow` | `100000` | The model's context window, in tokens (at least 4000) |

## 5. What was checked

Unit and integration tests in every package, and opt-in live tests with both providers (`MITTR_LIVE=1`): condensing with a real model, a mention answered from the attached file, diagnostics named correctly, and a switch from Code to Architect after an edit (the provider accepts the history). Manual checks in a real editor window covered mentions, diagnostics and modes. Not seen by eye: the condensing notice in a real window, removing a mention chip with the mouse, and a mode restored from History (tests only).

## 6. Known limits

- The size estimate is rough, so a provider can still reject a long request; a provider's "context too long" error is not retried yet.
- A summary can lose detail and can carry text derived from hostile tool output into a user-role message (it is labelled, and the summarizer is told to leave instructions out).
- Two windows on one workspace can drop an entry from the history index (the file stays).
- The file picker lists at most 2,000 files and is cached for 5 seconds; a very large workspace may not show every file (the picker says so).
- An empty diagnostics result does not prove the code is correct: a language extension may not be running.
- Debug can run commands, so a command that runs project code can still do anything the user's account can; each command still needs approval.
- Custom modes, a default-mode setting, and the assistant switching modes itself are not built.

## 7. Where the code is

| Area | Where |
|---|---|
| Condensing | `packages/core/src/condense.ts`, `packages/host/src/condense-notice.ts` |
| History | `packages/host/src/history-store.ts`, `packages/host/src/node/node-history-files.ts` |
| Mentions | `packages/host/src/mentions.ts`, `apps/extension/src/vscode-adapters.ts` (`WorkspaceFileLister`), `apps/webview-ui/src/components/Composer.tsx`, `MentionChips.tsx` |
| Diagnostics | `packages/core/src/tools/diagnostics-tool.ts`, `vscode-adapters.ts` (`diagnosticsAdapter`) |
| Modes | `packages/host/src/modes.ts`, `controller.ts`, `apps/webview-ui/src/components/ModePicker.tsx` |
