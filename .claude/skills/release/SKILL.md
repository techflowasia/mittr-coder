---
name: release
description: Prepare and publish a Mittr Coder version using its release branch and pull request workflow.
---

# Release Mittr Coder

Follow `docs/releasing.md` as the source of truth. Do not skip steps or release from `develop`.

1. Check the working tree. If changes are present, stop and ask before touching them.
2. Explicitly checkout and sync `develop` with `origin/develop` using `git pull --ff-only`.
3. Choose the next version from the user's instruction and tags. Create `release/vX.Y.Z` from the updated `develop` before editing any release files.
4. Update extension and CLI package versions together, changelog and release download instructions. Run the full checks and package both assets.
5. Commit `chore(release): vX.Y.Z`, push the branch, and open a PR targeting `develop`. Do not push the release commit or tag directly to `develop`.
6. Wait for CI, confirm the PR merged, then tag the merged commit and publish the GitHub Release with both artifacts.
7. Verify tag, release page, assets, and clean working tree. Report any branch protection limitation; never claim a missing PR happened.

Every edit and command still requires the user's approval. If a command fails, inspect state before retrying to avoid duplicate branches, tags, or releases.
