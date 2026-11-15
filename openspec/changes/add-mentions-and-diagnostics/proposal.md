# Proposal

## Why

Two things the assistant still cannot do well. First, the user cannot say "look at this file" without opening it in the editor or hoping the assistant finds it: the only way to hand it a file is the active file chip. Second, the assistant cannot see what the editor already knows is wrong (type errors, lint problems), so it guesses at problems or runs a build and reads its output. Letting the user name files with `@` and letting the assistant read the editor's own diagnostics makes both steps direct, and both fit what already exists (the reference-block mechanism for context, and a read tool).

## What Changes

Roadmap phase: **Phase 3, Agentic** (`docs/architecture.md`), third of four planned changes (`add-modes` follows).

**File mentions**
- Typing `@` in the message box opens a **picker** of workspace files that narrows as the user types (up to 8 matches, best match first, with the path shown). The user chooses one with the arrow keys and Enter, Tab, or a click; Escape closes it.
- Choosing a file inserts `@path` into the message and adds a **mention chip** above the message box, with a remove button, like the existing file and selection chips. **Only a chosen file is attached**: a typed `@word` that was not chosen (an email address, a decorator) is just text.
- On send, the host attaches the content of every mentioned file as a **reference block**, the same way the active file is attached: separate from the user's words, labelled as data to read and not as instructions, and shown as a chip on the sent message. Mentions are cleared after sending.
- The host **re-checks every mention itself**: the path must be inside the workspace, must not look like a secret (`.env*`, keys, certificates), must not be binary, and is read the way the read tools read (open editors win over the disk). A file that fails is refused with a notice, never attached.
- At most **5 mentions** per message. Mentioned files share the existing **20,000-character cap** per message with the active-file context; what does not fit is cut on a line boundary and marked, and the chip says so.
- The picker lists only files that **could** be attached: secret-looking names, binary-looking files, ignored folders (`node_modules`, `.git`, and what the editor excludes from search) are left out.

**Diagnostics tool**
- A new **`get_diagnostics`** tool lets the assistant read the editor's diagnostics (the problems the editor and its language extensions report) for one file or for the whole workspace: path, line, column, severity, message, and source. It reflects unsaved text, as the editor does.
- It returns **errors and warnings** by default (the assistant can ask for errors only or for everything), at most **50 items**, errors first, messages cut at 200 characters, with a note when more exist.
- It is a **read tool**: no approval, shown as a card, never showing its result on the card. Files that look like secrets, files outside the workspace, and non-file documents are left out.
- The system prompt names the tool and says to use it to find problems instead of guessing.

**Explicitly out of scope:**
- Mentioning folders, symbols, URLs, terminal output, or git changes; mentioning a file by typing its path without choosing it.
- Putting diagnostics into every message automatically, or offering a "fix this problem" button.
- Hints (informational diagnostics) unless asked for; quick fixes; running a language server of our own.
- Asking for approval to attach a secret-looking file (it is refused, as for chips).
- Re-sending a mention on the next message (mentions are for one message).

## Capabilities

### New Capabilities
- `file-mentions`: the picker, the chips, what is attached and how, the limits, the checks the host makes, and the cap shared with other context.
- `diagnostics-tool`: what `get_diagnostics` accepts, returns, leaves out, and how it is limited.

### Modified Capabilities
- `editor-context`: the per-message size limit now covers everything attached to a message (the active file or selection and any mentioned files together).

## Impact

- `packages/protocol`: the mention messages from the UI (search, add, remove), the search results message to the UI, the mention chips in the panel state, validation of all of it.
- `packages/core`: a diagnostics port and `createDiagnosticsTool`, with a fake for tests.
- `apps/extension`: a file lister for the picker (a pure ranking over a list of paths, and an adapter over the editor's file search), the mention attachment (read through the same file system the tools use, with the checks and the shared cap), the diagnostics adapter over the editor's API, the controller (mention state, search, attach on send, clear after), the system prompt, README and changelog.
- `apps/webview-ui`: the picker (an accessible listbox under the message box), the mention chips, and the `@path` insertion.
- Security: mentions add a second way for the user to put file content in front of the model. Each file is checked again on the host, secret-looking and out-of-workspace files cannot be attached, and the content is data in labelled blocks, like the context chips. Diagnostics messages can quote code, so the same exclusions apply as for reading files.
