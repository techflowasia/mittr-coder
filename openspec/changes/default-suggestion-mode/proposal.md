# Proposal

## Why

Suggested next prompts are currently off unless users enable them manually. MITTRAI-26 makes them available by default after Mittr sign-in and after reloading VS Code with a signed-in session, so users can discover and use them without visiting Settings first.

## What Changes

- Enable suggested next prompts by default in the VS Code extension after successful Mittr sign-in or restoration of a signed-in session on reload, when the user has not explicitly configured `suggestions.enabled`.
- Preserve explicit user-level choices across sign-in and reload. When no signed-in session exists and no preference is set, suggestions remain off. Workspace settings still cannot control the feature.
- Show the effective value in the Settings switch and retain the disclosure that eligible replies can trigger one extra request to the current chat provider with the latest user message and assistant reply. Sign-in and reload do not themselves trigger suggestion requests or write the user's preference.
- Out of scope: changing authentication, agent modes, tool approvals, suggestion eligibility or payloads, and adding suggestion support to CLI or server hosts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `next-prompt-suggestions`: Replace the unconditional off default with a signed-in default, while preserving explicit user preferences and existing reply eligibility rules.
- `settings-page`: Show the effective suggestion setting, retain the cost and data disclosure, and clarify that only an explicit user-level value can override the default.

## Impact

- Roadmap: post-Phase 5, building on editor-only Mittr sign-in described in `docs/architecture.md`.
- Affects the VS Code extension's suggestion enablement and the Settings switch it reports. Update the architecture documentation to reflect the new default.
- Verify fresh sign-in, signed-in reload, the signed-out default, and explicit opt-out across both sign-in and reload.
