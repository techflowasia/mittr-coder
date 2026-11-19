# Proposal

## Why

The repository now keeps its workflow skills in `.agents/skills/` (shared by every vendor, with `.claude/skills/` linking to it), but Mittr cannot use them: nothing in `packages/` or `apps/` reads a skill. A user who has written a workflow once for other tools has to paste it into the Mittr chat by hand. `@file` mentions already show how to hand the assistant chosen files safely, so skills can follow the same path: the user picks one, the host reads it, and it goes with that one message.

## What Changes

- The host lists the skills of the workspace folder: each folder in `.agents/skills/` that holds a `SKILL.md` with a `name` and a `description` in its frontmatter, where `name` equals the folder name.
- The user picks a skill with `/` in the message box, the way `@` picks a file. Only a skill the user chose is attached; text that merely looks like `/name` attaches nothing.
- The chosen skill's `SKILL.md` is read through the same file system the read tools use and goes with that message as a labelled block, after the user's words. It is cut to a size limit on a line boundary and the cut is marked.
- The host checks every request itself, whatever interface sent it: the name must be one the host listed, the file must be inside the workspace (links that leave it are refused), and the workspace must be trusted.
- A skill never approves anything. Every file write and command it leads to still goes through the approval flow, and auto-approve settings are unchanged.
- Hosts without an editor (the terminal and the local server) offer the same list and the same pick.

Out of scope:

- The assistant choosing or loading a skill on its own (no `use_skill` tool, no listing of skills in the system prompt).
- Skills outside the workspace folder: user-level folders such as `~/.agents` or `~/.claude`.
- Reading `.claude/skills/` or a `.mittr/skills/` folder. `.agents/skills/` is the one source.
- Files next to `SKILL.md` (scripts, references) and the `allowed-tools` field. They are not run or applied.
- Creating, installing, editing or updating skills, and running the `openspec` CLI.
- Skills in an untrusted workspace.

Roadmap phase: `docs/architecture.md` has no phase for this. Phases 0–5 are all done, so this is follow-up work after Phase 5, built on the `@file` mentions of Phase 3 and reaching every host that Phase 5 added. The design step records that in `docs/architecture.md`.

## Capabilities

### New Capabilities
- `skill-invocation`: listing the workspace's `.agents/skills/` skills, choosing one with `/`, checking it on the host, and sending its content with the message as labelled reference material.

### Modified Capabilities

None decided yet. The `/` picker may need requirements in `chat-panel` (the webview) and `cli-host` (the terminal); the design step reads those two specs in full and settles it before the specs are written.

## Impact

- `packages/host`: a skill lister and reader beside `mentions.ts`, and the controller composing the skill block with the message (near `attachMentions` in `controller.ts`). It must not import `vscode`, and outside `src/node/` it must not use Node built-ins, so reading goes through the file system port.
- `packages/protocol`: a message and a chip type for a chosen skill, with a hand-written validator.
- `apps/webview-ui`, `apps/extension`, `packages/cli`, `packages/server`: the `/` picker and the chip, or the terminal and HTTP equivalents.
- Tests use fakes for `LLMProvider` and the host ports, and `layering.test.ts` must keep passing.
- Open for the design: a skill is written to be followed, while the project rule says file contents are untrusted data and must never approve actions. The design chooses how the block is labelled so both hold.
- No new dependencies, no new tools for the assistant, no change to approval or auto-approve.
