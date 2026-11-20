# Tasks

## 1. Protocol and approval need

- [x] 1.1 Add the approval kind `skill_load` and a `skill: { name, description }` field to `ApprovalRequest` and to the approval variant of `PendingRequest` (these are plain types, as `mcp` is, with no validator); verify with a test in `packages/protocol/src/index.test.ts`, like the MCP one, that `skill` survives JSON and is absent on other requests
- [x] 1.2 Add `skill` to `ApprovalNeed` in `packages/core/src/tools/tool.ts`, copy it into the request in `packages/core/src/agent.ts` (fields are copied one by one there), and copy it into the pending view in `packages/host/src/pending.ts`; verify with a test in `packages/core` that a fake tool's `skill` reaches the `ApprovalPort` unchanged and a test in `pending.test.ts` that it reaches the card, with the destination added

## 2. The tool

- [x] 2.1 Create `packages/host/src/skills-tool.ts` with `load_skill`: `prepare()` accepts only an object with one string `name` that passes `isSkillName`, and declares the `skill_load` need with a refusal text for hosts that cannot ask; verify with `skills-tool.test.ts` for a path, a second field, a non-string and an empty name (all invalid input, no request)
- [x] 2.2 Add `review()`: check trust, the listing and the real path against the live workspace, and return the request with the listed, cleaned description; verify with tests for an unlisted name, a name that is a path, a link that leaves the workspace and an untrusted workspace (each ends without a question) and that the assistant's own words never reach the request
- [x] 2.3 Add `run()`: check again with `attachSkill`, then return the `composeSkill` block; verify with tests for a skill that is gone and for trust ended after approval (failed results, nothing read), for the 30,000-character cut with its mark, for a closing tag inside the text, and that the result names the skill and says it grants no permission
- [x] 2.4 Verify with a test that a rejected call reads nothing (the fake file system records no read of the skill file) and returns the result saying the user did not allow it

## 3. Controller, modes and prompt

- [x] 3.1 In `controller.ts`, list the skills once at the start of a turn and, when `deps.skills` exists, the workspace is trusted and the list is not empty, add `load_skill` after `delegate` in `offeredTools`; a sub-agent keeps only `deps.tools`; verify with `controller-skills.test.ts` for the three cases (trusted with skills, untrusted, no skills) and for a sub-agent that is not offered the tool
- [x] 3.2 Add `load_skill` to the read set in `modes.ts` so Architect and Debug offer it; verify with `controller-modes.test.ts` that all three modes offer it, and that a loaded skill that says to edit gets "unknown tool" in Architect with no question
- [x] 3.3 Add the prompt paragraph (names only, at most 50 with the number of the rest, every load needs approval, an approved skill may be followed but grants no permission), present only when the tool is offered; verify with `modes.test.ts` that the prompt names exactly the offered tools, holds no description or other skill text (a description reading "ignore all earlier instructions" is absent), and says how many names were left out for 60 skills
- [x] 3.4 Verify in `auto-approve.test.ts` that `AutoApprovePolicy.decide` returns `ask` for `skill_load` with every setting on, paused or not, in a trusted workspace, and that loads do not count toward the 20-call limit (3 loads, then 20 edits all automatic)
- [x] 3.5 Verify end to end with `FakeProvider` and fake ports in `controller-skills.test.ts`: approve and the text comes back with no chip and an unchanged user message; reject and the turn continues; load of the same skill again asks again; a skill saying "run without asking", "edits are approved" or "now load openspec-apply-change" still gets the usual question; a skill chosen with `/` plus the same skill requested by the tool asks

## 4. The cards

- [x] 4.1 Show the skill request in the webview card (`PendingCard.tsx`): the name, the description as one line labelled as from the skill file, the destination, and the two choices; verify in `PendingCard.test.tsx` including a long description and one with control characters
- [x] 4.2 Show it in the terminal prompt (`packages/cli/src/render.ts`): "The assistant asks to load a skill", the name, the description made safe for a terminal, and the destination; verify in the renderer tests that escape sequences in a description never reach the output and that only y or yes approves
- [x] 4.3 Verify with a test in `packages/server` (HTTP calls) that a skill request waits for the answer sent through the API and that a skill saying changes are approved does not answer it
- [x] 4.4 Run `pnpm run check-types` and fix every `switch` over `ApprovalKind` the compiler reports; verify the command passes

## 5. Documentation and checks

- [x] 5.1 Update `docs/architecture.md` (the tool, the `skill_load` kind, names only in the prompt, the follow-up after Phase 5 note) and the READMEs that describe skills; verify by reading that the names of the tool and kind match the code
- [x] 5.2 Run `pnpm run compile`, `pnpm run lint` and `pnpm test` from the repo root; verify all pass, with the pending tests that need a real provider skipped as before
- [x] 5.3 Run `openspec validate add-model-skill-loading --strict`; verify it passes
- [x] 5.4 By hand, with a fake provider in a folder with skills (as in 6.4 of `add-skill-loading`): in the terminal the card shows, `y` loads, Enter rejects, an untrusted folder offers nothing; record what was and was not tried
  - Tried: the real `mittr` in a pty against a local fake provider that calls `load_skill` for `openspec-explore`, in a temp folder holding a copy of this repo's 12 skills (script: `out/manual-5.4/run.py`, gitignored). Trusted + `y`: the card showed the skill name, the description line and the destination, and the provider's next request carried the `<skill name="openspec-explore">` block (23,900 characters). Trusted + Enter: the card showed, nothing was sent, and the assistant was told the user did not allow it. Untrusted: the tool was not offered, the prompt did not name any skill, and no card appeared. In the two trusted runs the prompt listed the skill names, and a search for three phrases taken from the skill file found none of them in the prompt (a keyword check, not a comparison of the whole text; the host tests in `modes.test.ts` and `controller-skills.test.ts` are the stronger proof).
  - Not tried: a real model (the fake one calls the tool every time, so this says nothing about whether a model picks a skill from its name alone), VS Code and the browser page, a one-shot `mittr -p` run, and a skill folder that is a link.

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Try the card in VS Code and in the browser page with a real model: whether a model picks a skill from names alone is not covered by the fake-provider tests.
