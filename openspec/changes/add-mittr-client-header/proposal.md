# Proposal

## Why

Mittr needs to distinguish requests from different releases of the editor extension when investigating API problems. This extends the post-Phase 5 Mittr sign-in work described in `docs/architecture.md`.

## What Changes

- Send exactly one `X-Mittr-Client: <name>/<version>` from the installed extension manifest on every direct Mittr request under `/v1/`, `/desktop/` and `/auth/desktop/`, including retries.
- Scope identity to the selected Mittr origin and prevent forwarding it across origins. Preserve authentication and streaming.

Out of scope: browser navigation, third-party providers, CLI and web sign-in, user identifiers, settings, backend analytics and authorization changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mittr-sign-in`: identify the installed client throughout the editor's Mittr session and gateway calls.

## Impact

Extension activation supplies metadata to the host's Mittr HTTP paths. Update host and extension tests and the API documentation. The header is informational; servers must continue accepting older clients without it.
