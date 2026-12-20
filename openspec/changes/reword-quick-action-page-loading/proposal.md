# Proposal

## Why

The change `clarify-quick-action-chat-startup` (archived 2026-12-19) added one sentence to the requirement "A quick action prepares a message and never sends it". The archived delta and the main spec do not carry the same sentence: the delta has a 506-character requirement that fails `openspec validate --strict` (limit 500), so the main spec was shortened by hand to "The chat is revealed on every activation, so only its page can still be loading."

That sentence says more than the code guarantees. In `apps/extension/src/chat-startup.ts` a failed reveal on activation is reported and **not retried** (test "a failed reveal is reported with the manual command, not retried, and does not throw"), so the chat is not always revealed on every activation. The reason a quick action meets a page that is still loading is a different one: the action opens the chat itself (`ChatViewProvider.quickAction` calls `focus()`), and the fill is kept for a page that loads later.

## What Changes

- Replace the added sentence with: "An action opens the chat itself, so the case to handle is a chat page that has not finished loading." It does not mention activation, so it stays true when the startup reveal failed.
- Reword the GIVEN of the scenario "Chat not opened yet" to "the chat page has not finished loading". The heading is kept (see `design.md`); the WHEN and THEN are unchanged.
- The main spec and the delta archived for this change will carry the same sentence, and the requirement stays under 500 characters (417).

No product code, manifest or behavior changes.

## Capabilities

### Modified Capabilities

- `editor-quick-actions`: one sentence and one GIVEN in the requirement "A quick action prepares a message and never sends it".

## Impact

- `openspec/specs/editor-quick-actions/spec.md` only, after archive.
- The delta archived under `clarify-quick-action-chat-startup` keeps its original, longer wording. It is history, and this change replaces it.
