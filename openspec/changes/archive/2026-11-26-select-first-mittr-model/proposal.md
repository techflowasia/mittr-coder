# Proposal

## Why

After the VS Code chat view is refreshed or reloaded, a signed-in user with the `mittr` provider may have no model selected when the configured default is absent or was cleared during catalog reconciliation. Since the chat requires a model to send a prompt, this leaves the composer unusable until the user manually chooses one. Selecting the first available catalog model when no model is selected restores an immediately usable default while preserving deliberate model choices.

## What Changes

- When the Mittr model catalog has loaded successfully and the current model is empty, automatically select the first available model.
- Preserve an existing valid selection and do not choose a fallback until the catalog has loaded successfully.
- If the catalog has no available models, keep the model empty and retain existing setup guidance.
- Scope this behavior to the VS Code chat; CLI and server provider behavior is out of scope.

This is post-Phase 5 maintenance to the editor-only Mittr sign-in and chat experience described in `docs/architecture.md`; it does not change the roadmap phases or architecture decisions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `chat-panel`: Specify that VS Code selects the first catalog model after a successful Mittr catalog load if no model is currently selected, including after view reload, while preserving valid selections.

## Impact

- Specification: `openspec/specs/chat-panel/spec.md` (delta in this change).
- Likely implementation: Mittr catalog/model reconciliation in `apps/extension` and/or `apps/webview-ui`; exact ownership will be determined during design.
- Tests: catalog initialization/reload and preservation of existing selections.
- No API, dependency, storage-format, or non-VS-Code host changes are intended.
