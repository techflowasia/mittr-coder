# Proposal

## Why

The user can already hand the assistant a skill by choosing it with `/` (`skill-invocation`). The assistant cannot do it for itself: when a task fits a skill the user did not think of (for example, the user asks to "propose a change" and does not know `openspec-propose` exists), the assistant has no way to find or read it. Many tools let the model load a skill when it fits. The user asked for the same here, with the user still deciding each time, because a skill is text written in the workspace and the project rule is that file contents are untrusted data and never approve anything.

## What Changes

- A new tool for the assistant, `load_skill`, takes a skill name and returns that skill's `SKILL.md` as the tool result, in the same labelled form that `/` uses (named, marked as coming from the workspace, not an instruction from the user, granting no permission).
- **Every call asks the user first.** The request shows the skill's name and its description as the host read them (never words the assistant wrote), and the choices to approve or reject. There is no "remember this answer", and no auto-approve setting covers it. A rejected call returns a result saying the user did not allow it, and the turn continues.
- The host checks the name itself, as it does for `/`: the name must be one the host listed for this workspace, the path is built by the host, the file must be inside the workspace by its real path, the text is cut to the same 30,000-character skill limit, and the workspace must be trusted.
- The assistant has to be able to know which skills exist. How it learns that (names in the system prompt, in the tool description, or a way to list them) is decided in the design, because a description comes from a workspace file and is untrusted.
- Hosts without an editor (the terminal and the local server) get the tool too, and ask through their own approval prompt.
- The `/` picker is unchanged. A skill the user chose for a message is still attached the way it is now, with no request.

Out of scope:

- Loading a skill without asking the user, in any form: no auto-approve entry, no "always allow this skill", no skill that is loaded on the strength of the user having attached another.
- A sub-agent loading a skill. A sub-agent keeps only the read tools.
- Skills outside `.agents/skills/` of the workspace folder (user-level folders, `.claude/skills/`, `.mittr/skills/`), and untrusted workspaces.
- Files next to `SKILL.md` (scripts, references), the `allowed-tools` field, and running anything a skill names. Only `SKILL.md` is read.
- Loading more than one skill in one call, and reading a skill with ranges or paths: the tool takes a name only.
- Creating, installing, editing or updating skills.
- Changing the size limit, the listing rules, or the `/` picker.

Roadmap phase: `docs/architecture.md` has no phase for this. Phases 0–5 are done, so this is follow-up work after Phase 5, built on `add-skill-loading` (`skill-invocation`), the approval flow of Phase 2 and the modes of Phase 3. The design step records that in `docs/architecture.md`.

## Capabilities

### New Capabilities

None. The behavior belongs to existing capabilities.

### Modified Capabilities

- `skill-invocation`: the assistant can load a listed skill with a tool, after the user approves that call. The requirement that a skill is attached only when the user chose it from the picker is narrowed to the `/` path; the requirements on the host check, the limits and the trusted workspace apply to the tool as well; the rule that a skill never approves anything covers a skill the assistant loaded.
- `tool-approval`: a new kind of request for loading a skill, showing the skill's name and description from the host; it covers one call only.
- `auto-approve`: no setting covers loading a skill, whatever the user turned on.
- `agent-modes`: which modes offer the tool, and that the prompt names the tool only where it is offered.
- `sub-agents`: a sub-agent is not offered the tool (stated explicitly, since it is a new tool).

The design step reads `chat-panel` and `cli-host` in full and settles whether the approval card and the terminal prompt need requirements of their own.

## Impact

- `packages/protocol`: a new approval kind, with the skill's name and description on the request and on the pending approval (plain types, no validator, as for `mcp`).
- `packages/core`: the approval need and the loop (`agent.ts`) carry the skill field into the request; no new tool lives here.
- `packages/host`: `skills.ts` already lists and reads skills; a new `skills-tool.ts` builds the `load_skill` tool from it, the controller offers it with the `skills` dep it already has and per mode (`modes.ts`), and the system prompt names it only where it is offered. `AutoApprovePolicy.covered` already answers `false` for any kind it does not list; a test must pin that for the new kind.
- `apps/webview-ui`, `packages/cli`: the approval card and the terminal prompt show the new kind. Any `switch` over `ApprovalKind` must handle it (the compiler finds them).
- Tests use fakes for `LLMProvider` and the host ports, including a skill whose text says to run without asking, and `layering.test.ts` must keep passing.
- Open for the design: how the assistant learns the skill names without trusting descriptions, whether Architect and Debug offer the tool, and what happens when the user also attached a skill with `/` in the same message.
- No new dependencies and no change to the `/` picker, to approval for other tools, or to auto-approve settings.
