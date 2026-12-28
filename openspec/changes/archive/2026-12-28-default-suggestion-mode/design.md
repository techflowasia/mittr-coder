# Design

## Context

See [proposal.md](proposal.md) for motivation and [the deltas](specs/) for required behavior. The VS Code adapter currently resolves `suggestions.enabled` from the global configuration value or the static manifest default. `ChatController` reads that result independently for suggestion requests and the Settings switch. The host already has a local Mittr session-status API and refresh paths for sign-in, sign-out, and session changes.

## Goals / Non-Goals

**Goals:** Use one precedence rule for the Settings switch and the suggestion request gate. Keep the preference in VS Code user settings and keep session information behind existing host interfaces.

**Non-Goals:** Add a new protocol field, change provider selection, or introduce a second source of session state.

## Decisions

1. **Pass an explicit preference through the existing suggestion capability.** In the VS Code adapter, inspect the user-level value directly and preserve `true`, `false`, and unset as distinct inputs. Ignore workspace and folder values. Retain the manifest's static `false` as the signed-out fallback and explain the signed-in default in setting help. A static `true` would also enable suggestions for signed-out users; writing `true` at sign-in would turn a default into a saved user choice and risk overwriting `false`.
2. **Resolve the effective value in the host from preference and current session status.** The order is: absent suggestion capability → off; explicit `true` or `false` → use it; otherwise → use Mittr's `signedIn` status, falling back to off if it is unavailable. Reuse the session status already read when building panel state for the Settings switch, and use the same precedence rule when checking whether to start or show a suggestion. This works on the first state after reload, even with an explicitly configured non-Mittr chat provider. Reading the selected provider as a proxy for sign-in would fail in that case; keeping a separate sign-in cache would add synchronization work across windows.
3. **Keep session events separate from generation.** Use the existing session and configuration refresh paths to update the switch and clear or cancel suggestions when the effective value becomes off. The existing completed-turn path remains the only place that starts generation. Preserve cancellation and stale-result checks around any asynchronous session-status reads; recheck the live preference before starting or publishing so a newly saved `false` takes effect. This avoids requests on sign-in or reload and prevents delayed work from showing suggestions after an opt-out.

## Risks / Trade-offs

- A session read can finish after a setting change, sign-out, or a new turn → check the live preference and existing cancellation and generation guards before starting or publishing a request. Verify that sign-in and reload do not write the setting, and that explicit `false` blocks the first otherwise eligible reply after either event.
- Signed-in users with no saved preference can incur one extra request per eligible reply → preserve the existing eligibility rules and disclose the cost and payload in both Settings surfaces.

## Migration Plan

No configuration or session migration is needed. Existing explicit preferences take effect unchanged. Update `docs/architecture.md` alongside implementation to describe the read-time default. Rolling back the implementation restores the previous off-by-default behavior for users with no explicit preference without modifying their saved settings.
