# Repository workflow

## Starting a feature or fix

Before creating an OpenSpec change or writing any change artifacts:

1. Check `git status --short --branch`. If the working tree contains unrelated changes, stop and ask how to handle them; do not switch branches with uncommitted work without the user's direction.
2. Fetch and fast-forward the base branch:
   ```sh
   git fetch origin
   git switch develop
   git pull --ff-only origin develop
   ```
3. Create a task branch from the updated `develop`, using `feat/<change-name>`, `fix/<change-name>`, or another appropriate prefix.
4. Verify the active branch and working tree. Only then create the OpenSpec change and write artifacts.
5. If the requested change already exists on the current branch, do not recreate it. If it was created before branch setup, preserve it and move to the task branch without discarding work; report what happened.

Use the repository's OpenSpec skills and workflow after these branch checks. This rule applies to all assistants and contributors.

## After OpenSpec tasks are complete

After all OpenSpec planning artifacts (proposal, specs, design, tasks) are complete and validated:

1. Commit all OpenSpec artifacts to the task branch with a descriptive message.
2. Run `openspec validate --changes --strict` again to ensure everything still passes.
3. Push the branch to remote to keep it backed up.
4. Only then proceed with implementation.

This ensures the planning phase is properly recorded and validated before any code changes begin.

## Spec-first OpenSpec changes

When a user wants a specification reviewed before implementation, use `openspec-spec-first-workflow` from `.agents/skills/` or `.claude/skills/`:

- Keep the first branch/PR limited to proposal, specs, design, and tasks. Do not include product implementation.
- After opening the spec PR, stop and wait for explicit confirmation that it has merged. Passing CI or an open PR is not approval to implement.
- Only after merge, sync `develop` and create a **new implementation branch** from it. Confirm the merged change exists there before applying the change.
- Submit implementation as a separate PR. Verify and archive the OpenSpec change only after implementation is merged, following repository OpenSpec workflow.

Do not combine the spec and implementation phases on one branch when this spec-first process is requested.

## Opening a pull request

CI runs locally only. Run `pnpm run ci:local` and record the tested commit, environment, results and any skipped checks in the PR before merge. Do not enable or dispatch GitHub Actions for CI, or wait for remote CI checks. Missing local results must not be reported as passing.

Assign every pull request to the GitHub account signed in to the local `gh` CLI. Pass `--assignee @me` to `gh pr create`; `@me` resolves to that account, so no username is written into the repository. For a pull request that is already open, run `gh pr edit <number> --add-assignee @me`.

## Completing work: merge is the last step

Merge is the final step, only after the work is truly complete. Do not merge before everything else is done. The full order:

1. Implement the change and complete all tasks (including manual testing when the change has manual verification steps).
2. Commit everything, including test artifacts and documentation.
3. Run `pnpm run ci:local` on the final commit and confirm all checks pass.
4. Open the PR (or update it) with the recorded CI results.
5. Merge only after the above are done and the user confirms.
6. After merge, archive the OpenSpec change, commit the archive, and push.

Never archive an OpenSpec change before its implementation is merged, and never merge before CI passes on the final commit.
