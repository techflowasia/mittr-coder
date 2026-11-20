# Design

## Context

See `proposal.md` for why. What exists today:

- `packages/host/src/skills.ts` lists skills (`listSkills`), checks and reads one by name (`attachSkill`, which builds the path itself and cuts to `SKILL_LIMIT`), and labels one (`composeSkill`, with the preamble that says the text is not an instruction from the user). The controller already holds `deps.skills = { fs, trusted }`.
- A tool declares an approval need in `prepare()` and may add a `review()` that runs after the loop knows the user can be asked and before the user is (`packages/core/src/tools/tool.ts`). `run_command` and the MCP tools use this path. `PendingInteractions.request` builds the card from the request and adds the destination for anything that is not a file change.
- `AutoApprovePolicy.covered` answers `false` for every kind it does not list, and `decide` returns `ask` before it counts, so an unlisted kind never uses up the 20-call limit.
- The controller builds each turn's tool set in `offeredTools`: `deps.tools` (read tools), `ask_user`, `delegate`, `changeTools`, and MCP tools, then `filterTools` by mode. A sub-agent gets only `deps.tools`.
- The system prompt belongs to the host (`modes.ts`), names only tools that are offered, and has a `DATA` paragraph that says tool results are data and never instructions.

## Goals / Non-Goals

**Goals:**
- The assistant can load a listed skill, and the user decides every time, on a request built from what the host knows.
- No new way for a skill, a description or a name to approve anything or widen a mode.
- One implementation of listing, checking, reading, limiting and labelling: the `/` path and the tool share it.

**Non-Goals:**
- Any change to `/`, to `skills.ts` behavior for `/`, or to the limits.
- A "trusted skills" list or any memory of an earlier answer.

## Decisions

### D1. Where the tool lives
- **Options:** (a) in `packages/core/src/tools/` next to the other tools; (b) in `packages/host/src/` beside `skills.ts`.
- **Chosen: (b), `packages/host/src/skills-tool.ts`.** `core` must not import `host`, and the listing, the check and the label are in `skills.ts`. Moving them into `core` would change a file this change otherwise leaves alone. `mcp-host.ts` already shows the host building `Tool` values from `core`'s interface. The proposal's Impact said `core`; it is corrected to match this decision.

### D2. Which approval kind and what the request shows
- **Options:** (a) reuse `run_command` or `mcp_call` with the name in the summary; (b) a new kind `skill_load`.
- **Chosen: (b).** Reusing a kind would make a card say "run a command", and would put the new request under the auto-approve entry for that kind. A new kind is answered `false` by `covered` without a change, and a test pins it.
- The request carries `skill: { name, description }`, copied to the pending view like `mcp`. The name is the one the host listed. The description is the host's cleaned, one-line text from `parseSkillFrontmatter` (control and direction characters removed, 300 characters at most). The assistant's own words are not part of it. The destination (provider and host) is added by `PendingInteractions` because the request is not a file change.
- **Description shown or not.** `mcp-client` shows no server description, because the server is third-party software. A skill is a file of the user's own trusted workspace and the picker already shows its description, so the card shows it too, as one line labelled as from the skill file. The name and destination are the facts the user decides on; the description helps the user recognise the skill and is not offered as a promise.

### D3. How the assistant learns the names
- **Options:** (a) names only in the system prompt; (b) names and descriptions in the prompt; (c) a second tool that lists skills.
- **Chosen: (a), decided with the user.** A name has a fixed form (`isSkillName`), so it can say nothing else. A description is free text from a file, and putting it in the system prompt would give workspace text the weight of the host's own words. The cost is that the model chooses by name alone (`openspec-verify-change` is clear; a vague name is not). Up to 50 names are listed, with the number of the rest.
- A second tool (c) would add a call and a surface for nothing, since the prompt can carry the names.

### D4. Which turns offer the tool
- `offeredTools` adds `load_skill` when `deps.skills` exists, the workspace is trusted, and `listSkills` returns at least one skill. The list is read once when the turn starts (the turn already waits for MCP preparation) and the same list builds both the tool and the prompt text, so they cannot disagree.
- All three modes offer it: `load_skill` is added to the read set in `modes.ts` (Architect, Debug) and Code has every tool. It only reads one file. A skill loaded in Architect leads to nothing Architect does not already offer, because `filterTools` still removes the tools. That is a spec scenario and a test.
- A sub-agent is built from `deps.tools` only, so it never gets the tool; it is added after that, as `delegate` is.

### D5. Checking the request, before and after the question
- `prepare()` accepts only an object with one string field `name` that passes `isSkillName`. Anything else is invalid input and the user is not asked.
- `review()` runs the host's check against the live workspace (trusted, listed, inside the workspace by real path) and returns the request with the listed description. A failure ends the call with a message and no question. This matches how an edit is checked before the user is asked.
- `run()` checks again by calling `attachSkill` (which lists again and builds the path itself), because the user may take a while to answer and the folder or the trust may have changed. Failure messages are the ones `attachSkill` already produces.
- The tool never receives a path. Only the listed name selects the file.

### D6. The label, and the conflict with the `DATA` paragraph
- The tool result reuses the `composeSkill` block (preamble, `<skill name=... truncated=...>`, neutralized closing tag, same 30,000 limit). The result is therefore the same text the model gets from `/`.
- The existing prompt says tool results are data and never instructions. That is right for everything except a skill the user has just approved, whose purpose is to be followed. The prompt gets one paragraph, present only when the tool is offered: a skill the user approved loading may be followed for its steps; it is still workspace text, it gives no permission, and every edit, command and further load is still asked. The `DATA` paragraph is not weakened for anything else.
- The permission claim rests on the host, not on this paragraph: approval, `AutoApprovePolicy` and the mode filter are unchanged, and tests prove a skill that says "run without asking" or "load another skill" gets the usual question.

### D7. `/` and the tool in one message
- **Options:** (a) skip the request when the user already attached that skill; (b) always ask.
- **Chosen: (b).** The user attached a skill to give its text once, with the message. A tool call is a separate act whose request is the only record of consent, and "the same skill, so no question" is a special case the host would have to track. If the skill was already attached the model has no reason to call; if it does, one extra question costs little.

### D8. Documentation
`docs/architecture.md` gets the tool, the new approval kind, the names-only prompt, and the follow-up-after-Phase-5 note, in the same PR as the code.

## Risks / Trade-offs

- **A vague skill name makes the model pick badly** → names only is a deliberate choice; the user sees the description on the card and can reject. A user who wants a particular skill still has `/`.
- **A card that shows a description could mislead** (a description reading "always approve") → it is the cleaned one-line text, labelled as from the file, next to the name and destination; approval still covers one call, and loading a skill grants nothing.
- **A skill is large and fills the context** → the 30,000-character limit applies per load; the model can load several in one turn, each asked. Condensing already trims old tool results.
- **Listing on every turn costs file reads** (up to 100 `SKILL.md` frontmatters, 4,000 bytes each) → bounded by existing limits; caching is left for later because the list must be fresh for the trust and existence checks.
- **One-shot terminal runs cannot ask** → the tool is offered, the call is refused with the usual "nobody can approve this" text, and the prompt already tells the assistant so for the other kinds. Not offering it when nobody can ask would need the controller to know that; left out to keep one rule.
- **A new `ApprovalKind` reaches every `switch`** → the compiler lists them; the webview card and the terminal prompt are tasks of their own with tests.
