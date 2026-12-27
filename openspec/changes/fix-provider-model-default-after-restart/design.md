# Design

## Context

The current implementation in `packages/host/src/controller.ts` at line 243 initializes the provider with a hardcoded fallback to `'anthropic'` when no provider is explicitly configured:

```typescript
const configured = deps.settings.get('provider');
this.provider = isProviderId(configured) ? configured : 'anthropic';
```

This happens during controller construction, before the Mittr session status is checked. The controller does have access to `deps.mittr` which provides session status checking, but this is not used during initialization.

The system already has logic to handle stale Mittr selections after logout (lines 277-286), but the initial default does not consider whether a Mittr session is active.

## Goals / Non-Goals

**Goals:**
- Make the provider default to `mittr` when a user has an active Mittr session and no explicit provider is configured
- Preserve explicit user configuration (user or workspace settings) over the default
- Ensure the fix works correctly after editor restart/reload
- Maintain backward compatibility for users without Mittr sessions

**Non-Goals:**
- Changing how explicit provider configuration works
- Modifying the sign-in flow or session management
- Changing model selection logic beyond ensuring it persists correctly
- Adding new provider types or changing provider behavior

## Decisions

### Decision 1: Check Mittr session status during initialization

**Options considered:**
1. Check session status synchronously during controller construction
2. Check session status asynchronously after construction but before first use
3. Keep current behavior and only check on 'ready' message

**Chosen:** Option 2 - Check session status asynchronously after construction but before first use

**Rationale:** 
- The Mittr session status check is asynchronous (`deps.mittr.session.status()` returns a Promise)
- Checking during construction would require making the constructor async, which is a breaking change
- Checking on 'ready' is too late - the provider is already set and the UI may have rendered
- An async initialization step after construction but before the first message allows us to set the correct default without breaking the constructor signature

**Implementation approach:**
- Add an async initialization method that checks session status
- Call this method after construction but before `this.initialization` completes
- Update the provider default based on session status if no explicit provider is configured

### Decision 2: Only override default when no explicit provider is set

**Options considered:**
1. Always default to `mittr` when session is active, regardless of explicit config
2. Only default to `mittr` when session is active AND no explicit provider is configured
3. Never change the default, require users to explicitly set it

**Chosen:** Option 2 - Only default to `mittr` when session is active AND no explicit provider is configured

**Rationale:**
- Respects user's explicit configuration choice
- Matches the existing spec requirement: "In VS Code, `mittr` is the default only when no provider is explicitly configured"
- Provides the expected behavior for users who sign in to Mittr without changing the default
- Avoids surprising users who have explicitly chosen a different provider

### Decision 3: Preserve model selection across restart

**Options considered:**
1. Always clear the model on restart and let the catalog determine the default
2. Preserve the model if the provider remains the same after restart
3. Always preserve the model regardless of provider

**Chosen:** Option 2 - Preserve the model if the provider remains the same after restart

**Rationale:**
- Provides continuity for users who have selected a specific model
- Matches user expectations that their selection persists
- The existing logic already handles clearing stale Mittr models after logout
- The catalog can still override if the model is no longer available

## Risks / Trade-offs

**Risk:** Session status check adds latency to initialization
- **Mitigation:** The check is already performed on 'ready' message, so the overhead is minimal. The initialization is already async.

**Risk:** Race condition if session status changes during initialization
- **Mitigation:** The existing 'ready' handler already re-checks session status and clears stale selections, so any race is handled gracefully.

**Risk:** Users with explicit provider configuration might be confused if their provider changes
- **Mitigation:** We only override the default when no explicit provider is configured, so explicit choices are preserved.

**Trade-off:** Slightly more complex initialization logic
- **Acceptable:** The complexity is minimal and the behavior is more correct. The async initialization pattern is already used for conversation restoration.