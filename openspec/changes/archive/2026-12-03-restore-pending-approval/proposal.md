# Proposal

## Why

Reloading the extension host cancels in-memory approvals and may lose their unsaved proposal. Users need a durable, explicitly approved file proposal without replaying a tool or model turn on startup.

## What Changes

- Journal pending built-in file edits/creates before exposing their approval card, in trusted workspace editor storage when history is enabled.
- Restore a fresh approval request, disabled composer and Reject focus; never restore consent or automatically continue a model turn.
- Revalidate tool input and workspace diff, consume the journal atomically before execution, and fail closed on stale files, cancellation or storage failure.
- Initial scope excludes commands, MCP, secret-file reads, questions and sub-agent requests; these retain cancellation behavior. No MCP configuration access, publication or authentication changes.
- Use one unreleased VSIX with `engines.vscode: ^1.107.0` and exact `@types/vscode: 1.107.0`. Contribute the view through the Activity Bar rather than the newer static Secondary Side Bar contribution; preserve saved layouts and use capability detection/safe fallbacks rather than IDE-name branching.

## Capabilities

### New Capabilities
- `approval-recovery`: Durable, single-consumption recovery of supported file proposals.

### Modified Capabilities
- None. Ordinary conversation-history restoration still cancels waiting cards; a separate pending journal provides the opt-in host recovery path.

## Impact

Post-Phase-5 reliability work building on Phase 2 approval and Phase 3 history persistence. Affects host controller, a host-neutral recovery port, Node workspace storage adapter, extension wiring, UI focus regression coverage, manifest/typings/lockfile, installation documentation and architecture documentation. The candidate baseline supersedes the earlier `^1.146.0` requirement for this branch only; published releases are unchanged. Exact-package isolated lifecycle evidence is version-specific, not blanket IDE certification. No protocol breaking change or generic agent continuation serialization.
