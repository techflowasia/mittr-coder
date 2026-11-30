# Design

## Context

See `proposal.md` for motivation and `specs/mittr-sign-in/spec.md` plus `specs/chat-panel/spec.md` for behavior requirements. The editor session is shared through SecretStorage and a cross-window lock, while each chat controller and catalog instance hold window-local state. The host package must remain independent of VS Code APIs; editor events must enter through host ports/adapters.

## Goals / Non-Goals

**Goals:**
- Propagate session changes to active chat controllers in the current editor window.
- Reconcile provider status, catalog, and selected model against the newest stored session.
- Prevent stale asynchronous catalog results from restoring state for an older session.
- Keep all token material inside session storage and host-side auth code.

**Non-Goals:**
- Polling the gateway or adding a new auth service/dependency.
- Changing the shared token storage format or cross-window refresh-lock protocol.
- Forcing catalog refreshes for unrelated settings or non-Mittr providers.

## Decisions

1. **Use SecretStorage change notifications as the cross-window signal.** Subscribe in the VS Code adapter to the editor's secret-storage change event for the Mittr session key, then notify active chat views/controllers through an editor event port. The handler must re-read session status from storage rather than infer signed-in state from the event. This avoids polling and does not put tokens in the event payload. Alternative considered: periodic polling, rejected because it adds latency and recurring work while the editor is idle.

2. **Keep orchestration in the host controller.** Add a session-changed input/action to the host controller. On notification, read the current session; if signed out, clear catalog and Mittr selection and publish updated status. If signed in, refresh the catalog, reconcile the model using existing selection rules, then publish one coherent state update. This keeps VS Code-specific event subscriptions in the extension and product behavior testable through host fakes. Alternative considered: implement state changes solely in the webview, rejected because it cannot securely access session state and would duplicate host logic.

3. **Guard catalog reconciliation against races.** Associate each session-change handling attempt with a monotonically increasing generation. Before applying a catalog result, verify the generation is still current and the session is still signed in. A later sign-out or sign-in therefore invalidates older in-flight results. Alternative considered: cancel the HTTP request, rejected as the sole protection because fetch cancellation may not prevent a response already resolving from being applied.

4. **Treat catalog refresh failure as distinct from sign-out.** Preserve the latest signed-in status and existing catalog/selection where they belong to the same account; do not choose a default from a failed load. Account identity comparison is constrained to non-secret display/session metadata available to the host; if no reliable account identity exists, clear account-specific catalog on any session replacement before reloading. Do not compare or expose token values to the webview.

5. **Subscribe and dispose with chat-view lifecycle.** Register the session-change listener when the extension activates the view integration and dispose it with the extension/view resources. Avoid one global listener per webview unless each controller has independent disposal. Alternative considered: a permanent listener per view, rejected due to duplicate refreshes and lifecycle leaks.

## Risks / Trade-offs

- [SecretStorage change events may be editor/platform-dependent across windows] → Verify actual VS Code API guarantees; add an integration-level fallback only if the supported API does not propagate cross-window changes. Do not silently introduce high-frequency polling.
- [Several storage events can arrive during refresh or sign-in] → Coalesce handling and use generation checks so only the newest session/catalog result is published.
- [A failed catalog request can leave stale account-specific entries visible] → Retain entries only when the host can establish they belong to the same account; otherwise clear them while retaining signed-in status and show retry guidance.
- [A session may change after the final status check but before publish] → Re-check the generation before publishing and handle the subsequent storage event as the authoritative update.

## Migration Plan

No storage migration is required. Deploy the extension with the new event subscription and host action. On rollback, the previous behavior remains safe but an already-open view may require reload to observe cross-window session changes.
