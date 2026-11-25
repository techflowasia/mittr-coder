# Design

## Context

See `proposal.md` for motivation and the `chat-panel` delta for behavioral requirements. VS Code contributes default provider and model settings in `apps/extension/package.json`; its settings adapter returns effective VS Code configuration, including those defaults. The shared host controller also serves other hosts, so its fallback must not be changed globally. The Mittr catalog is account-specific and can fail to load. An initial reconciliation implementation already exists and must be reviewed against this design.

## Goals / Non-Goals

**Goals:** Keep provider defaults host-specific, reconcile only an initial settings-derived Mittr model against a trustworthy catalog result, and preserve explicit choices and configuration.

**Non-Goals:** Introduce provider-specific persisted model settings, alter authentication or catalog APIs, change CLI/server defaults, or redesign the picker.

## Decisions

### Set the default at the VS Code boundary

Change the VS Code manifest's `mittrCoder.provider` default to `mittr`, letting VS Code's configuration precedence retain explicit user and workspace values. Keep the shared controller fallback and CLI/server configuration unchanged. Update the setting description and extension default tests accordingly. The shared model default remains unchanged; a Mittr selection reconciles it against the catalog.

Alternative: change the controller fallback globally. Rejected because it affects hosts that do not support Mittr sign-in. Another option is inspecting explicit VS Code configuration in the adapter; changing the manifest default is simpler and also makes the Settings UI accurately show the effective default.

### Reconcile only after a successful catalog result

Mark an initial non-empty model read from settings while Mittr is selected as pending reconciliation. On a successful account catalog load, including an empty result, compare its exact alias against the returned models. Keep a match; otherwise clear the in-memory selection and let the existing picker prompt for a choice. Do not write back to the shared setting. Apply the same reconciliation after successful sign-in catalog loading, and use a previously successfully loaded catalog when appropriate. Failed loads and signed-out states do not establish invalidity; keep reconciliation pending for a later successful load.

Alternative: clear every configured model immediately. Rejected because it discards valid configured Mittr aliases and treats an unavailable catalog as evidence. Automatically choosing the first model is rejected because catalog ordering is not an explicit user preference.

### Protect explicit selections and asynchronous boundaries

An explicit model/provider selection supersedes pending initial reconciliation. Before applying an asynchronous catalog result, verify that the provider and pending initial model still correspond to the request; never overwrite a newer user selection. Ensure catalog data used for reconciliation belongs to the current session/environment, including when sign-out or an environment change occurs during a load. Preserve the unavailable indication for an explicitly selected model that is withdrawn.

Alternative: reconcile on every state refresh. Rejected because it can silently erase a later explicit selection and turn a temporary catalog failure into a destructive change.

### Distinguish sign-in sessions from token rotation

Generate an opaque random local session ID for each successful sign-in, store it inside the existing secret, and preserve it when tokens refresh. Compare this ID and environment on secret-change events: invalidate the account catalog on sign-out, sign-in replacement, or environment change, but not on token rotation. Do not expose the ID to the webview or logs. Legacy secrets without an ID remain readable; treat their identity as unknown and invalidate conservatively on secret changes until a fresh sign-in establishes an ID. Avoid deriving identity from tokens or display names. Verify concurrent secret-change events and refresh do not create reload loops or accept stale catalog results.

## Risks / Trade-offs

- [An existing VS Code user without an explicit provider sees Mittr instead of Anthropic] → Keep explicit settings untouched and describe the default change in release notes; users can set Anthropic explicitly.
- [A catalog failure temporarily leaves a settings-derived model visible] → Do not treat failure as an empty successful catalog; retry through existing load paths and reconcile on success.
- [Late catalog responses could apply to a different selection, session, or environment] → Guard the controller result and invalidate stale catalog loads when session or environment changes; add race regression tests.
- [The existing initial implementation or tests do not cover all paths] → Review it against the spec and test initialization, sign-in, empty and failed catalogs, explicit selection, concurrent changes, and unchanged CLI/server defaults.

## Migration Plan

Ship the VS Code manifest default and host reconciliation together. No settings are migrated; existing session secrets without an ID remain readable, and a new sign-in writes the optional local ID. On rollback, older versions ignore the extra field; explicitly configured settings remain intact. Validate with extension and host regression tests, plus repository compile and test commands.
