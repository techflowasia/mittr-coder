# Design

## Context

See proposal.md for motivation. What the code does today (v0.11.6):

- `ChatViewProvider` makes one `ChatController` on first use and keeps it for the window (`apps/extension/src/chat-view.ts`, `ensureController`). The view is registered with `retainContextWhenHidden`.
- When the view is disposed, `onDidDispose` only detaches it from `ForwardingPort` (`chat-view.ts:182`); the controller keeps running and a view that appears later starts from the controller's state.
- `ChatController.dispose()` runs only from `ChatViewProvider.dispose()`, which is a subscription of the extension, so it runs when the extension is deactivated (window closed or reloaded). It stops MCP servers, clears checkpoints, aborts the turn, cancels pending interactions and saves the conversation (`packages/host/src/controller.ts:365`).
- The auto-approve pause is `policy.paused` on the controller; nothing resets it when the view is hidden or disposed.
- On the next start the controller restores the newest saved conversation (`restoreLatest: true`, `historyDeps`) when history is enabled, the folder is open and the workspace is trusted. A supported file proposal that was pending can also be recovered (`approval-recovery`).
- `package.json` contributes the container `mittr` titled "Mittr Code" holding one webview view `mittrCoder.chat` named "Chat".

## Goals / Non-Goals

**Goals:**
- Every statement in the touched requirements is true of the shipped app.
- One term for the thing whose end triggers cleanup, used the same way in every spec.

**Non-Goals:**
- Changing behavior. If a corrected statement turns out to describe behavior the team does not want, that is a separate change.
- Rewording requirements that are already accurate, even where the wording is dated.

## Decisions

**D1. What replaces "the tab closes".**
Options: (a) "the view is closed"; (b) "the editor window is closed"; (c) "the chat session ends".
Chosen: (c), always followed by an example, "for example, the editor window is closed" in requirements and "WHEN the editor window is closed" in scenarios. (a) is false: closing the view ends nothing. (b) alone is true for the editor but ties host-agnostic specs (`tool-approval`, `ask-user-tool`, `change-checkpoints`) to one host, while `mittr` in a terminal and `mittr serve` also dispose the controller when their process ends. (c) is host-neutral and each scenario stays testable through its editor example.

**D2. Where the next-window behavior is stated.**
Options: (a) repeat the restore rules in `chat-panel`'s close-window scenario; (b) state only the outcome there and point to the existing restore requirement.
Chosen: (b). The scenario says what the person sees (latest saved conversation, or empty when history is off, unavailable or has nothing saved) and does not restate eligibility, which stays owned by "Restore the latest conversation after reload or sign-in". `tool-approval` states no next-window outcome at all, since a recovered file proposal may legitimately be pending there.

**D3. Naming the view.**
Options: (a) keep "Mittr Code" for both; (b) container "Mittr Code", view "Chat".
Chosen: (b), because it is what the manifest contributes and what the specs about the Activity Bar icon, badge and command already assume. The requirement name "Open the Mittr Code chat view" stays; it is accurate.

**D4. Requirement renames.**
Two requirement names contain "tab". They are renamed with `RENAMED` plus a `MODIFIED` under the new name, so archive keeps one requirement each and does not leave an old name behind.

**D5. Purpose lines.**
A delta cannot change a Purpose, so the three Purpose lines that say "tab" (`chat-history`, `editor-context`, `web-ui`) are edited directly in the main specs as a task. `web-ui` keeps "the browser tab" where it means the draft kept per browser tab.

**D7. Scenario names that contain "tab".**
Options: (a) rename the scenarios in the delta; (b) keep the names and correct only their WHEN/THEN text.
Chosen: (b). `openspec validate` matches a MODIFIED block's scenarios to the main spec by name and rejects a block that drops or renames one, so (a) cannot pass validation. Four scenario names keep the word: "Saved when the tab closes" (`chat-history`), "Tab closed while waiting" (`tool-approval`), "Tab closed" (`mcp-client`) and "Switch tabs" (`file-mentions`). Their steps no longer mention a tab. Renaming them is a follow-up that needs REMOVED plus ADDED scenarios and is not worth the churn.

**D6. Auto-approve pause.**
The old text "The pause SHALL end when the tab is closed" cannot be kept (a closed view does not end it) and cannot simply say "window closes" without also saying what hiding does. The new text says it lasts until the chat session ends and that hiding the view does not end it, which matches `policy.paused`. This is a clarification of existing behavior, not a new rule.

## Risks / Trade-offs

- [A reader treats "chat session" as a new concept] → each use carries a concrete example, and the term appears only where the old text said "tab closes".
- [A corrected claim is wrong for a host the author did not read] → the claims were checked against the extension, `ChatController` and `NodeController` (`dispose` in `node-controller.ts`); `mittr serve` closes through the same path (`serve.ts` closes the node host).
- [Delta MODIFIED blocks drift from the main spec at archive] → each MODIFIED block is copied from the current main spec and edited only at the listed phrases; `openspec validate --all --strict` and a grep for "tab" run before the change is archived.

## Open Questions

None that affect the specs or tasks.
