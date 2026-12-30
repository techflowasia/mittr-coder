# History and privacy

The **History** button next to New chat lists the saved conversations of this workspace (title, time, number of messages). You can open one and carry on, delete one, or delete all (it asks twice).

- **What is saved:** conversations are saved in the editor's own storage for the workspace (outside your project, never in the repository) after every reply, when you press New chat, and when the window closes.
- **What is left out:** API keys are never saved. The content of a secret-looking file you approved the assistant reading is not saved (a note takes its place). Every saved tool result is cut to 4,000 characters.
- **Limits:** at most 50 conversations per workspace (the oldest goes first); a very long conversation keeps its newest turns.
- **When nothing is saved:** no folder is open, the workspace is not trusted, or `mittrCoder.history.enabled` is off. Turning it off deletes nothing; **Delete all** does.
- **Opening one:** it continues with the same history as before and in the mode it was saved in, and the provider and model stay what you have chosen now.

**Privacy.** Saved conversations are text on your disk: what you typed, what the assistant said, and the start of each tool result (a command's output within 4,000 characters, a file you attached or the assistant read). Secrets that you or a command put in that text are not removed, so use **Delete all** (or turn history off) in a workspace where that matters. Files you mention with `@` and the problems `get_diagnostics` returns (their messages can quote code) go to the provider too. What the assistant reads with a tool, like an attached file, is sent to the provider you configured (Anthropic, or your OpenAI-compatible server), and so is any file you approve it to read, any answer you give it, and the output of any command you approve (a command can read any file you can, so read the command before you approve it). Do not point it at a workspace whose contents you may not send there.
