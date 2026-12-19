# Design

## Context

Acceptance on VS Code Stable 1.151.0 could not run step 8 ("Chat not opened yet"). `startChat` in `apps/extension/src/chat-startup.ts` reveals the chat on every activation and remembers nothing between activations. In Restricted Mode the quick action commands are not available. So the GIVEN of the old scenario, "the chat view has not been opened in this window", cannot be set up in a real editor.

## Decisions

### D1. Reword the scenario, do not delete it
- **Options:** (a) reword its GIVEN to "the page has not finished loading"; (b) keep it and only add a note; (c) delete it.
- **Chosen:** (a), chosen by the maintainer.
- **Why:**
  - (b) keeps a scenario about a state that cannot occur.
  - (c) leaves `editor-quick-actions` with no scenario about opening the chat. The `chat-panel` scenario "Before the page loads" covers two actions in a row, not the first fill.
  - The expected result stays the same, so no code or test has to change.
  - The heading "Chat not opened yet" is kept. `openspec validate --strict` (OpenSpec 2.0.0) reported an error for a MODIFIED requirement whose block did not contain a scenario name the current spec has ("omits scenario(s) the current spec still has"), when the heading was changed. A rename of scenarios was not tried through another mechanism. The heading is now slightly loose (the chat is revealed, its page is not loaded); the GIVEN and the requirement sentence carry the exact meaning.

### D2. State the limit in the requirement text
One sentence says the chat is always revealed on activation and that the case that can happen is a page still loading. A reader of the spec then sees why there is no "never opened" scenario.

## Evidence

- Covered by tests, not by a real editor:
  - `packages/host/src/test/controller-quick-actions.test.ts`: "an action made before the page is ready is offered again after the snapshot the page asks for", with the same id, so a page that already applied it ignores it.
  - `apps/extension/src/test/chat-startup.test.ts`: each activation reveals once.
- Not covered: a real editor where the page is still loading when the command runs. Step 8 of `docs/verification/editor-quick-actions.md` stays unreachable; this change does not claim it passed.

## Risks / Trade-offs

- The reworded scenario is as strong as the host test. A slow page in a real editor was not observed.
- If the extension later stops revealing the chat on activation, "never opened" becomes reachable again and the old scenario would need to come back.
