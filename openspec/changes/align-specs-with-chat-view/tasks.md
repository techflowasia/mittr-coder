# Tasks

## 1. Confirm the claims before editing

- [x] 1.1 Re-read `chat-view.ts` (`onDidDispose`, `dispose`), `controller.ts` (`dispose`, `restoreLatestConversation`) and `apps/extension/package.json` (container title, view name) and confirm each statement in design.md Context still holds on the branch base; verify by noting any difference in the PR description, or "none".
- [x] 1.2 Confirm `policy.paused` is not reset when the view is hidden or disposed (`controller.ts`, `auto-approve.ts`); verify with the existing host auto-approve tests or, if none covers it, a one-off check recorded in the PR description. Add no product code.

## 2. Apply the corrections

- [x] 2.1 Edit the Purpose lines of `chat-history`, `editor-context` and `web-ui` in `openspec/specs/*/spec.md` so they say "chat" or "chat view" instead of "tab" (keep "browser tab" where `web-ui` means the per-tab draft); verify with `grep -niE "\btabs?\b" openspec/specs/{chat-history,editor-context,web-ui}/spec.md`, which may list only the browser-tab draft sentence.
- [x] 2.2 Update the sentence in `docs/architecture.md` (Approval bullet) that says requests end on "closing the tab" and that `ChatPanel` puts a count in the tab title, to describe the chat session ending and the Activity Bar badge plus notification (`ChatViewProvider.onWaiting`); verify by reading it against `chat-view.ts:259`.
- [x] 2.3 Run `openspec validate align-specs-with-chat-view --strict` and verify it passes with 12 capability deltas.

## 3. Check the result

- [x] 3.1 Preview the merged specs: after `openspec archive align-specs-with-chat-view` in a scratch worktree or by diffing the deltas against `openspec/specs`, verify that `grep -rniE "\btabs?\b" openspec/specs` lists only the `web-ui` browser-tab draft sentence and the four scenario names kept by design.md D7 ("Saved when the tab closes", "Tab closed while waiting", "Tab closed", "Switch tabs"), and no requirement name or requirement text containing "tab".
- [x] 3.2 Run `openspec validate --all --strict` and verify 0 failures.
- [x] 3.3 Run `pnpm run compile` and `pnpm test` from the repo root and verify both pass, to confirm nothing outside specs and docs changed (no test is added because no behavior is added).

## Workflow follow-up

- Open the pull request with `gh pr create --assignee @me`.
- After the pull request merges, sync `develop` and archive the change in its own pull request, following the repository's OpenSpec workflow.
