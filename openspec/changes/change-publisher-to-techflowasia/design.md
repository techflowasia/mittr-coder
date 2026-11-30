# Design

## Context

`vsce publish` uses the manifest's `publisher`. The Marketplace has `techflowasia` (owned by the team) and no `techflow`. The extension id and the sign-in return address are both `<publisher>.<name>`, so the change reaches the Mittr server's exact-match allowlist.

## Decisions

### Rename in the manifest, keep the name
Only `publisher` changes. `name` stays `mittr-coder`, so the id is `techflowasia.mittr-coder`. The return address is built from the running extension's id (`mittr-auth.ts`), so no code change is needed beyond the comment and tests.

### Keep the old addresses on the server for now
Builds up to 0.11.2 still send `techflow.mittr-coder` addresses. The Mittr team should add the new ones and remove the old ones only when no such install is expected. This is a deployment step outside this repository.

### Leave the handover page alone
`docs/handover/001-antigravity-infra-action-plan.html` is a dated action plan for v0.10.0 with a copyable snippet. Rewriting it would falsify the record; `docs/architecture.md` is the current reference and says so.

### Release as 0.11.3
The 0.11.2 `.vsix` carries the old publisher and cannot be published under `techflowasia`. The next patch release carries this change and is the file published to the Marketplace.

## Risks

- Sign-in from the Marketplace build fails until the Mittr server allowlists the new addresses. Allowlist first, publish second.
- Users of 0.11.x from GitHub Releases keep a separate extension and must uninstall it.
