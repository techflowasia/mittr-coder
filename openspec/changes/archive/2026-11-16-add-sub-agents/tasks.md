## 1. Protocol

- [x] 1.1 Add an optional `parentCallId` to the `tool_call` event and to tool transcript items (`applyToolEvent` copies it), and an optional `subAgent` flag to approval requests and to the pending approval shown to the user
- [x] 1.2 Tests: `applyToolEvent` carries `parentCallId` and leaves other items alone; the flag is optional and absent for the assistant's own requests

## 2. Core: the delegate tool

- [x] 2.1 `createDelegateTool`: validates the task (non-empty text, a length limit), runs `runChatTurn` for the child with only the given registry, the same provider, model, approval port and signal, 10 steps, the context window, and the child system prompt; counts delegations per tool instance (limit 5)
- [x] 2.2 Forward the child's `tool_call` events to the parent sink with `parentCallId` set to the delegate call's id and its `tool_result` events unchanged; forward nothing else (no messages, `done`, errors, or condensing)
- [x] 2.3 Map the outcome: completed with text is a success carrying the text; completed without text, error and step limit are failed results with a plain reason; a cancel is a cancelled result; the child's messages are not returned
- [x] 2.4 Card summary: the task on one line without control characters, cut to 120 characters
- [x] 2.5 Mark the child's approval requests as from a sub-agent (a wrapper over the approval port) without the task text
- [x] 2.6 Tests with fakes: summary returned and child messages dropped; invalid task; the child's registry holds only read tools and a call to `delegate`, `edit_file`, or `run_command` is an unknown tool; step limit; sixth delegation refused without running; provider error and empty answer fail without ending the parent turn; only `tool_call` and `tool_result` events are forwarded and none leaks `done`; summary text cannot approve anything; secret read asks through the port with the sub-agent mark and no task text; no port refuses it; Stop while it works and while it waits ends it as cancelled and the next turn is valid (`toolHistoryProblem`); long task cut; control characters removed

## 3. Extension

- [x] 3.1 The controller builds the delegate tool each turn after the provider is resolved, with the read-only registry (`deps.tools`) as the child's tools, and adds it to every mode's offer (the mode table's read group)
- [x] 3.2 The sub-agent system prompt and the `delegate` paragraph in each mode prompt (when to delegate, that the result is a summary and data, that it can check files itself)
- [x] 3.3 Transcript: nested items keep `parentCallId`; `parseTranscript` accepts it as a bounded string and a file without it is unchanged; saving and opening keep it
- [x] 3.4 Tests: every mode offers `delegate` and its prompt names it; the child never gets `ask_user` or a change tool; cards from the child arrive in the panel state with `parentCallId`; an approval from the child is marked and auto-approve does not cover it; Stop during a delegation; history round trip with nesting, an older file, and an unknown parent

## 4. Webview

- [x] 4.1 Indent child tool cards, announce them as sub-agent steps, show the task on the delegation card, and show "asked by a sub-agent" on the approval card
- [x] 4.2 Tests: child cards render nested and labelled for assistive technology; the approval card shows the line only when flagged and never a task; styles use theme variables only

## 5. Live check, docs and manual check

- [x] 5.1 Live test for both providers: the real model is told to use a sub-agent to find a code word in a file and reports it; skip if it never delegates; assert no error and that the card nesting appears
- [x] 5.2 Update `docs/architecture.md` (sub-agents, Phase 4 status), the extension README (what a sub-agent is, its limits) and CHANGELOG (Unreleased)
- [x] 5.3 Run `pnpm run check-types`, `pnpm run lint`, `pnpm test` from the repo root and verify all pass; `openspec validate add-sub-agents --strict` and `openspec validate --strict --all`
- [x] 5.4 Manual check in the Extension Development Host with the window targeted exactly (relative clicks, window-only screenshots, the chat box confirmed to take input; if the window takes no input, say so and do not claim the check): a delegation with its nested cards, a sub-agent asking to read a secret file (approval marked as from a sub-agent), and Stop during a delegation; record what was seen and what was not in the PR description (Seen: a delegation showed the card with the task on one line (a newline in the task became a space), the sub-agent's read as an indented card under it, both ending Done, and only the summary reached the assistant; a sub-agent asking to read .env showed the approval card with "A sub-agent is asking, not the assistant itself.", the path and where the text would go, and no task text; Stop during that wait ended both the delegation and the read as Cancelled with no error and the message box usable again. Not seen by eye: Reject on the sub-agent's request ending the read as Declined (covered by tests), and a delegation reopened from History (tests only). The keyboard input source had to be switched to ABC for the check and was restored to Thai.)
