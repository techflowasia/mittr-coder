# Design

## Context

See proposal.md for motivation. What exists today, read from the code:

- Editor context is built on the host: `offerContext` decides what the active editor can offer, `buildAttachments` turns the chips that are on into attachments cut to one 20,000-character limit, `composeMessage` wraps them in `<reference>` blocks after a preamble that says they are data, and `toSentAttachments` gives the UI the paths and flags (never the content). The UI sends `set_attachments` toggles; `send` carries only text.
- `read_file` and the other read tools go through `FileSystemPort`: the core checks the path text (`checkWorkspacePath`) and the secret-name rule (`isSecretFileName`), and the adapters check links, binary content, and ignore rules. Open editors win over the disk through `OverlayFileSystem`.
- `Composer` is a controlled textarea that sends on Enter. There is no popup, no host-to-UI request/response, and no diagnostics access anywhere.
- Tools live in `packages/core/src/tools`; a read tool is a `Tool` with `prepare` and a `run` over a port; the host registers them and the system prompt must name every one (a test checks it).
- Constraints from `openspec/config.yaml`: core and protocol never import `vscode`; file contents are untrusted data and never approve anything; every behavior needs a test using fakes where possible.

## Goals / Non-Goals

**Goals:**
- The user can hand over a named file in two keystrokes, with the same safety as the existing context chips.
- The assistant can read the editor's own problem list as a normal read tool.
- Nothing the UI sends is trusted: every mention is checked again on the host.

**Non-Goals:**
- Folders, symbols, URLs, git changes, automatic diagnostics in every message. See proposal.md.

## Decisions

### D1. Mentions are host state, chosen from a picker, like the other chips

Options: (a) parse `@path` out of the sent text on the host; (b) the UI sends the list of mentioned paths with each message; (c) chosen files are host state (chips), and the text is never parsed.

Chosen (c). Parsing text (a) would turn an email address or a decorator into an attachment and makes "what will be sent" invisible; (b) asks the host to trust a list that came with the message. With (c) the chips show exactly what will be attached, the same pattern as `set_attachments`, and `send` stays text only. New UI messages: `mention_search { id, query }`, `mention_add { path }`, `mention_remove { path }`; new host message: `mention_results { id, paths, incomplete }`; `PanelState.mentions: string[]` is the chips (host-owned, so hiding the tab keeps them). The `@path` the picker inserts into the text is a convenience for the reader; deleting it does not remove the chip, and typing it does not add one.

### D2. Finding files: a lister port and a pure ranking

The host gets the workspace's files from the editor's file search (`findFiles` over the whole workspace with the editor's own excludes, plus `node_modules` and `.git`, at most 2,000 results) through a small `FileListPort`; the result is cached for a few seconds so typing stays fast. A pure function ranks and filters it: secret-looking names and common binary extensions are dropped; a query matches when its characters appear in order in the path (case-insensitive); the best matches are a file name that starts with the query, then a name that contains it, then a path that contains it, then a loose match, shorter paths first; at most 8 are returned. If the file search hit its cap the result says it may be incomplete. Binary content cannot be known from a name, so the real check is made when the file is read (D3).

### D3. Attaching: the same file system as the tools, checked again

On `mention_add` the host checks what is cheap and gives feedback at once (the path text with `checkWorkspacePath`, the secret-name rule, the limit of 5) and puts the problem in the existing `contextNotice` line. On `send` it reads each mentioned file through the same `FileSystemPort` the read tools use (so links that leave the workspace, binary content, and unsaved editor text are all handled the way they already are), cuts it to what is left of the shared budget, and attaches it as a reference block of kind `file`. A file that fails to read is dropped with a notice naming the reason (as the tools do), and the message is still sent with the rest. If the path is the active file already attached as a file chip, the mention is dropped as a duplicate. Mentions are cleared after `send`.

The shared budget is the existing 20,000 characters: the active file or selection is attached first (unchanged), then each mention in order gets what is left, cut on a line boundary, with `truncated: true` and an empty body when nothing is left.

### D4. The picker is an accessible combobox in the Composer

The textarea becomes a combobox: `role="combobox"`, `aria-expanded`, `aria-controls` the listbox, `aria-activedescendant` the highlighted option, `aria-autocomplete="list"`. The picker opens when the text before the caret ends with `@` followed by non-space characters that begin at the start or after whitespace (so `me@example.com` does not open it). Searches are requested after a short pause with an increasing id, and a result whose id is not the latest is ignored. While the picker is open Enter and Tab choose the highlighted match, the arrows move it, Escape closes it, and Enter does not send; with it closed Enter sends as before. Choosing replaces the `@query` with `@path ` and posts `mention_add`. The listbox says when nothing matches and when the list may be incomplete. Composition (IME) events are respected as the Composer already does.

### D5. `get_diagnostics`: a port in the core, the policy in the tool

`DiagnosticsPort.get({ path? }) -> DiagnosticItem[]` where an item is `{ path, line, column, severity, message, source?, code? }` (workspace-relative path, 1-based position, severity `error | warning | info | hint`). The VS Code adapter reads `languages.getDiagnostics` (which reflects unsaved text), keeps only documents that are files on disk inside the workspace, and converts the position. Everything else is the tool's job, in the core, so every host gets the same rules: the input is `{ path?, severity? }` with `severity` one of `error`, `warning` (errors and warnings, the default), or `all`; a path goes through `checkWorkspacePath` and the secret-name rule (refused like a secret read); items from secret-looking files are dropped even if the adapter returned them; the rest is sorted errors first, then warnings, then the rest, by path and position; at most 50 are returned; each message is cut at 200 characters; the result starts with a count line and says how many more exist. It is a read tool with `risk: 'read'` and no approval; the card summary is `Diagnostics for <path>` or `Diagnostics for the workspace`, and the card never shows the result.

### D6. System prompt and privacy

The prompt gains one sentence: the assistant can read the editor's problems with `get_diagnostics` and should use it to find errors instead of guessing. The README's privacy note says mentioned files go to the provider like the active file, and diagnostics messages (which can quote code) are tool results sent to the provider.

### D7. Nothing new for approval

Mentions are an explicit user choice, and diagnostics is a read of what the editor already shows, so neither asks. A secret-looking file is refused in both, as for the chips and the read tools.

## Risks / Trade-offs

- [A mention attaches a file the user did not mean to] → the chip is visible before sending, with a remove button; only chosen files attach.
- [The webview sends a path it was never offered] → the host re-checks every path (D3) and never trusts the picker's list.
- [The file search is slow or truncated in a huge workspace] → capped at 2,000, cached for a few seconds, and the picker says when the list may be incomplete.
- [Picker keyboard handling breaks sending] → Enter sends only when the picker is closed; tests cover each key with the picker open and closed, and during IME composition.
- [Diagnostics messages quote secrets from code] → secret-looking files are excluded and messages are cut at 200 characters; a secret in an ordinary source file can still appear, as it could through `read_file`.
- [Diagnostics are stale or empty because the language extension is not running] → the tool says "no problems are reported", which is true of the editor but does not prove the code is correct; the description tells the assistant that.

## Migration Plan

No data migration. `PanelState` gains `mentions`; the UI and host gain new messages; old state without them reads as no mentions. Rollback is reverting the change.

## Open Questions

- Whether `@` should also offer folders later. Out of scope now; the picker and the host check are written for files.
