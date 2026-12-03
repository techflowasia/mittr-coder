# Design

## Context

See proposal.md. PendingInteractions holds promises only in memory. Controller disposal aborts them; history stores completed message pairs and normalizes waiting cards to cancelled. No async shutdown durability is guaranteed. Tools already expose side-effect-free prepare/review and checked writes.

## Goals / Non-Goals

Goals: durable proposals before display; fresh consent after host replacement; at-most-once execution attempts; host-neutral policy with Node storage adapter.
Non-goals: serialized promises/agent continuations, provider traffic during recovery, command/MCP/secret-read/question/sub-agent recovery, historical approvals becoming runnable, exactly-once filesystem effects after a crash.

## Decisions

1. Use a separate versioned pending journal, not StoredConversation. Ordinary history validation requires paired tool results and is intentionally non-executable. Journal stores only a bounded built-in call, workspace binding and reviewed approval details, not tokens, full prompts or previous tool results. The recovery UI is a standalone interrupted proposal with an explanatory notice.
2. Capture calls from host tool_call events and persist eligible top-level built-in edit_file/write_file requests before enqueue. On ordinary approval/reject, consume the journal before returning a decision to the loop. Storage failure prevents execution. Explicit Stop/New chat consumes; disposal preserves the durable request while cancelling only the old in-memory turn.
3. Restore through current tool prepare/review, comparing regenerated approval details with the stored review. Do not reconstruct a callable closure from disk. Request IDs are regenerated; auto-approve is bypassed. Current trust, history setting and workspace are checked again before execution. Current tools keep checked-write protection for later file changes.
4. Journal files have unique ids. Atomic rename claims a record before any side effect; only one process can claim its source. Claimed records are not loaded. Do not use read-then-delete, which allows two hosts to execute. No automatic retry of claimed/uncertain operations. Reject also consumes.
5. Reuse PendingInteractions and existing protocol/composer gates. A restored request keeps running=true until answered and updates its tool card, with no provider resolution or model call. Include document/window focus handling from the preceding investigation as an independent UI regression fix if absent on develop.
6. Ship one candidate VSIX against `engines.vscode: ^1.107.0` and exact development typings `1.107.0`, the lowest inspected editor API base. Replace the newer static Secondary Side Bar contribution with `viewsContainers.activitybar`; do not move existing saved layouts. Prefer capability detection and safe fallbacks, not IDE-name branching or an additional compatibility layer. Normal isolated installation, exact artifact hashes and lifecycle observations are separate evidence from type checks and do not certify every IDE feature. The published v0.11.4 release remains unchanged and distinct from this unreleased candidate.
7. Exercise history and workspace trust independently with mutable fake gates. Disabled-history and untrusted startup/live proposals must not load, save or consume journal records; live requests retain manual consent. If trust is lost after recovered review, a fresh Approve consumes the already-pending record but refuses the write, without provider traffic or replay on restart. Consumption here invalidates a proposal; it does not authorize a side effect.

## Risks / Trade-offs

- Crash after claim but before/during write → no replay; outcome may be uncertain and must be inspected, not guessed. At-most-once attempts rather than exactly-once side effects.
- Persisted proposals contain file text → workspace editor storage only, restricted file permissions, bounded input, secret-file exclusions; obey history/privacy gates.
- Multiple windows restore the same proposal → both may display, but atomic claim permits only one execution; loser fails closed.
- Storage unavailable or invalid data → explain failure and refuse; never fallback to execution.
- Unsupported tool kinds → existing cancellation behavior; no generic recovery with unsafe external identities.
- Old controller finishing after reload → journal is independent from ordinary history, and disposal never removes its pending proposal.

## Migration Plan

Additive version-1 journal in a separate storage subdirectory; no history schema change. Older builds ignore this directory. Unknown journal versions are not executed. No version bump/publication in this task. Validate with fake-host lifecycle tests and Node claim races before any installed-editor certification.
