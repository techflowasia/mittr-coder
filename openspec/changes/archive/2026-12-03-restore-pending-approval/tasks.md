# Tasks

## 1. Durable proposal boundary

- [x] 1.1 Add bounded host-neutral recovery record validation and Node atomic claim storage; test invalid data, versions, workspace binding and concurrent claims.
- [x] 1.2 Capture eligible file proposals before showing approval and consume before returning consent; test persistence failure, unsupported calls, shutdown preservation and Stop/New chat removal with fake provider and storage.
- [x] 1.3 Document journal privacy and at-most-once/crash limits in architecture documentation; verify paths and supported kinds match implementation.

## 2. Restore with fresh consent

- [x] 2.1 Restore through current tools with fresh request identity and explicit consent, without provider calls; test repeated controller replacement, reject, stale responses, auto-approve bypass and disabled composer state.
- [x] 2.2 Recheck workspace/trust and review equality before execution; test changed/missing/existing files, post-review checked-write failures, consumption failure, duplicate and competing responses.
- [x] 2.3 Wire isolated workspace editor storage and automatic Reject focus; test extension wiring and UI document-focus regression without touching MCP configuration.

## 3. Integration evidence

- [x] 3.1 Run compile, tests, type checks, lint, diff checks and strict OpenSpec validation; record exact outcomes and distinguish automated proof from version-specific installed-editor GUI evidence and untested behavior.
- [x] 3.2 Reconcile proposal/design/spec and installation documentation with the implemented shared API 1.107.0 baseline, exact typings, Activity Bar contribution and one-candidate VSIX evidence; distinguish the unchanged published release.
- [x] 3.3 Add independent history/trust regression tests for gated startup and live proposals, plus trust loss after recovered review; verify no journal access under initial gates and no write/provider traffic/replay after trust loss.
