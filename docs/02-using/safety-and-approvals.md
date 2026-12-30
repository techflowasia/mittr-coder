# Safety and approvals

Nothing that changes your files or runs on your computer happens without your say-so, unless you turn on auto-approve yourself.

| The assistant wants to | You see | Notes |
|---|---|---|
| Read a file that may contain secrets (`.env*`, keys, certificates) | The path, and the provider and host the text would be sent to | Never approved in advance, not even by auto-approve |
| Edit a file | The exact diff (removed lines `-`, added lines `+`, with a few lines around them; a long change is cut and says by how much) | If the text to replace is not in the file, or matches more than once, the call fails and you are not asked. If the file changes after you were shown the diff, nothing is written. A file open in an editor is changed in that editor, so Ctrl/Cmd+Z undoes it and your unsaved text is kept. Files that may contain secrets and paths outside the workspace cannot be changed |
| Create a file | The path and the text, shown as a new file | Never replaces an existing file |
| Run a command | The exact command as plain text and in full, the folder, the time limit, that it runs on your computer with your permissions, and where its output is sent | See below |

Every approval card has **Reject** first and selected by default, and the message box is off while a card waits. There is no "remember this" button on a card. The card shows what the program worked out, never the assistant's own description of what it will do.

**Commands in detail.** A command with empty text, more than 2,000 characters, or characters that could hide what it does (control, invisible, or text-direction characters) is refused without asking. The command gets no input, so it cannot wait for you. It runs with only a few harmless environment variables (`PATH`, `HOME`, `USER`, `LANG`, and similar), so your API keys and tokens are not visible to it; commands that need credentials from your environment (an ssh agent, a registry token) will fail. It is stopped after 60 seconds unless the assistant asks for up to 300, and Stop ends it and everything it started. The assistant gets the exit code and the last 30,000 characters of output; the card shows how the command ended, not its output. Not offered on Windows yet.

### Auto-approve (off by default)

To ask less, you can approve some kinds of call in advance, in your **own user settings** only:

- `mittrCoder.autoApprove.editFile` — edits to existing files.
- `mittrCoder.autoApprove.createFile` — new files.
- `mittrCoder.autoApprove.commands` — a list of commands, each matched against the **whole** command exactly. An entry may only be one line of letters, digits, spaces and `_ . / : = @ % + , -`; anything else is ignored, so `npm test` never approves `npm test; rm -rf ~`.

Limits: a workspace cannot turn these on (they are read only from your user settings); nothing is approved in advance in a workspace you have not trusted; reading a secret-looking file is never approved in advance; and at most 20 calls are approved this way for one message (then the next asks). While any is on, a bar above the message box says so, a card approved this way says "Approved automatically", and **Ask me every time** turns it off for the chat at once (**Resume** turns it back on).

**Read this before you turn it on:** you do not see an automatic edit before it happens, and if you also approve a command that runs project code (such as `npm test`), the assistant can edit code and run it with no one looking.
