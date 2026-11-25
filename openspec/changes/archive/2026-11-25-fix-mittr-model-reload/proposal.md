# Proposal

## Why

When the chat is reloaded with Mittr selected, the shared model setting can contain a model intended for another provider. The Mittr picker then shows that model as unavailable instead of prompting the user to choose an available Mittr model. New VS Code users should also start with Mittr as their default provider without overriding an explicitly configured provider.

## What Changes

- Default the VS Code chat to the Mittr provider when no provider is explicitly configured; preserve any explicitly configured provider.
- Reconcile the configured model with the signed-in account's Mittr catalog when the chat initializes or the catalog becomes available after sign-in.
- Keep a configured alias that is present in the catalog; otherwise leave the Mittr model unselected so the user can choose one.
- Preserve the existing unavailable-model indication for a model explicitly selected in the current session that is subsequently withdrawn. Do not infer that a model is invalid from a failed catalog load.
- Cover the VS Code default, explicitly configured providers, initialization, sign-in, catalog failure, and explicit selection with automated regression tests; verify CLI and server defaults are unchanged.
- Out of scope: changing CLI or server provider defaults, persisting separate model selections per provider, changing authentication or the catalog API, and redesigning the model picker.

This is a follow-up to **Phase 1 — MVP chat**, extending its provider/model selection for the later Mittr integration.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `chat-panel`: Default the VS Code chat to Mittr when no provider is explicitly configured, and define how a configured model is reconciled with the Mittr catalog on initialization instead of always displaying the shared model setting unchanged.

## Impact

VS Code extension settings and provider initialization, the chat host's model initialization and Mittr catalog handling, their tests, and the chat-panel specification are affected. The default provider changes for VS Code users who have not explicitly configured one; CLI and server defaults remain unchanged. No protocol or external API changes are intended. An initial implementation was made before this change was created and must be reviewed against the resulting specifications and tasks.
