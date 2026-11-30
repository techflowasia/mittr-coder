# Proposal

## Why

When the editor chat view or window is refreshed, or the user signs in again, the user should resume the most recently active conversation rather than land in an empty or stale chat. This makes the existing saved-history capability dependable for continuing work across reloads and sign-in transitions.

## What Changes

- Restore the most recently updated saved conversation as the current chat after a refresh or a new sign-in, when history is available and permitted.
- Keep the current conversation as the destination when the current session remains active; do not unexpectedly replace it with an older conversation.
- Define safe fallback behavior when history is disabled, unavailable, empty, or the workspace is untrusted.
- Out of scope: changing history storage format, adding cross-workspace history, or changing how users manually browse, open, or delete saved conversations.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `chat-panel`: Specify which conversation is restored after a chat refresh or a new sign-in, including fallback behavior.

## Impact

- Affects chat panel initialization and coordination with the existing saved conversation history and Mittr sign-in lifecycle.
- No new API, dependency, or persisted data format is intended.
- Roadmap: post-Phase 5 work, building on Phase 3 history persistence and the editor-only Mittr sign-in capability.
