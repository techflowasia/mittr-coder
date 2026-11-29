# Design

## Context

See `proposal.md` for motivation and `specs/chat-panel/spec.md` for the observable behavior. The VS Code extension creates one `ChatController` lazily in `apps/extension/src/chat-view.ts` and supplies history through `historyDeps`. `ChatController` in `packages/host/src/controller.ts` owns the live conversation and currently exposes explicit history list/open actions. `ConversationStore` in `packages/host/src/history-store.ts` lists summaries newest-first and validates each loaded file. History access is already gated by the setting, workspace trust, and the presence of a workspace folder.

The controller and store are host-layer code and must remain independent of VS Code APIs. The existing `PanelPort` is the only route for publishing state to the chat view.

## Goals / Non-Goals

**Goals:**
- Reuse the existing workspace history store and its validation, ordering, and privacy gates.
- Restore at most once per controller initialization, before presenting the initial conversation state.
- Keep ordinary Mittr session refresh/status events from initiating a history restore.
- Preserve current provider/model selection and normal history semantics.

**Non-Goals:**
- Persisting a second "current conversation" pointer or changing the history file format.
- Restoring across workspaces or when history is disabled, the workspace is untrusted, or no workspace folder is available.
- Changing explicit History list/open/delete behavior.

## Decisions

### Restore at controller initialization using the existing store

Add a one-time initialization step in `ChatController` that checks the existing history dependency and its current `enabled`/`trusted` predicates, lists saved summaries, and attempts to load them in descending `updatedAt` order until a valid conversation is found. Reuse the same state hydration semantics as explicit open: restore history and transcript, convert `running`/`waiting` tool cards to `cancelled`, restore conversation identity/title/mode, and clear transient checkpoints and secret-call tracking. If no candidate loads, keep the controller's empty initial conversation. Do not surface an error for a bad candidate during automatic recovery; explicit user-open retains its current error behavior.

The first state sent to the webview must follow completion of this one-time restore so the UI does not briefly show an empty conversation and then jump. History I/O failure must be contained and leave a usable empty chat rather than preventing controller startup.

**Alternatives considered:**
- Restore from the webview: rejected because it would duplicate host history policy and expose ordering/selection decisions to the UI.
- Store a separate active-conversation ID: rejected because it introduces another persisted pointer and migration/race cases; the existing sorted history is the required source of truth.
- Restore on every sign-in/session notification: rejected because refreshes and cross-window session updates could unexpectedly replace active work.

### Treat successful sign-in as initialization only when no controller is active

The extension's controller is created lazily and retained for the chat view lifecycle. Use that initialization boundary for restoration; a later Mittr session change updates account/model state but does not invoke automatic restore. A new editor/chat controller lifecycle naturally runs the one-time restore against the current workspace. This keeps refresh, sign-out, and cross-window session synchronization from overriding an active conversation.

**Alternatives considered:**
- Add a sign-in callback that explicitly opens the latest conversation: rejected because it can race with an active chat and conflates authentication state with conversation lifecycle.

### Share hydration logic and serialize initialization with user actions

Refactor the existing explicit-open hydration into a private helper so automatic restore and user-selected open apply identical state normalization. Guard startup restoration so initial state publication and incoming UI commands cannot race; if the panel protocol cannot guarantee ordering, defer state publication/command handling until initialization settles. The implementation must ensure a deliberate New chat or explicit open that occurs after initialization is not overwritten by a late restore.

**Alternatives considered:**
- Duplicate hydration code: rejected because future schema/state normalization could diverge between automatic and manual restore.
- Allow concurrent restore and UI actions: rejected because a late disk read could overwrite user intent.

## Risks / Trade-offs

- [History store I/O can fail or be slow] → Bound restoration to the existing capped index/list and file limits, catch failures, and keep startup usable with an empty conversation.
- [A corrupt newest entry can otherwise hide a valid older conversation] → Load summaries in order and continue to the next candidate when validation fails.
- [A late restore can overwrite a new chat or explicit open] → Complete restore before publishing initial state and serialize/guard commands during initialization; verify with controller tests.
- [A saved conversation may belong to a previous account] → History is workspace-scoped and intentionally independent of Mittr identity; restore only its conversation content and never restore provider credentials or model choice.

## Migration Plan

No data migration is required. Existing saved conversations and indexes are read using the current format. Rollback consists of removing the initialization restore path; saved data remains unchanged.
