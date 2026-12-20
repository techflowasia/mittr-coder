# Design

## Context

`clarify-quick-action-chat-startup` was archived with a 506-character requirement in its delta. `openspec validate --strict` warns above 500, so the sentence was shortened by hand in the main spec only. The two now differ, and the shorter sentence ("The chat is revealed on every activation, so only its page can still be loading.") is also wrong in one case: `startChat` in `apps/extension/src/chat-startup.ts` does not retry a failed reveal, so the chat is not revealed on every activation when that reveal fails.

## Decisions

### D1. Base the sentence on what the action does, not on activation
- **Options:** (a) keep the activation wording; (b) "The extension reveals the chat when it activates, so an action normally meets a page that is still loading, not a chat that was never opened."; (c) "An action opens the chat itself, so the case to handle is a chat page that has not finished loading."
- **Chosen:** (c), chosen by the maintainer.
- **Why:**
  - (a) is false after a failed startup reveal.
  - (b) still depends on activation and needs "normally" to stay true.
  - (c) rests on `ChatViewProvider.quickAction`, which calls `focus()` itself after it asked the controller to keep the fill for a page that loads later.
- Length: the requirement is 417 characters, under the 500 limit. The three candidates were checked with `openspec validate --strict` in a temporary copy: (a), (b) and (c) pass; the archived 506-character form does not.

### D2. Keep the scenario heading, change its GIVEN
The heading "Chat not opened yet" is kept: OpenSpec 2.0.0 reported "omits scenario(s) the current spec still has" when a MODIFIED block did not contain a scenario name of the current spec, and no other way to rename one was tried. The GIVEN becomes "the chat page has not finished loading", which no longer says the chat view was revealed earlier. The heading is slightly loose; the GIVEN and the requirement sentence carry the exact meaning.

### D3. The earlier archived delta is not edited
`openspec/changes/archive/2026-12-19-clarify-quick-action-chat-startup` stays as archived. This change replaces its sentence in the main spec; after this change is archived, the main spec and the newest archived delta carry the same text.

## Evidence

- `ChatViewProvider.quickAction` (`apps/extension/src/chat-view.ts`): asks the controller for the fill first, then calls `focus()`.
- `packages/host/src/test/controller-quick-actions.test.ts`: "an action made before the page is ready is offered again after the snapshot the page asks for", with the same id.
- `apps/extension/src/test/chat-startup.test.ts`: "a failed reveal is reported with the manual command, not retried, and does not throw".
- Not covered: a real editor with a slow page, or a failed startup reveal. Acceptance step 8 in `docs/verification/editor-quick-actions.md` stays unreachable and is not claimed.

## Risks / Trade-offs

- The sentence is only as strong as the tests above; a slow page in a real editor was not observed.
- If a later change makes `quickAction` stop opening the chat, the sentence becomes wrong and must change with it.
