# Proposal

## Why

Mittr Code shows its chat only when the person clicks the Activity Bar icon or runs "Mittr Code: Open Chat". A new user who installs the extension sees nothing happen, and the only startup reveal today is for a recovered pending approval. Separately, running Open Chat again while an approval is pending can leave keyboard focus away from the safe Reject button, because the editor may hand focus to the page after the page has already placed it.

An earlier unmerged branch implemented both behaviors. This change ports them onto the current `develop` and reconciles them with the existing approval-recovery contract instead of merging that stale branch.

## What Changes

- On every activation (new profile, application restart, Reload) the extension reveals and focuses the existing chat view at its editor-managed location, without relocating it or creating a second chat. A failed reveal is reported and retried only on the next activation. Legacy "introduced" markers no longer suppress it.
- The reveal runs after interrupted-approval recovery has been checked, so a recovered proposal is already in the first snapshot the page receives. The recovery step no longer reveals the chat on its own; the single activation reveal covers it.
- The host sends a UI-only `focus_chat` message after an editor reveal of an already-loaded page. The page answers it by restoring the safe default focus (Reject for a pending approval) without changing conversation state, answering a request or running an action.
- The composer takes keyboard focus only when it mounts enabled, never merely because approval state changed.
- `docs/architecture.md` and the affected specs are updated so the documented startup rule matches the new behavior.

Out of scope: the new Activity Bar logo, the Insiders test configuration, and any packaging, version or publishing change. Nothing here is released by this change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `chat-panel`: the chat is revealed on every activation; opening it never starts an authenticated action; revealing it restores the safe approval focus; the composer focuses only on mount.
- `approval-recovery`: a recovered pending proposal is shown, with Reject focused, through the activation reveal rather than a recovery-specific reveal.

## Impact

- `apps/extension/src/extension.ts`, `apps/extension/src/chat-view.ts`, new `apps/extension/src/chat-startup.ts`
- `packages/protocol/src/index.ts` (new host-to-page message `focus_chat`)
- `apps/webview-ui/src/App.tsx`, `state.ts`, `components/MessageList.tsx`, `PendingCard.tsx`, `Composer.tsx`
- Tests: `chat-startup`, `approval-recovery`, `extension` (extension host); `App`, `PendingCard`, `Composer` (webview)
- `docs/architecture.md`, `apps/extension/README.md`
- User-visible: the chat appears on every launch and Reload. Version 0.11.6 does not do this; the behavior ships only in a later release.
