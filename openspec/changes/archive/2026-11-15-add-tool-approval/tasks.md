# Tasks

## 1. Protocol

- [x] 1.1 Reshape `ApprovalRequest` to `{ id, callId, kind, risk, summary, path? }`, add `declined` to `ToolResultCode`, `waiting` and `declined` to `ToolCardState`, `none` to `ToolRisk`, and make `toolStateOf` and `applyToolEvent` handle `declined` (a declined card keeps its reason); verify with protocol tests for each state mapping, that a declined card keeps its reason, and that a successful result still keeps no detail
- [x] 1.2 Add `PendingRequest` (approval and question forms) and `PanelState.pending?`, and the webview messages `approval_response` and `question_response` with validation in `parseWebviewMessage`; verify with tests that valid messages are accepted, and that a missing id, an unknown decision, a wrong field type, and extra fields (dropped) are handled as the other messages are

## 2. Core: asking and waiting

- [x] 2.1 Add `callId` and `approved` to `ToolContext`, an optional `approval` need (`kind`, `summary`, `path?`, `refusal`) on `Invocation` and `PreparedCall`, `QuestionPort` with `UserQuestion` and `UserAnswer`, a `signal` argument on `ApprovalPort.request`, and `ToolRegistry.extend` to add a tool to a copy; verify with tool tests that `prepareCall` exposes the approval need and passes the call id and approval into `run`, and that `extend` leaves the original registry unchanged and refuses a duplicate name
- [x] 2.2 Add `FakeApproval` and `FakeQuestions` to the testing module (scripted answers, recorded requests, wait-for-cancel, and one that never answers); verify with tests of each behavior
- [x] 2.3 Loop: ask before running a call that needs approval and wait, racing the cancel signal; approve runs it with `approved` set; reject returns a declined result without running; no port refuses with the call's refusal text without running; a cancel while waiting records a cancelled result; requests are made one at a time in order; `ChatSession` passes the port through; verify with tests for each scenario in the `tool-approval` delta, including that nothing runs before the answer, a rejected call does not run, and the history stays valid in every case (the fake provider rejects broken histories)

## 3. Core: the tools and the provider endpoint

- [x] 3.1 `read_file`: a secret-looking name now declares an approval need instead of refusing in `run`; `run` refuses a secret-looking name unless `approved` is set; the other read tools still never return secret content; verify with tests for the `workspace-read-tools` delta (approved, rejected, `.env.production`, `server.pem`, open with unsaved text, no way to ask, a different secret file needs a new request, search does not reveal it) using the fake file system and fake approval
- [x] 3.2 `createAskUserTool`: input checks, limits (500, 5 by 80, 2,000) with the cut noted to the assistant, answer returned as the result, decline returned as a declined result, summary text, and cancellation; verify with tests for every scenario in the `ask-user-tool` delta
- [x] 3.3 Both adapters expose `endpoint` (host plus a non-default port, never scheme, path, query, credentials, or key) and the `LLMProvider` type gains it as optional; verify with adapter tests for the default Anthropic address, a configured gateway, a local server with a port, and a base URL with credentials and a query
- [x] 3.4 Verify the whole core suite and the boundary test (core imports no `vscode`) with `pnpm --filter @mittr/core test` and `check-types`

## 4. Extension host

- [x] 4.1 `PendingInteractions` without `vscode`: a first-in-first-out queue exposing the approval and question ports, `respond` that accepts only a message of the matching kind whose `id` equals the open request, an answer cap of 20,000 characters, removal and cancelled resolution on abort, and change notifications; verify with tests for every scenario in the `tool-approval` delta that concerns answering (valid, another request, second response, nothing pending, malformed, wrong kind, order of two requests, abort while waiting)
- [x] 4.2 Controller: provide the ports, build `pending` (with the provider and host from `endpoint`), mark the waiting call's card `waiting` and restore `running` after an answer, handle the two new messages, cancel pending requests on Stop, New chat, and dispose, add `ask_user` to the tools, and put `pending` in snapshots; verify with controller tests on fakes for the `tool-approval`, `ask-user-tool`, and `chat-panel` deltas (approve, reject, decline a question, Stop while waiting, tab hidden and shown while waiting, New chat while waiting, a response to a closed request ignored, the details come from the host and not from the assistant's text)
- [x] 4.3 Alert while waiting: `PanelPort.waiting(count)`, pure helpers for the title text and for whether to notify, and the `ChatPanel` wiring (title count, notification with a Show button, not shown when the tab is in front, cleared when the request ends); verify with tests of the helpers and of the controller calling `waiting` with 1 and then 0
- [x] 4.4 Update the system prompt (secret reading needs approval each time and a "no" is final, never ask for secrets, when to use `ask_user`) and extend the tests that check the prompt names every registered tool and states these rules; verify by running them
- [x] 4.5 Run the whole extension suite, `check-types`, and `lint`; verify all pass

## 5. Webview

- [x] 5.1 Approval card and question card: details from `pending`, Reject first and focused, suggestion buttons that send at once, an answer box that sends on Enter inside the card, a decline button, the note that the answer goes to the model, the new `waiting` and `declined` card states, and the message box disabled (Stop still works) while a request is open; verify with component tests for each scenario in the `chat-panel` delta, including that Enter and Space on the focused Reject reject, that Approve is never the default, and that the box is enabled again afterwards
- [x] 5.2 Style the cards and states with theme variables only and keep them visually distinct from the assistant's text; verify with the style test (theme variables, no remote loads) and an added check for the new rules
- [x] 5.3 UI state: `pending` follows the host's state messages, a snapshot taken while waiting restores the card, and an `approval_response` or `question_response` is posted exactly once per answer; verify with state and component tests

## 6. Live verification, docs, and checks

- [x] 6.1 Extend the opt-in live test: with a responder that approves, the assistant reads a secret-looking fixture file and the answer contains a marker only that file has; with a responder that rejects, the marker never appears anywhere the UI can see; run it with `MITTR_LIVE=1` for both `anthropic` and `openai-compatible`
- [x] 6.2 Update `docs/architecture.md` (Phase 2 status, tool table with `ask_user` done, the approval flow and its safeguards in the security section), the extension README (approval and privacy note), and the CHANGELOG; verify that the names and behavior match the code and `package.json`
- [x] 6.3 Run `pnpm run check-types`, `pnpm run lint`, and `pnpm test` from the repo root; verify all pass
- [x] 6.4 Manual check in the Extension Development Host: ask the assistant to read `.env` and see the card (path, provider and host, Reject focused, message box off); approve and see the content used; reject and see the Declined card; have the assistant ask a question and answer it, pick a suggestion, and decline; press Stop while a request waits; hide and show the tab while waiting; check the tab title count and the notification when another tab is in front; verify each step behaves as the specs describe and record the result in the PR description

  [F5 results, 2026-12-15](../../../../docs/verification/archived-manual-checks.md#tool-approval-64--pass-for-the-current-sidebar-ui): the current sidebar uses an Activity Bar badge for the count. Observed `1` and a notification for a request arriving while hidden.

## Workflow follow-up

- Archive this change with `openspec-archive-change` after merge, which syncs `tool-approval` and `ask-user-tool` as new specs and applies the deltas to `workspace-read-tools`, `agent-tools`, `chat-panel`, and `llm-providers`.
- Next change in Phase 2: `add-edit-tools` (`edit_file`, `write_file`, and diffs on top of this approval flow).
