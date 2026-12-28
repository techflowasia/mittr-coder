# Design

## Context

See proposal.md — Why. The `ChatController` constructor (`packages/host/src/controller.ts:243`) sets the provider default synchronously: `this.provider = isProviderId(configured) ? configured : 'anthropic'`. It never checks the Mittr session. The `this.initialization` promise (line 252) chains `restoreLatestConversation()` and `restoreApproval()` but does not include a session check. The `handle()` method awaits `this.initialization` before processing any message, so adding the session check there would make the provider correct before the first turn.

The `deps.mittr` port is optional — only the VS Code extension supplies it. The CLI and server hosts have no `mittr` dependency, so the session check must be skipped when `deps.mittr` is absent.

## Goals / Non-Goals

**Goals:**
- Make the provider default respect the active Mittr session when no provider is explicitly configured.
- Ensure the session check completes before the first message is handled (within `this.initialization`).
- Keep the existing behavior for explicit provider configuration unchanged.

**Non-Goals:**
- Changing how `refreshMittrSessionState()` works after initialization (sign-in, sign-out, catalog reload).
- Changing the CLI or server hosts (they have no `mittr` dependency and will continue to default to `anthropic`).
- Changing the `MittrSession` interface or the catalog logic.

## Decisions

### 1. Where to place the session check

**Options considered:**
- **A. Inside the constructor, synchronously** — rejected: `MittrSession.status()` is async, and the constructor cannot await.
- **B. Inside `this.initialization` promise chain** — chosen: `handle()` already awaits `this.initialization`, so adding the check here guarantees the provider is correct before the first message. This is the natural place because `restoreLatestConversation()` and `restoreApproval()` are already there.
- **C. Lazily on first `handle()` call** — rejected: adds a branch in the hot path and makes the initialization order less predictable.

**Chosen: B.** Add an async step to `this.initialization` that checks `deps.mittr?.session.status()` and, when no provider is explicitly configured and the session is active, sets `this.provider = 'mittr'`.

### 2. How to detect "no provider explicitly configured"

**Options considered:**
- **A. Check `deps.settings.get('provider')` again inside the async step** — chosen: simple, no new state needed. The constructor already reads it; re-reading is cheap and avoids storing a flag.
- **B. Store a `hasExplicitProvider` boolean in the constructor** — rejected: adds state for no real benefit.

**Chosen: A.** Re-read `deps.settings.get('provider')` inside the async initialization step. If it is not a valid `ProviderId`, the provider was not explicitly configured.

### 3. What to do when the session is active but the provider was not explicitly set

**Chosen:** Set `this.provider = 'mittr'` and `this.configuredMittrModel = this.model !== ''` (mirroring the constructor logic at line 245). Then let the existing `refreshMittrSessionState()` or catalog reconciliation handle model selection as it already does for the sign-in flow.

### 4. What to do when `deps.mittr` is absent

**Chosen:** Skip the session check entirely. The provider stays `anthropic` (the current default). This preserves CLI and server behavior with no changes.

## Risks / Trade-offs

- **Race with `refreshMittrSessionState()`** → The initialization step runs before any message, and `refreshMittrSessionState()` is only called from `mittr_session_changed` messages or explicit `refreshMittrModels()` calls. No race is expected because the initialization promise resolves before `handle()` processes anything.
- **Session check is async and could fail** → Wrap in a try-catch. If the session check throws, fall back to `anthropic` (the safe default) and log the error. The user can still change the provider manually.
- **Model may not be in the catalog yet** → The existing `configuredMittrModel` flag and `reconcileConfiguredMittrModel()` already handle this case. No new logic needed.