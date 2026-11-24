---
name: openspec-spec-first-workflow
description: Use when a user wants an OpenSpec proposal/spec reviewed and merged before implementation begins.
compatibility: Requires OpenSpec CLI and GitHub CLI.
---

# OpenSpec spec-first workflow

Use this workflow when the user wants the design/specification approved before code is implemented. OpenSpec artifacts are prepared on a spec branch and implementation must wait until the spec PR is merged.

## Phase A: Prepare and submit the specification

1. Follow the repository `AGENTS.md` branch preflight before any OpenSpec write: inspect status, sync `develop`, create a task branch, verify it.
2. Create or continue exactly one OpenSpec change using the appropriate `openspec-new-change`, `openspec-continue-change`, `openspec-propose`, or `openspec-update-change` skill. Scope this PR to planning artifacts only; do not implement product code.
3. Complete proposal, specs, design, and tasks as applicable. Run `openspec validate <change> --strict` and review the generated diff.
4. Commit and push the spec branch. Open a PR to `develop` that states it contains planning artifacts only and has no implementation.
5. Stop. Wait for CI/review and explicit confirmation that the spec PR has merged. Do not begin implementation on the spec branch or open an implementation PR before this gate.

## Phase B: Implement only after the spec PR is merged

6. Verify the spec PR is merged and identify the exact change directory/name. If it is not merged, stop and report its status.
7. Inspect status. Preserve or ask about any unrelated working-tree changes. Fetch and fast-forward `develop` from `origin`.
8. Create a new implementation branch from the updated `develop`, e.g. `feat/implement-<change-name>`. Verify that the merged OpenSpec change is present on this branch.
9. Use `openspec-apply-change` for that change. Implement against the approved spec; update tasks as completed only after verifying them.
10. Run the required tests and `openspec-verify-change` / strict validation. Review code and OpenSpec diffs.
11. Commit, push, and open a separate implementation PR to `develop`. Do not archive the change until implementation is merged; then use `openspec-archive-change` if required by the project workflow.

## Gates and safety

- The spec PR and implementation PR are distinct branches and reviews.
- A spec PR merge is a hard gate, not a suggestion. Never infer approval from CI passing or a PR being open.
- Never move or reset branches with uncommitted work without user approval.
- Every GitHub merge, push, file edit, and shell command remains subject to the user's authorization/approval mechanisms.
