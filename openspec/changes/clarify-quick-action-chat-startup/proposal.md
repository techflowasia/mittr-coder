# Proposal

## Why

The scenario "Chat not opened yet" in `editor-quick-actions` says the chat view "has not been opened in this window". That state cannot be reached in a real editor: the extension reveals the chat on every activation (`apps/extension/src/chat-startup.ts`), and in Restricted Mode no quick action is available at all. Real-editor acceptance step 8 on VS Code Stable 1.151.0 could therefore not be run (`docs/verification/editor-quick-actions.md`). The scenario describes a precondition nobody can set up, and its only evidence is a host test, which the scenario does not say.

## What Changes

- Reword the scenario's GIVEN to the state that does happen and that the tests cover: the chat page has not finished loading when the action runs. The expected result is unchanged: the pinned chip and the prompt appear once the page has loaded, and only once.
- Say in the requirement that "the chat was never opened" is not a state of a running extension, so no scenario is written for it.
- Record what evidence exists for the reworded scenario (host and extension tests) and what does not (a real editor).

No product code, manifest or behavior changes.

## Capabilities

### Modified Capabilities

- `editor-quick-actions`: the requirement "A quick action prepares a message and never sends it" has one scenario's GIVEN reworded and one explanatory sentence added.

## Impact

- `openspec/specs/editor-quick-actions/spec.md` only, after archive.
- No code, test, docs or release change.
