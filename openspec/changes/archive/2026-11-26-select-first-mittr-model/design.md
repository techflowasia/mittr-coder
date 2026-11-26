# Design

## Context

The host-side chat controller owns the selected provider/model and publishes that state, along with the Mittr catalog, to the webview. It loads the catalog when Mittr is selected or when a sign-in completes, then reconciles a settings-derived model. See `proposal.md` and the `chat-panel` spec delta for user motivation and observable behavior.

## Goals / Non-Goals

**Goals:**
- Choose the first catalog alias only when a successful Mittr catalog load leaves the selection empty.
- Keep explicit valid selections, including the existing unavailable-selection behavior, unchanged.
- Keep fallback logic in the VS Code host integration, not in generic CLI/server flows.

**Non-Goals:**
- Change catalog ordering, model labels, persistence, or provider selection defaults.
- Choose a model while catalog retrieval is pending, failed, or returns an empty list.

## Decisions

1. **Apply fallback in the host controller's catalog reconciliation path.** `packages/host/src/controller.ts` already owns selected model state and handles both configured-model reconciliation and catalog loading for VS Code. Set the first alias when the successful catalog result is non-empty and the model is empty, after checking whether a configured value matches. This avoids duplicating selection behavior in the webview and ensures the model sent with prompts is the selected model. Alternative: webview-local selection; rejected because host state remains empty and prompt validation can still reject sends.
2. **Preserve existing non-empty selections unless they are configured values rejected by catalog reconciliation.** This retains deliberate in-session selection and the established behavior for a withdrawn model. The first-model fallback applies only to an empty selection after reconciliation. Alternative: always reset to the first catalog entry on refresh; rejected because it would silently override user choice.
3. **Use catalog order as the deterministic default order.** Choose `models[0].alias` from the successfully loaded catalog without sorting or filtering beyond the catalog's existing validation. Alternative: sort by label or family; rejected because it would introduce a new preference rule not provided by the account catalog.
4. **Cover initialization/reload and sign-in with shared reconciliation, and clear model state on sign-out.** Call the same selection helper after successful catalog loads in `ensureMittrModels` and `completeSignIn`. Failed loads must not trigger the fallback. An empty successful catalog keeps the model empty and retains existing no-model guidance. Sign-out clears the catalog and the selected Mittr model; the webview receives an empty model list until a later successful sign-in/catalog load selects a default.

## Risks / Trade-offs

- [Catalog order may change] → The selected default follows the order returned by the account catalog; this is explicit, deterministic for a given response, and does not affect an existing selection.
- [A controller may have a stale non-empty value] → Existing configured-model validation runs before applying the fallback; selection is only replaced when that configured alias is known not to exist.

## Migration Plan

No data migration is needed. Implement the selection at successful catalog reconciliation, add controller tests for empty selection, valid configured selection, invalid configured selection, failed/empty catalog, and explicit selection preservation, then run the local CI checks. Rollback by reverting the controller change; no persisted format changes are introduced.
