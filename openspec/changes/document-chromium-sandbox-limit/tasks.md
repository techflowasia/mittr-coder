# Tasks

## 1. Spec

- [x] 1.1 Write `proposal.md`, `specs/continuous-integration/spec.md`, `design.md` and `tasks.md`. Verify the four files exist under `openspec/changes/document-chromium-sandbox-limit/`.
- [x] 1.2 Run `openspec validate document-chromium-sandbox-limit --strict` and `openspec validate --all --strict`. Verify both pass.

## 2. After the spec PR is merged

Start this group on a new implementation branch from the updated `develop`, only after the user confirms the spec PR has merged.

- [ ] 2.1 Add the sandbox paragraph to the browser section of `README.md` and one sentence to the "Browser checks:" item in `docs/architecture.md`. Verify with `git diff` that only those two files changed.
- [ ] 2.2 Check the text against the requirement. Verify with grep that the README names Ubuntu 24.04 and "No usable sandbox", and has no `sysctl`, `aa-` or `apparmor_parser`. Verify the text claims no untested distribution.
- [ ] 2.3 Run `pnpm run ci:local` with browsers enabled. Record the tested commit, environment, results and any skipped checks in the implementation PR.

## Workflow follow-up

- Archive this change after the implementation PR has merged.
- Do not tick or archive `use-playwright-managed-chromium` as part of this change.
