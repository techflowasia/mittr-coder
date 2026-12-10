# Tasks

Port from the preserved backup of the unmerged branch (`refs/heads/feat/implement-publish-extension-open-vsx`, tip `328a2c2`, in the local bundle) only the code named below. Do not merge that branch.

## 1. Protocol and webview focus

- [x] 1.1 Add the data-less host-to-page message `focus_chat` to `packages/protocol/src/index.ts`. Verify: `pnpm run check-types` passes in all packages.
- [x] 1.2 Handle `focus_chat` in `apps/webview-ui/src/state.ts` and `App.tsx` as a `focusRequest` counter that changes no conversation state, and pass it through `MessageList` to `PendingCard`; make `ApprovalCard` refocus Reject when it changes while keeping the existing window `focus` listener. Verify: `App.test.tsx` and `PendingCard.test.tsx` cover Reject refocus on each `focus_chat`, no change to conversation state, and no focus change with nothing pending; `pnpm --filter webview-ui run test` passes.
- [x] 1.3 Make `Composer.tsx` focus its textarea only on mount and only when enabled. Verify: `Composer.test.tsx` covers focus on enabled mount and no focus when an approval appears, is answered or ends.

## 2. Reveal on every activation

- [x] 2.1 Add `apps/extension/src/chat-startup.ts` with `introduceChat(open)` that opens the chat on every call, ignores any legacy marker and lets a failure propagate. Verify: `chat-startup.test.ts` covers opening with and without a legacy marker and a failure that is not retried but opens on the next activation.
- [x] 2.2 In `ChatViewProvider`, track whether the attached page is ready, and after the editor focus command post `focus_chat` only when it is; expose the state to tests. Verify: `extension.test.ts` asserts the event order `[focus command, focus_chat]` for a ready page and only the focus command for a page that has not loaded.
- [x] 2.3 Change `restorePendingApproval` to initialize the controller without revealing; in `activate` run it (warning on failure), then `introduceChat`, and report a reveal failure with a warning that names "Mittr Code: Open Chat". Update `approval-recovery.test.ts` to assert no reveal from recovery alone and one reveal in total at startup, with and without a recovered proposal and when the check fails. Verify: the extension-host suite passes, or if VS Code cannot be downloaded, record it as not run.
- [x] 2.4 Add a test that revealing the chat on activation starts no sign-in, model request or tool. Verify: the test fails if the activation path calls any of them.

## 3. Documentation

- [x] 3.1 Update the `ChatViewProvider` paragraph in `docs/architecture.md` to say the chat is revealed on every activation, recovery no longer reveals separately, and `focus_chat` restores approval focus; update the quick-start line in `apps/extension/README.md`. Verify: the old sentence "only a recovered proposal forces a startup reveal" appears nowhere (`grep -rn` returns nothing).

## 4. Integration

- [x] 4.1 Run `pnpm run ci:local` (build, type-check, lint, tests, `openspec validate --strict --all`, CLI package and smoke). Verify: every step passes; any step that cannot run is listed as not run with the reason.
- [x] 4.2 Run the extension in a clean-profile editor and in a Reload with a recovered proposal. Verify: the chat appears without Open Chat, Reject has focus when a proposal is pending, and no second chat view exists; record what was observed, or record that it was not run.

  Observed on 2026-12-10, macOS arm64, VS Code 1.146.0, this branch's build loaded with `--extensionDevelopmentPath`, throwaway user-data and extensions directories, workspace trust disabled, read through the editor's remote-debugging port plus a window screenshot:

  - **Clean profile, first start (observed):** the chat sidebar opened by itself with no Open Chat command (sidebar title "Mittr Code: Chat"); one Mittr Code view container and one webview.
  - **Restart with a recovered proposal (observed):** after closing the window, a pending file-create proposal was written to the workspace's `pending-approvals` store through the shipped `NodeApprovalRecoveryStore`, and the editor was relaunched on the same profile. The chat opened by itself and showed the recovery notice and the approval card ("Create proposal.txt", Waiting for you). Reject was the focused element (visible focus ring in the screenshot), Approve was enabled, the composer was disabled, the activity bar showed one pending badge, and there was still one chat view and one webview. The journal entry was not consumed.
  - **Not run:** (a) the command "Developer: Reload Window" itself; a full close and relaunch was used instead, which exercises the same activation path. (b) The proposal was seeded through the store, not produced by a live model turn, so no provider call was made. (c) Focus of the composer in the clean-profile case was not checked (the first start had no proposal and the webview was loaded in the background of the window). (d) Not repeated on Windows, Linux, or Insiders.

## Workflow follow-up

- Open the pull request with `gh pr create --assignee @me` only when the user asks.
- After the implementation is merged, verify and archive this change using the repository OpenSpec workflow.
- Releasing the behavior needs a separate version change; none is made here.
