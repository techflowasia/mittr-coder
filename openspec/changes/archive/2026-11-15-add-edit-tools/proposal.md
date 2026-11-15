# Proposal

## Why

The assistant can read the workspace and ask the user, and every call that needs the user's say-so now waits for it. It still cannot change anything, so it can explain a bug but not fix it. This change lets it edit and create files, using the approval flow that already exists, so that every change is shown to the user as an exact diff and applied only after they agree.

## What Changes

Roadmap phase: **Phase 2, Tools & editing** (`docs/architecture.md`), third of four planned changes. `run_command` and auto-approve follow.

- A new **`edit_file`** tool: replace one exact piece of text in an existing file with new text (a search/replace block). The text to find must match exactly once.
- A new **`write_file`** tool: create a new file. It never overwrites an existing file.
- Every edit and every new file **needs the user's approval, every time**. The request shows the exact change as a diff that the host works out from the real file, not from text the assistant wrote.
- The call is **checked before the user is asked**: an edit whose text does not match, or a file that cannot be edited, fails at once and the user is never asked to approve something that cannot happen.
- The file is **checked again at the moment of writing**. If it changed after the diff was shown, nothing is written and the assistant is told to read the file again.
- A file open in an editor is changed **through the editor**, so undo works and the user's unsaved text is never lost. A file that is not open is written to disk.
- **Secret-looking files** (`.env*`, keys, certificates) can not be edited or created by the assistant. This is a refusal, not a question.
- The approval card shows the diff (additions and removals with a few lines of context), with long diffs cut and the cut stated. Reject is still first and focused.
- The tools are offered only when the host can ask the user and can write files.
- The system prompt now says the assistant can edit and create files with the user's approval, to read a file before editing it, to use small exact blocks, and that a "no" is final.
- New protocol parts: approval kinds for editing and creating, and a diff on approval requests and pending requests.

**Explicitly out of scope:**
- Deleting, moving, or renaming files.
- `run_command` and any terminal use (a later change).
- Auto-approve, or any way to remember an answer (a later change).
- Opening the change in VS Code's own diff editor; the diff is shown in the chat card for now.
- Editing several places or several files in one call (several calls are needed, each approved on its own).
- Binary files, very large files, and files that are not valid UTF-8.

## Capabilities

### New Capabilities
- `edit-tools`: the `edit_file` and `write_file` tools: what they accept, when they refuse, how the change is shown and checked, and how it reaches the file.

### Modified Capabilities
- `tool-approval`: a call can be checked before the user is asked, and a request for a change shows the diff the host worked out.
- `chat-panel`: the approval card shows the diff.

## Impact

- `packages/protocol`: new approval kinds, a diff type on approval requests and pending requests, and its validation.
- `packages/core`: a pre-approval check on prepared calls and the loop that runs it, the diff function, the two tools, a file-system write method (replacing the unused `applyEdit`), and fakes for tests.
- `apps/extension`: the Node file system writes, the editor overlay changes open files through VS Code, the controller offers the tools and builds the diff for the card, the system prompt, and the README and changelog.
- `apps/webview-ui`: the diff in the approval card and the styles for it.
- Security: this is the first write path. It relies on approval for every call, a check at the moment of writing, the workspace boundary, and the secret-file rule.
