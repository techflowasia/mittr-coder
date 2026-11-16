# Design

## Context

The controller builds a tool registry for every turn (`offeredTools`: workspace read tools and diagnostics, `ask_user`, then the edit and command tools in `changeTools`) and a fixed system prompt. The core loop treats any name that is not in the registry as an unknown tool and returns it to the model as a failed result; nothing is prepared or asked about. So the filter can live entirely in the host.

## Decisions

### D1. Where the limit is enforced
- Options: (a) only the system prompt; (b) filter the offered registry in the host; (c) a "mode" concept inside the core loop.
- Chosen: (b). A prompt is a request and the model can ignore it. Filtering the registry gives a hard limit with no core change and no new refusal path. (c) adds a core concept that the host already covers.

### D2. The mode table
- Options: a table of allowed tool names per mode, or a per-tool "modes" field on each tool.
- Chosen: a table in the extension (`modes.ts`): `code` = all; `architect` = `read_file`, `list_files`, `search_files`, `get_diagnostics`, `ask_user`; `debug` = architect plus `run_command`. Tools stay unaware of modes. A test checks that every name in the table is a real registered tool, and that the filtered registry has exactly the allowed names.

### D3. Debug includes `run_command`
- Options: Debug reads only, or Debug may run commands.
- Chosen: may run commands, because debugging usually means running tests. Each command still needs approval (or the user's own auto-approve entry). Edits stay out, so a mode that investigates cannot change files.

### D4. The prompt
- Options: one prompt for all modes plus a mode line, or a prompt built from sections.
- Chosen: built from sections. Only the paragraphs for tools the mode has are included, plus one paragraph stating the mode and what it is for ("you cannot change files in this mode; if a change is needed, describe it and tell the user to switch to Code"). This avoids a prompt that tells the model about tools it does not have. A test checks that the prompt names every offered tool and no tool that is not offered.

### D5. Where the mode lives and when it can change
- Chosen: host state (`PanelState.mode`), like the model. A `set_mode` message is ignored while a reply is running (including while a request is pending), so a turn never changes its tools halfway. New chat sets Code. Opening from History sets the saved mode. The webview never decides the allowed tools.

### D6. Saving
- Options: bump the saved version, or add an optional field.
- Chosen: an optional `mode` field with the version unchanged. A file without it, or with an unknown value, opens in Code, so older files keep working. Older versions of the extension ignore the field.

### D7. History that mentions tools the mode lacks
- After switching from Code to Architect, earlier messages hold calls to `edit_file`. They stay in the history as they are. The risk is a provider that rejects a request whose history names a tool that is not offered. Both supported providers accept it as far as known, but this is checked with a live test for each provider rather than assumed.

## Risks

- A provider may reject history with calls to tools that are no longer offered (D7). Mitigation: live test; if one rejects, fall back to a note in place of those calls when sending.
- The model may not follow the mode paragraph and ask for a tool it lacks. That is harmless: it gets an unknown-tool failure and can answer in text.
- Users may expect Architect to be able to write plan files. It cannot; the paragraph tells the model to describe the plan in the chat.
