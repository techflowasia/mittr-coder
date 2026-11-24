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
