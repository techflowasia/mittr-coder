# Proposal

## Why

Successful suggestion requests leave no diagnostic line, making it difficult to verify when one starts in the editor Output channel. Add a privacy-preserving request-start diagnostic.

## What Changes

- Emit one fixed diagnostic when an eligible suggestion request starts, and none when no request starts.
- Test request gating and ensure logs contain no conversation or provider details.
- Out of scope: changing suggestion eligibility, UI, provider behavior, or recording message content.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `next-prompt-suggestions`: add a privacy-safe diagnostic for starting a request.

## Impact

The shared host controller and its tests change; the editor's existing log adapter receives the diagnostic. No protocol or configuration changes. This is post-Phase-5 work building on the existing suggestion feature.
