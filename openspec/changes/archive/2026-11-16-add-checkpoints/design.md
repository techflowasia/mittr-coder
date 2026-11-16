# Design

## Context

Every file change the assistant makes ends in `FileSystemPort.write(path, text, expect)`: `text` is the new whole content and `expect` is the exact earlier content, or `null` for a new file. The host's workspace file system (editor-aware overlay over the disk adapter) is shared by the tools and by mentions. A write succeeds only if the file still matched `expect`, so the arguments of a successful write are exactly a before/after pair.

## Decisions

### D1. How changes are recorded
- Options: (a) ask each tool to report its change; (b) diff the workspace before and after a reply; (c) wrap the file system and record successful writes.
- Chosen: (c). It needs no change to the tools, catches every write path (approved, auto-approved, new files), and records only changes that happened. (b) would also pick up the user's own edits and be slow; (a) spreads the rule over tools.

### D2. A checkpoint is one reply
- A checkpoint holds, per file, the content before the first write in the reply and the content after the last one, in the order the files were first touched. A file written twice is one entry. A file created and then edited is one entry with no earlier text.
- A reply that changed nothing makes no checkpoint. A reply that is stopped or fails after changing files still makes one, because the changes exist.

### D3. What undo does, and the safety rule
- Edited file: write the earlier text, expecting the text the assistant left. Created file: delete it only if its content is still what the assistant wrote.
- If any file does not match (changed since, missing, replaced by a link, or no longer valid text), that file is left alone and named in a notice; the rest is still undone. Nothing is forced.
- Open files are restored through the editor (as one undoable edit), the same path the edit used, so the user can redo.
- Options for a partial failure: all or nothing, or per file. Chosen: per file, because a conflict on one file should not stop the user taking back the others, and the notice says exactly what was and was not undone.

### D4. Deleting a created file
- The core file port has no delete, on purpose: adding one would make a delete tool a one-line mistake. Undo needs one, so the delete lives only in the extension, as a method on the disk adapter that is not part of the core port and not reachable from any tool. It applies the same rules as writes: inside the workspace, no links followed, content must equal what the assistant wrote. Empty folders it created are left (reported nowhere); this is a known limit.

### D5. Which checkpoint can be undone
- Options: any past reply, or only the newest.
- Chosen: the newest only. An older reply may share files with a newer one, so undoing it first would hit conflicts the user cannot reason about. After an undo, the next older checkpoint becomes the newest and is offered.

### D6. Memory, not disk
- Chosen: in memory, last 10 checkpoints, and a total size cap (about 10 MB of text); the oldest are dropped first. File contents are never written to the history store or logs, and the UI receives only paths and actions, never text. The cost is that undo does not survive closing the tab; this is stated in the README.
- A single entry larger than the cap is not recorded and the bar says undo is unavailable for that reply (the edit tools already refuse files over their size limit, so this is a guard, not an expected case).

### D7. Telling the assistant
- After an undo the model's history still says the files were changed. The next user message carries one host-written note, in the labelled-block style used for attached context, saying which files were put back (and which were not). It is the host's text, never taken from tool output. Without it the assistant could build on edits that no longer exist.

### D8. When undo is offered
- Only while no reply is running, and independent of the mode (edits happen only in Code, but undo is a user action). The bar shows the files and the action for each ("restore" or "delete new file") before the click, so the click is informed; no second confirmation.
- A command run in the same reply is not undone; the bar says so when a `run_command` call happened in it.

### D9. What clears checkpoints
- New chat, opening a saved conversation, closing the tab, and disposal. Changing provider, model or mode does not.

## Risks

- Another tool or the user may change a file between the assistant's edit and the undo: handled by the expect check and reported.
- A command may have changed the same files (for example a formatter): the content no longer matches, so undo skips those files and says why.
- Memory use for large edits: bounded by the 10-reply and size caps.
- Users may expect undo of commands: the bar and README say it does not.
