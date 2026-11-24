# Releasing Mittr Coder

Releases are prepared on a dedicated branch and merged into `develop` by pull request. Do not bump versions, create release tags, or publish release assets directly from `develop`.

## Prepare a release

1. Start from a clean, up-to-date `develop`:
   ```sh
   git switch develop
   git pull --ff-only origin develop
   git switch -c release/vX.Y.Z
   ```
2. Bump `apps/extension/package.json` and `packages/cli/package.json` to the same plain SemVer version. Keep the root workspace and private host package versions unchanged.
3. Add a dated `X.Y.Z` section to `apps/extension/CHANGELOG.md`, moving applicable entries out of `Unreleased`. Update release download examples in the root and extension READMEs to the new version.
4. Run `pnpm run compile`, `pnpm test`, `openspec validate --strict --all`, and build both installable artifacts:
   ```sh
   pnpm --filter @mittr/cli run package
   pnpm --filter mittr-coder exec vsce package --no-dependencies
   ```
5. Commit the release changes as `chore(release): vX.Y.Z`, push `release/vX.Y.Z`, and open a PR to `develop`. Wait for all CI checks and merge the PR. The release CI guard requires this branch naming and a matching changelog/version.
6. After merge, confirm `develop` contains the release commit. Create an annotated tag on that merged commit and push it:
   ```sh
   git switch develop
   git pull --ff-only origin develop
   git tag -a vX.Y.Z -m "Mittr Coder vX.Y.Z"
   git push origin vX.Y.Z
   ```
7. Pushing the tag triggers `.github/workflows/release.yml`, which verifies that the tagged commit is merged to `develop`, checks both package versions, builds the VSIX and CLI tarball, and publishes both with the matching changelog section. Verify the GitHub Release has both assets.

## Recovery and safeguards

- If a release branch was deleted, do not create it at an arbitrary point. Recreate it at the original release-preparation commit (the commit that contains the bump), document that it is restored for reference, and do not imply that it passed a PR if it did not.
- If a release was pushed directly to `develop`, keep the published tag/assets intact unless there is a concrete defect. Do not rewrite a published tag to simulate the missing PR. Record the exception and use the normal release PR for subsequent versions.
- CI validates version consistency and release PR metadata. GitHub branch protection is not configured by this repository because the current private-repository plan does not expose the required API. When repository plan/access permits it, protect `develop` by requiring PRs and successful CI, and disallow direct pushes and force pushes.
- The current CI does not publish releases automatically. Asset upload remains an explicit maintainer action after the tag is pushed; always verify both files on the GitHub Release page.
