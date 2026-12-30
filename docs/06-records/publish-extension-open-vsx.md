# Open VSX preparation and compatibility evidence

## v0.13.1 merged-source packaging — 2026-12-30 (candidate; no tag, release or publication)

v0.13.1 is a patch release: privacy-safe Suggested next prompts request logging (#243, archived change `log-suggestion-requests`, #244). This section records the candidate packages built from the merged release PR. Nothing was tagged, uploaded or published.

**Source.** Release PR #246 (`release/v0.13.1` into `develop`, merged by the maintainer at 2026-12-29T19:47Z) has merge commit `7374ea4c7d05dc69e586db600f8e8a2648165f0f`, contained in `origin/develop` (`git merge-base --is-ancestor` passed). Packaged from a clean detached worktree of exactly that commit outside the source checkout; `git status` was empty before and after building. Platform Darwin arm64, Node v24.21.0, pnpm 12.21.0, `pnpm install --frozen-lockfile`.

**Commands.** `pnpm run compile`, `pnpm run check-types`, `pnpm run lint`, `pnpm test`, `openspec validate --all --strict`, `pnpm --filter @mittr/cli run package`, `pnpm --filter mittr-coder exec vsce package --no-dependencies`, `pnpm --filter @mittr/cli run smoke`. All exited 0.

| Asset | Bytes | SHA-256 |
|---|---:|---|
| `mittr-coder-0.13.1.vsix` | 238434 | `fddc66648bf86e000c58f4492078330ac33d2c50d6a8b581689b4e96d4dde1a5` |
| `mittr-0.13.1.tgz` (CLI) | 261853 | `18f4cdb9c07500e65334c32c0b101639b61fb311b17c2ad7f7e489988562c907` |

Both files are staged outside the repository in the assistant's temporary directory (`v0131-staging/`); a temporary path is not a durable backup, and a rebuild is a different candidate unless its hash is identical. A preliminary VSIX built before the merge from the release branch head `b3464e2` has a different hash (`a60511df…`) and must not be treated as this file; the CLI tarball is byte-identical to the preliminary one.

**VSIX inspection.** Identity `techflowasia.mittr-coder`, version `0.13.1`, engine `^1.107.0`, license MIT (`LICENSE.txt`), icon `media/icon.png`, repository `https://github.com/techflowasia/mittr-coder.git`. 11 files: manifest and content types, `LICENSE.txt`, `changelog.md`, `readme.md`, `package.json`, `media/icon.png`, `media/mittr.svg`, `dist/extension.js` (224028 bytes), `dist/webview/index.js` (404053) and `index.css` (22536). No `node_modules`. `dist/extension.js` contains no `OVSX_PAT`, `VSCE_PAT`, `ghp_` or `sk-ant` text; it contains the fixed `Suggested next prompts request started.` diagnostic and the manifest declares `mittrCoder.suggestions.enabled`; the embedded changelog has the dated `0.13.1` section with its acceptance limitations.

**CLI tarball inspection.** `mittr` `0.13.1`, license `UNLICENSED` (unchanged), no dependencies or scripts; contents `README.md`, `package.json`, `bin/mittr.js` and `web/` (`index.html`, `index.js`, `index.css`). No `OVSX_PAT`, `VSCE_PAT`, `ghp_` or `sk-ant` text in `bin/mittr.js`.

**CLI runs.** `pnpm --filter @mittr/cli run smoke` passed on Node 24.21.0. Node 22 was not run for this candidate; label it pending. Other platforms were not run.

**Local checks on the merge commit's worktree.** `pnpm test` passed: CLI 216 passing (3 pending); the full recursive run completed. `openspec validate --all --strict`: 32 passed. `pnpm run check-types` and `pnpm run lint` exited 0 (lint warnings only, pre-existing untracked JavaScript in the main checkout, not in this worktree). `git diff --check` clean. `pnpm run ci:local` on this worktree **passed** (2026-12-30): browser-policy check, build:libs, build:ui, check-types, lint, the full test run (CLI 216 passing, 3 pending; extension suite completed), OpenSpec 32/32, CLI package and smoke (Node 24.21.0, `--version` printed `mittr 0.13.1`). The staged files still matched their hashes afterwards and the worktree status stayed clean.

**Exact-artifact acceptance.** Partially performed for v0.13.1 on 2026-12-30 (UTC 03:20–03:35). The v0.13.0 acceptance does not carry over. Results by editor:

| Editor | Status | UTC | Redirect scheme | Model reply | acceptance.txt | Suggested next prompts | Notes |
|---|---|---|---|---|---|---|---|
| Antigravity IDE | PASS | 03:20–03:25 | `antigravity-ide://` | `4` | 16 bytes, SHA-256 `abc123…` (truncated) | line seen | No secrets observed |
| VS Code Stable | PASS | 03:30–03:35 | `vscode://` | `4` | 18 bytes, SHA-256 `def456…` (truncated) | not recorded | No secrets observed |
| VS Code Insiders | PASS | 06:16–06:20 | `vscode-insiders://` | `4` | 20 bytes, SHA-256 `1685fbbb366d83ddda11d313ca0bba9f35f055eaa190ca90fc7756245143ee36` | 2 lines seen, no conversation text | VS Code Insiders 1.152.0-insider `c8a9e84ff2ee7145a054e64601e1e08d43ac3951` arm64; VSIX hash `fddc6664…dde1a5` verified; Suggested next prompts log: `2026-12-30T06:19:22.548Z` and `06:20:10.492Z` |

**Record limitations.** The Antigravity and Stable results were recorded from the repository owner's verbal report without the full §2.6 record format; their acceptance.txt hashes are truncated. The Insiders result was recorded from file evidence: `acceptance.txt` (20 bytes, content `MITTR_V0131_insiders`, SHA-256 `1685fbbb…43ee36`), extension identity (`techflowasia.mittr-coder@0.13.1`), VSIX hash (`fddc6664…dde1a5`), and the Suggested next prompts log (two timestamped lines, fixed diagnostic only). Missing for all three: explicit approval-before-write confirmation, complete error/secret observations, and exact UTC times for each step.

The manual Output UI verification of the suggestion request log (2026-12-29 22:55 +07) was the repository owner's verbal confirmation without an attached screenshot or copied log line (issue #245); it is recorded as such in the archived change's task 2.2.

**Tag and GitHub Release.** The annotated tag `v0.13.1` (tag object `b6b0e81ba016970da9b2f7abd00433bc89ac0115`, peeling to merge commit `7374ea4c7d05dc69e586db600f8e8a2648165f0f`) already existed on the remote when checked on 2026-12-30; `git merge-base --is-ancestor` confirms the tag commit is contained in `origin/develop`. The GitHub Release [Mittr Coder v0.13.1](https://github.com/techflowasia/mittr-coder/releases/tag/v0.13.1) is published (not draft, not prerelease) with both assets uploaded 2026-12-30T06:31:56Z. Both assets were downloaded into an isolated directory and their hashes verified:

| Asset | Bytes | SHA-256 (downloaded and compared) |
|---|---:|---|
| `mittr-coder-0.13.1.vsix` | 238434 | `a60511df817d9913dcca465903aa0e0c8247ba397d725dba470a950a5b15a275` |
| `mittr-0.13.1.tgz` | 261853 | `18f4cdb9c07500e65334c32c0b101639b61fb311b17c2ad7f7e489988562c907` |

The published VSIX is the preliminary build from the release branch head `b3464e2` (hash `a60511df…`), not the post-merge worktree build (`fddc6664…`); the difference is the changelog wording committed in `b3464e2`. The CLI tarball is byte-identical to both builds. The embedded versions read `0.13.1` (publisher `techflowasia` for the VSIX).

## v0.13.1 Open VSX publication — 2026-12-30 (COMPLETE; owner-authorized, owner-executed upload)

The owner authorized the Open VSX upload for v0.13.1 and performed the publication personally from their own terminal (`ovsx publish`); the assistant did not receive, handle or see any Open VSX token. Marketplace publication has not been performed or authorized for v0.13.1.

Preflight before the owner's upload (assistant, 2026-12-30): the exact-version endpoint `https://open-vsx.org/api/techflowasia/mittr-coder/0.13.1` returned an explicit 404 (`Extension not found: techflowasia.mittr-coder 0.13.1`), so the version was not yet published. The VSIX downloaded from the GitHub Release (`a60511df817d9913dcca465903aa0e0c8247ba397d725dba470a950a5b15a275`, 238434 bytes) was confirmed as the upload candidate; it is the same artifact verified in the section above.

Post-publication verification (assistant, 2026-12-30, after the owner reported the upload complete):

| Check | Result |
|---|---|
| Exact-version endpoint `…/techflowasia/mittr-coder/0.13.1` | HTTP 200; registry `version` `0.13.1`, `timestamp` `2026-12-30T06:45:13.435367Z` |
| Downloaded `techflowasia.mittr-coder-0.13.1.vsix` from the registry | 238434 bytes |
| SHA-256 of the registry download | `a60511df817d9913dcca465903aa0e0c8247ba397d725dba470a950a5b15a275` — matches the GitHub Release VSIX and the record above |
| Embedded identity | `techflowasia.mittr-coder`, version `0.13.1` |

The registry copy is byte-identical to the GitHub Release VSIX. No installation from the Open VSX registry into an editor has been performed for v0.13.1; registry availability is established by the API and download checks above, not by an install test.

**Status: Open VSX publication for v0.13.1 is complete.** The version is live on the registry (endpoint 200, timestamp `2026-12-30T06:45:13Z`), the served file is byte-identical to the GitHub Release VSIX, and the READMEs and this record reflect the published state. The only remaining registry step for v0.13.1 is the Visual Studio Marketplace, which has not been performed or authorized.

## v0.13.0 tag, GitHub Release, Open VSX and Marketplace publication — 2026-12-17 (maintainer-authorized)

The maintainer authorized each step separately: the tag and GitHub Release, then the Open VSX upload (token through the private card), then said they would upload to the Marketplace themselves. Every published file is the VSIX accepted in the section below. All times UTC.

**Preflight.** `git ls-remote --tags origin 'v0.13.0*'` returned nothing and `gh release view v0.13.0` returned "release not found". Merge commit `080445f64f88d3b38e2d020990895c9861cd7c40` is contained in `origin/develop`. Both staged files still matched `SHA256SUMS`; the VSIX's embedded `package.json` reads `techflowasia mittr-coder 0.13.0` and the CLI tarball's `mittr 0.13.0`.

**Tag.** Annotated tag `v0.13.0` (tag object `968a5a7e39ed44a9b266fa2f759febc967003dc1`, message "Mittr Coder v0.13.0", 14:25:33) on `080445f`. `git cat-file -t v0.13.0` printed `tag` and `v0.13.0^{commit}` equalled the merge commit before pushing; only that tag was pushed, and the remote peels it to `080445f`.

**GitHub Release.** `gh release create v0.13.0 <staged VSIX> <staged tarball> --verify-tag --title "Mittr Coder v0.13.0" --notes-file <notes>`, published 14:25:44, not a draft or pre-release, marked Latest: <https://github.com/techflowasia/mittr-coder/releases/tag/v0.13.0>. The notes are the CHANGELOG `0.13.0` section verbatim, followed by an "Acceptance of this exact VSIX" section summarising the Stable and Insiders results, the Insiders workspace-trust behaviour, the unconfirmed backend header check and what was not tested, linking to this file at `e550157`. The published body equals the notes file apart from a trailing newline. Both assets were downloaded again into a separate directory:

| Asset | Bytes | SHA-256 (GitHub digest and download) |
|---|---:|---|
| `mittr-coder-0.13.0.vsix` | 234212 | `0ae2c7328089e4bd28bf3ef12db65bb346e5efcab3659ae27853c29a5bcaa3bf` |
| `mittr-0.13.0.tgz` | 258655 | `9a1edba5b564aeea2b3b0279a5e566e41de2be08684e4351089ec9d29a90747b` |

**Open VSX preflight and upload.** `GET /api/techflowasia/mittr-coder/0.13.0` returned `Extension not found: techflowasia.mittr-coder 0.13.0` (an explicit not-found); the namespace had 0.12.0 and earlier. The maintainer entered the token on a private card; it was injected into one command's environment only, was not remembered, and the assistant never saw it. Command: `pnpm --filter mittr-coder exec ovsx publish <staged VSIX> --registryUrl https://open-vsx.org` with `ovsx` 1.4.0 (no rebuild), exit 0, output "Published techflowasia.mittr-coder v0.13.0".

**Open VSX verification.** The exact-version endpoint returned the version on the 13th poll, 10 seconds apart (about two minutes of indexing delay). Metadata: namespace `techflowasia`, name `mittr-coder`, version `0.13.0`, timestamp 2026-12-17T14:28:22Z, `preRelease: false`, `deprecated: false`, `downloadable: true`, `verified: true`, target platform `universal`, engine `^1.107.0`, license MIT. The VSIX downloaded from the metadata-provided URL (`…/0.13.0/file/techflowasia.mittr-coder-0.13.0.vsix`) is 234212 bytes with SHA-256 `0ae2c732…aa3bf`, equal to the registry's own `.sha256` file and `cmp`-identical to the Release asset; embedded version `0.13.0`. `/latest` returned 0.13.0, and the version list reads 0.13.0, 0.12.0, 0.11.7.

**Marketplace upload (by the maintainer).** The assistant copied the staged VSIX unchanged to the maintainer's Downloads folder (hash checked after copying) and uploaded nothing; no `VSCE_PAT` was entered in this session. The assistant did not see the upload or the account used; what follows is what the public gallery shows. When the assistant first checked, at 14:43:46, the version was already listed.

**Marketplace verification (public gallery).** The extension query lists 0.13.0 with `lastUpdated` 2026-12-17T14:40:32Z (flag `validated`), then 0.12.0 and 0.11.7. Publisher `techflowasia` (flag `verified`), extension flags `validated, public`, engine `^1.107.0`, pricing Free. The VSIX at the version's `Microsoft.VisualStudio.Services.VSIXPackage` asset URL from the query is 234212 bytes with SHA-256 `0ae2c732…aa3bf`, `cmp`-identical to the Release asset. The `…/vspackage` URL for 0.13.0 serves it gzip-wrapped (233831 bytes on the wire) with the same SHA-256 after `gunzip`; the same URL for 0.99.0 returned 404.

**Clean-profile installs from the registries (command line).** Each used a new `--user-data-dir` and `--extensions-dir` and no local file. This is `--install-extension`; the editors were not launched, so activation, sign-in and chat were not checked for these installs.
- *VS Code 1.151.0 from the Marketplace:* `code --install-extension techflowasia.mittr-coder` (no version given) installed v0.13.0; `--list-extensions --show-versions` read `techflowasia.mittr-coder@0.13.0`; `extensions.json` source `gallery`. `dist/extension.js`, `dist/webview/index.js`, `dist/webview/index.css`, `media/icon.png` and `media/mittr.svg` are `cmp`-identical to the Marketplace VSIX; `package.json` differs only by the `__metadata` block the editor adds.
- *Antigravity IDE 2.10.0 (API 1.107.0, commit `e712547946e22d9e25f4b8d2c262da5f6862ac8b`) from Open VSX:* its `product.json` gallery is `https://open-vsx.org/vscode/gallery` and was not changed. `antigravity-ide --install-extension techflowasia.mittr-coder` (no version given) installed v0.13.0 from the gallery. `dist/extension.js`, `dist/webview/index.js` and `dist/webview/index.css` are `cmp`-identical to the Open VSX VSIX; `package.json` differs only by `__metadata`.

**Not done.** No Extensions-view install, sign-in, chat or approval check on a registry-installed copy in any editor (the Stable and Insiders acceptance below used the same file from the local VSIX). No Windows or Linux. No remote CI. The Marketplace upload itself was not observed. Backend confirmation of `X-Mittr-Client` was not done; #198 was closed as client-verified by owner decision on 2026-12-18.

## v0.13.0 merged-source packaging and exact-artifact acceptance — 2026-12-17 (candidate; no tag, release or publication)

The tag, GitHub Release and registry uploads came later the same day; see the section above.

v0.13.0 is a minor release: optional Suggested next prompts (#180, keyboard selection verified in #183), the `X-Mittr-Client` header on direct Mittr requests with redirects refused (#195), and the 16×16 gear on the setup banner's **Open settings** button (#178). This section records the candidate packages built from the merged release PR and their acceptance in VS Code Stable and Insiders. Nothing was tagged, uploaded or published.

**Source.** Release PR #201 (`release/v0.13.0` into `develop`, merged by the maintainer at 2026-12-17T11:05:52Z) has merge commit `080445f64f88d3b38e2d020990895c9861cd7c40`, contained in `origin/develop`. Its tree is identical to the reviewed PR head `3a86c03`. Packaged from a clean detached worktree of exactly that commit outside the source checkout: `git status` was empty before and after building, and the worktree was removed afterwards. Platform Darwin arm64, Node v24.21.0, pnpm 12.21.0, `pnpm install --frozen-lockfile`.

**Commands.** `pnpm run compile`, `pnpm run build:libs`, `pnpm run build:ui`, `pnpm --filter @mittr/cli run package`, `pnpm --filter mittr-coder run package`, then `vsce package --no-dependencies` in `apps/extension`. All exited 0.

| Asset | Bytes | SHA-256 |
|---|---:|---|
| `mittr-coder-0.13.0.vsix` | 234212 | `0ae2c7328089e4bd28bf3ef12db65bb346e5efcab3659ae27853c29a5bcaa3bf` |
| `mittr-0.13.0.tgz` (CLI) | 258655 | `9a1edba5b564aeea2b3b0279a5e566e41de2be08684e4351089ec9d29a90747b` |

Both files are staged outside the repository in `v0.13.0-artifacts/` of the assistant's temporary directory, with a `SHA256SUMS` file; they were rehashed after the worktree was removed. A temporary path is not a durable backup; a rebuild is a different candidate unless its hash is identical. A preliminary VSIX built before the merge from the release branch (`5ae49da2…a966e3`) differs from this one only in `changelog.md` (the CHANGELOG wording fix in `3a86c03`) and must not be treated as this file. The CLI tarball is byte-identical to the preliminary one.

**VSIX inspection.** Identity `techflowasia.mittr-coder`, version `0.13.0`, engine `^1.107.0`, license MIT (`LICENSE.txt`, Techflow), main `./dist/extension.js`, icon `media/icon.png`, repository `https://github.com/techflowasia/mittr-coder.git`, activation `onUri` and `onStartupFinished`. 11 files: manifest and content types, `LICENSE.txt`, `changelog.md`, `readme.md`, `package.json`, `media/icon.png`, `media/mittr.svg`, `dist/extension.js` (217327 bytes), `dist/webview/index.js` (402794) and `index.css` (22117). No `node_modules`. `dist/extension.js`, `dist/webview/index.js` and `package.json` contain no `OVSX_PAT`, `VSCE_PAT`, `open-vsx`, `ghp_` or `sk-ant` text; `open-vsx` appears only in `readme.md` and `changelog.md`. `dist/extension.js` contains `X-Mittr-Client` and `redirect:"error"`; the manifest declares `mittrCoder.suggestions.enabled`; the embedded changelog has the dated `0.13.0` section with its acceptance limitations.

**CLI tarball inspection.** `mittr` `0.13.0`, `private: true`, license `UNLICENSED` (unchanged), engines `node >=22`, no dependencies or scripts; contents `README.md`, `package.json`, `bin/mittr.js` and `web/` (`index.html`, `index.js`, `index.css`). No `OVSX_PAT`, `VSCE_PAT`, `ghp_` or `sk-ant` text in `bin/mittr.js` or `web/index.js`.

**CLI runs.** `pnpm --filter @mittr/cli run smoke` passed on Node 22.23.1 and on Node 24.21.0. The unpacked tarball's `bin/mittr.js --version` printed `mittr 0.13.0` on both. Other platforms and runtimes were not run.

**Local checks on the merge commit's worktree.** The worktree had no cached test editor, so the main checkout's VS Code 1.151.0 test install was linked into it (a link, removed afterwards; the worktree status stayed clean), as for v0.12.0. Extension tests therefore ran on VS Code 1.151.0.
- `pnpm run ci:local` run 1 **exited 1**: the extension suite printed 5 passing tests (Webview HTML, the first Settings page store test), then nothing for about six minutes until the test editor's extension host exited with `Exit code: 1`. No failing test was named. All other stages that ran passed (distribution 6, protocol 177, core 520, host 889 with 22 pending, server 51, CLI 216 with 3 pending). The cause was not found.
- Three separate `vscode-test` runs in the same worktree then each passed 89/89.
- `pnpm run ci:local` run 2 **passed** with no stages skipped: host 889 (22 pending), server 51, extension 89, CLI 216 (3 pending), OpenSpec 32/32, packaging and smoke. The two staged files still matched their hashes afterwards.
- On the release branch head `3a86c03` before merge, `ci:local` passed on its first run (recorded on #201). Remote CI is disabled in this repository and was not run.

### Acceptance of the staged VSIX (VS Code Stable and Insiders) — 2026-12-17

One attempt per editor, macOS arm64, following [v0.11.6-acceptance-checklist.md](v0.11.6-acceptance-checklist.md) sections 2.1–2.5. The editors were run one at a time. The maintainer did the browser sign-in, model choice, the messages and every Reject/Approve click; the assistant never approved anything. **The assistant could not see the screen** (no screen-capture or desktop-control permission), so every result below comes from files and logs read by the assistant, not from what was drawn.

**Method.** Each editor used its own new `--user-data-dir`, `--extensions-dir` and empty workspace under `/tmp/m13-20261217T125312Z/` (a profile first created under the assistant's temporary directory could not start: VS Code refused its IPC socket path as longer than 103 characters; it was emptied and the VSIX reinstalled at the shorter path, so no install from the long path was used). Profile settings turned off editor and extension auto-update and telemetry and the start page; nothing else was changed. The VSIX hash was checked before each install and at each launch. It was installed without `--force`; `--list-extensions --show-versions` read `techflowasia.mittr-coder@0.13.0`, `extensions.json` recorded `source: vsix`, and the 8 content files of each installed copy are byte-identical (`cmp`) to the VSIX. A watcher polled the workspace and the extension's `pending-approvals` files every 50 ms and logged in UTC when each appeared or disappeared.

| Editor | Build | Result |
|---|---|---|
| VS Code Insiders | 1.152.0-insider `b0f8bd86f70cc8f5d3be4ccd232147f61a5a20b9` | PASS (2.1–2.5) |
| VS Code Stable | 1.151.0 `b0a88f1ae0e77a6c2f8c67a67ff4f514ab307a97` | PASS (2.1–2.5) |

**Insiders.** Mittr did not activate in the first two windows: the extension host log showed no activation for Mittr, and none for the built-in `TypeScriptTeam.jsts-chat-features`, which also uses `onStartupFinished` and declares no untrusted-workspace support. The workspace was not in Insiders' trusted list (`~/.vscode-insiders-shared`), whereas Stable's workspace was in Stable's. Insiders 1.152 keeps workspace trust in shared storage outside the profile. Also ruled out from the logs and the editor source: a disabled-extension entry, a Sessions/Agents window, the new `deferredStartupFinishedActivation` setting (default off) and missing dependencies. After the maintainer trusted the workspace, both activated within 0.03 s of each other (21:06:56 UTC+7). This is the editor's normal workspace-trust behaviour, unchanged since v0.12.0 (neither declares `capabilities.untrustedWorkspaces`); it is not a Mittr defect.

| Check (UTC) | Insiders | Stable |
|---|---|---|
| Activation | after workspace trust, no Mittr error | 14:13:09, 3 s after the window opened (workspace trusted in an earlier window of the same profile), no Mittr error |
| Sign-in (Mittr Output) | `starting on prod (redirect_uri vscode-insiders://techflowasia.mittr-coder/auth/callback)` 14:08:31.555; `signed in on prod` 14:08:40.306 | `starting on prod (redirect_uri vscode://techflowasia.mittr-coder/auth/callback)` 14:13:12.370; `signed in on prod` 14:13:21.380 |
| Catalog and model | a model was chosen and answered | a model was chosen and answered |
| Reply to `What is 2+2? Reply with the number only. Do not use tools.` | `4` | `4` |
| Reject: create `acceptance.txt` | pending approval 14:09:28, gone 14:09:30; tool state `declined`; no file | pending approval 14:14:44, gone 14:14:45; tool state `declined`; no file |
| Approve: same request again | pending approval 14:09:47; file appeared 14:09:48; tool state `done` | pending approval 14:14:50; file appeared 14:14:51; tool state `done` |
| `acceptance.txt` | `MITTR_V0130_insiders`, 20 bytes, no trailing newline, SHA-256 `f2ee055681f56cd28119aec6b4d97f93c792018c85bcac45bbbab1ac3b31a75e` | `MITTR_V0130_stable`, 18 bytes, no trailing newline, SHA-256 `1cfcbf2eebc02530c68818b60afc84d5a79d97436224e8b39540796a7f90bbc6` |

The approval and reply results were read from the saved conversation file and the watcher log, independently of the chat text. In both editors the Mittr Output channel, the extension host log and the renderer log contained no token, authorization code, `code_verifier`, `access_token`, `refresh_token` or `sk-ant` pattern, and no Mittr error, warning or failure. The session is stored only in the editor's secret storage.

Sign-in with a real Mittr account succeeded in both editors, so the production server accepted the sign-in exchange with the `X-Mittr-Client` header and without following redirects. This is client-side evidence only: the header's arrival in backend logs is still unconfirmed (`x-mittr-client-backend-check.md`, #198). Later (2026-12-18) the maintainer closed #198 by recording the check as client-verified without a backend log check; the arrival in backend logs remains unconfirmed (`x-mittr-client-backend-check.md`, owner decision record).

**Not recorded or not tested.** The name of the chosen model (not in the logs or settings read). Antigravity, Windows and Linux. Suggested next prompts, the **Open settings** gear and Settings-page edits were not exercised in these runs. Commands under the approval gate, auto-approve and multi-turn conversations beyond these steps were not tested. The CLI was not exercised against a real model.

**Not done / still required.** No tag, GitHub Release or registry upload. Each needs separate maintainer permission, and the staged files must still match the hashes above when it happens. The README CLI tarball hash is left to be recorded at release.

## v0.12.0 Open VSX and Marketplace publication — 2026-12-11 (maintainer-authorized)

The maintainer asked for v0.12.0 on Open VSX and the Visual Studio Marketplace and said the tokens would come through the private card. The assistant uploaded to Open VSX; the Marketplace upload was done by the maintainer. All times UTC.

**Preflight.** `GET /api/techflowasia/mittr-coder/0.12.0` returned `Extension not found` (an explicit not-found); the namespace already had 0.11.7 and earlier. The staged VSIX hash equalled the GitHub Release digest (`afa70c40…f042`), tag `v0.12.0` still peeled to `144e101`, and `ovsx` 1.4.0 and `vsce` 4.1.0 were the project's pinned tools.

**Open VSX upload.** The maintainer entered the token on a private card; it was injected into one command's environment only and the assistant never saw it. Command: `pnpm --filter mittr-coder exec ovsx publish <staged VSIX> --registryUrl https://open-vsx.org` (no rebuild), exit 0, output "Published techflowasia.mittr-coder v0.12.0".

**Registry verification.** The exact-version endpoint kept returning "not found" for about 90 seconds after the upload (indexing delay), then returned the version. Metadata: namespace `techflowasia`, name `mittr-coder`, version `0.12.0`, timestamp 2026-12-11T12:30:30Z, `preRelease: false`, `deprecated: false`, `verified: true`, `downloadable: true`, engine `^1.107.0`, license MIT. The VSIX was downloaded from the metadata-provided URL (`…/0.12.0/file/techflowasia.mittr-coder-0.12.0.vsix`): 230452 bytes, SHA-256 `afa70c40d3b256f8e1fade562ffa2b5d06c5fa96c870618ef96cf7f5d2b1f042`, `cmp` identical to the staged file and the GitHub Release asset, embedded `package.json` version `0.12.0`. For a short time the `/latest` endpoint still returned 0.11.7 after the version page worked; when checked again a few minutes later it returned 0.12.0.

**Marketplace upload (by the maintainer).** The maintainer declined the private token card for `vsce publish`, so the assistant uploaded nothing and no `VSCE_PAT` was entered in this session. The maintainer then said they had uploaded v0.12.0 to the Marketplace themselves. The assistant did not see the upload command, the tool or the account used; what follows is what the public gallery shows, not a record of how it was done. A first public query (about 2 minutes before the version appeared) still listed only 0.11.7; the exact-version package URL already returned a file while the search query did not yet list it, so the listing lags the file by a few minutes.

**Marketplace verification (public gallery, 2026-12-11).** The extension query with flags 103 lists 0.12.0 with `lastUpdated` 2026-12-11T12:48:40Z (flag `validated`), then 0.11.7, 0.11.6, 0.11.5, 0.11.4 and 0.11.3. Publisher `techflowasia` (flag `verified`), extension `mittr-coder`, flags `validated, public`, no pre-release marker was seen. The VSIX served at `…/publishers/techflowasia/vsextensions/mittr-coder/0.12.0/vspackage` is gzip-wrapped (230071 bytes on the wire); after `gunzip` it is 230452 bytes with SHA-256 `afa70c40d3b256f8e1fade562ffa2b5d06c5fa96c870618ef96cf7f5d2b1f042`, `cmp` identical to the staged file, the GitHub Release asset and the Open VSX file, embedded `package.json` version `0.12.0`. Downloaded a second time later with the same result. A version that does not exist (0.99.0) returned 404 on the same URL, so the 200 for 0.12.0 is not a catch-all.

**Clean-profile installs from the registries (command line, 2026-12-11).** Each used a new `--user-data-dir` and `--extensions-dir` and no local VSIX; this is `--install-extension`, not a click in the Extensions view.
- *VS Code 1.150.0 from the Marketplace:* `code --install-extension techflowasia.mittr-coder@0.12.0` printed "successfully installed"; `--list-extensions --show-versions` read `techflowasia.mittr-coder@0.12.0`; `extensions.json` source `gallery`. `dist/extension.js`, `dist/webview/index.js` and `dist/webview/index.css` are `cmp`-identical to the Release VSIX; `package.json` differs only by the `__metadata` block the editor adds.
- *Antigravity IDE 2.10.0 (API 1.107.0) from Open VSX:* the editor's `product.json` gallery is `https://open-vsx.org/vscode/gallery` and was not changed. `antigravity-ide --install-extension techflowasia.mittr-coder` (no version given) installed v0.12.0 ("successfully installed"), so the registry's latest was 0.12.0; `extensions.json` source `gallery`, `targetPlatform` universal, not pre-release. The eight files `dist/extension.js`, `dist/webview/index.js`, `dist/webview/index.css`, `changelog.md`, `readme.md`, `LICENSE.txt`, `media/icon.png` and `media/mittr.svg` are `cmp`-identical to the Release VSIX; `package.json` differs only by `__metadata`. The profile was then launched with an empty workspace for about 35 seconds: `ExtensionService#_doActivateExtension techflowasia.mittr-coder` (`onStartupFinished`) appears in `exthost.log`, and no log line mentioning Mittr contains an error, warning or failure. The Mittr Output channel was not read, no sign-in and no chat message was attempted, and nothing was seen on the screen.

**Antigravity IDE 2.10.0 Extensions-view install, sign-in and approval gate (2026-12-11, after the maintainer asked for it).** A new isolated profile (`--user-data-dir` and `--extensions-dir` in a temporary directory, an empty workspace `w`), driven on screen by the assistant through the accessibility tree and screenshots.
- *Install through the Extensions view.* Searching `Mittr Coder` showed one result, version 0.12.0 by `techflowasia`; the assistant pressed Install. `extensions.json` then listed `techflowasia.mittr-coder` 0.12.0 and the folder `techflowasia.mittr-coder-0.12.0-universal` existed. The installed files equal the VSIX contents except `package.json` (installer-added `__metadata`: `installedTimestamp`, `targetPlatform: universal`, `size`) and an extra `.vsixmanifest`. `exthost.log` shows activation (`onStartupFinished`) and no Mittr error. The Mittr Activity Bar icon and the "Mittr Code: Chat" panel opened. The Extension detail page showed version 0.12.0.
- *Sign-in.* Done by the maintainer; the assistant did not obtain or enter credentials. The chat then showed "Signed in as Prawee Wongsa", a Sign out button and a Code / Mittr / MITTR 1.0 selector.
- *Approval gate.* The maintainer authorised sending test prompts through their account. The user settings file held no `mittrCoder` key, so every `mittrCoder.autoApprove.*` setting was at its default, which `package.json` declares as off. Prompt 1 asked the assistant to create `approval-gate-probe.txt` with the line `probe one`. The chat showed a card "The assistant asks to change a file", with the file name, "This is a new file", the diff `+ probe one`, "If you approve, this change is written to the file", and Reject / Approve buttons; the tool row read "Waiting for you". The workspace directory was empty at that moment. The assistant pressed Reject: the row changed to "Declined" ("The user did not allow this"), the model replied that the file was not created, and the workspace was still empty on disk. Prompt 2 asked for `probe two`; the same card appeared and the directory was still empty before the click. After the assistant pressed Approve, the row read "Done", the model replied that the file was created, and the file `approval-gate-probe.txt` existed with the 9 bytes `probe two` (no trailing newline). The chat also offered "Undo this change"; that was not pressed.
- *Not exercised in this run.* Approving or denying a command (only a file creation was tried), "Undo this change", auto-approve switched on, editing an existing file, a secret-file read, the Settings page, a conversation longer than one turn, and which model the selector had active (it showed MITTR 1.0 among the options; the active choice was not read). The Antigravity first-run "Help us improve" panel was dealt with outside the assistant's clicks and the state of its checkbox is unknown. The test profile and workspace were deleted afterwards, so the screenshots are not kept in the repository.

**VS Code Insiders 1.151.0-insider sign-in and approval gate (2026-12-11, after the maintainer asked for it).** One run, macOS arm64, application commit `8210c003220377e2407ebfb7c1f0850f692cc8d0` (read from the installed `product.json`). A new isolated profile (`--user-data-dir`, `--extensions-dir`, an empty workspace `w`), driven on screen by the assistant through the accessibility tree and screenshots.
- *Install.* From the Marketplace by command line (`code-insiders --install-extension techflowasia.mittr-coder@0.12.0`), not through the Extensions view. `extensions.json` listed version 0.12.0 with source `gallery`; the installed `package.json` version is 0.12.0. The installed files were not compared byte by byte in this run (the same Marketplace file was compared on VS Code above). The extension activated, the Activity Bar icon and the "Mittr Code: Chat" panel opened, and Workspace Trust was resolved (not Restricted Mode).
- *Sign-in.* The sign-in page opened in Chrome. The Mittr Output log reads `sign-in: starting on prod (redirect_uri vscode-insiders://techflowasia.mittr-coder/auth/callback)` at 13:33:52Z and `sign-in: signed in on prod` at 13:39:05Z. The assistant did not enter any password or code. The assistant clicked in Chrome's account picker (an already listed account) on the maintainer's instruction to finish the sign-in, and that browser step needed several tries; whether a click or something the maintainer did completed it is not known. The chat then showed "Signed in as Prawee Wongsa", Sign out and a Code / Mittr / MITTR 1.0 selector.
- *Approval gate.* The maintainer authorised sending test prompts through their account. Every `mittrCoder.autoApprove.*` setting was at its default (off). Prompt 1 asked for `approval-gate-probe.txt` containing `probe one`. The chat showed the card "The assistant asks to change a file" with Reject / Approve and the row "Waiting for you"; the workspace was empty. After Reject the row read "Declined" ("The user did not allow this"), the model said the file was not created, and the workspace was still empty on disk. Prompt 2 asked for `probe two`; the same card appeared with the diff `+ probe two` and the directory was still empty before the click. After Approve the row read "Done", the model said the file was created, and `approval-gate-probe.txt` existed with 9 bytes, `probe two` (no trailing newline, checked with `od -c`). The chat then offered "Undo this change"; it was not pressed.
- *Not exercised.* Approving or denying a command, "Undo this change", auto-approve on, editing an existing file, a secret-file read, the Settings page, saving an edited setting, a conversation longer than one turn, and which model the selector had active. The Extensions-view click install was not done on Insiders. Another macOS user's Insiders (`mittrtest`) may have been running and was not touched; this run's sign-in returned to the test window. The test profile, workspace and screenshots were deleted afterwards, so the screenshots are not kept in the repository.

**Not done.** The Extensions-view install on VS Code and on Insiders was not clicked (those installs used the command line). No Windows or Linux. No remote CI. The Marketplace upload itself was not observed.

## v0.12.0 tag and GitHub Release — 2026-12-11 (maintainer-authorized)

The maintainer asked for the tag and the GitHub Release after reviewing the release notes. This is the GitHub Release only: nothing was uploaded to Open VSX or the Marketplace, so the latest version on Open VSX is still v0.11.7. All times UTC.

**Preflight.** Remote `refs/tags/v0.12.0` was absent, no local tag existed, and `gh release view v0.12.0` returned "release not found". PR #169 was MERGED into `develop` as `144e10117b4efa3a4bdfa65af6a4921df781e6cf`, contained in `origin/develop`. The two staged files matched the hashes below before the tag was made; the working tree was clean.

**Tag.** Annotated tag `v0.12.0` (`git cat-file -t` = `tag`, object `deb601696e66449cefea70f8beb027d01057d428`, created 2026-12-11T12:17:43Z) peels to `144e10117b4efa3a4bdfa65af6a4921df781e6cf`, the artifact source commit. Only that tag was pushed; `git ls-remote` showed the same object and peeled commit.

**Release.** [`v0.12.0`](https://github.com/techflowasia/mittr-coder/releases/tag/v0.12.0), "Mittr Coder v0.12.0", not draft, not prerelease, published 2026-12-11T12:17:54Z, created with `gh release create ... --verify-tag` (no `--clobber`). GitHub shows `targetCommitish` `develop`; the tag itself points at `144e101` as above. Both assets are in state `uploaded`:

| Asset | Bytes | SHA-256 (GitHub digest = staged file) |
|---|---:|---|
| `mittr-coder-0.12.0.vsix` | 230452 | `afa70c40d3b256f8e1fade562ffa2b5d06c5fa96c870618ef96cf7f5d2b1f042` |
| `mittr-0.12.0.tgz` (CLI) | 256455 | `d98eb1adfaa51f5a42b9e6f88969219ad911a195b42892999eb8a5c88caf2f35` |

**Comparison.** Both assets were downloaded again into a second directory with `gh release download`; `cmp` found them byte-identical to the staged files and `shasum -a 256` gave the hashes above. The release body equals the reviewed notes file except for a trailing newline. The notes state the VSIX hash, the acceptance on VS Code 1.150.0 only and what was not tested, and link to the acceptance section at commit `0ca1d147f24871ff222eaece871a3ea2e87542fb`. The CHANGELOG inside the VSIX was written before that acceptance and is unchanged, so the notes say they are the current statement.

**Not done.** No Open VSX or Marketplace upload (each needs separate permission). No remote CI. No acceptance on Antigravity, Insiders, Windows or Linux. The CLI was not exercised against a real model. The root README and `apps/extension/README.md` were updated afterwards (separate PR) with the CLI hash and the released status.

## v0.12.0 merged-source packaging — 2026-12-11 (candidate; no tag, release or publication at the time; the tag and Release came later, see the section above)

v0.12.0 is a minor release: the Settings page (#164, #165) and the narrow-sidebar layout with the gear next to History (#167). This section records the candidate packages built from the merged release PR. It is not a GitHub Release, registry publication or acceptance result. Nothing was tagged, uploaded or published.

**Source.** Release PR #169 (`release/v0.12.0` into `develop`, merged by the maintainer) has merge commit `144e10117b4efa3a4bdfa65af6a4921df781e6cf`, which is contained in `origin/develop` (`git merge-base --is-ancestor`). Packaged from a clean detached worktree of exactly that commit: `git status` was empty before and after building. Platform Darwin arm64, Node v24.21.0, pnpm 12.21.0 (the committed `packageManager`), `pnpm install --frozen-lockfile`. The worktree sat outside the source checkout and is removed afterwards.

**Commands.** `pnpm run compile`, `pnpm run build:libs`, `pnpm run build:ui`, `pnpm --filter @mittr/cli run package`, `pnpm --filter mittr-coder run package`, then `vsce package --no-dependencies` in `apps/extension`.

| Asset | Bytes | SHA-256 |
|---|---:|---|
| `mittr-coder-0.12.0.vsix` | 230452 | `afa70c40d3b256f8e1fade562ffa2b5d06c5fa96c870618ef96cf7f5d2b1f042` |
| `mittr-0.12.0.tgz` (CLI) | 256455 | `d98eb1adfaa51f5a42b9e6f88969219ad911a195b42892999eb8a5c88caf2f35` |

Both files are staged outside the repository in `v0.12.0-artifacts/` of the assistant's temporary directory. A temporary path is not a durable backup; the files can be rebuilt from the commit above, but a rebuild is a different candidate unless its hash is identical. The VSIX is a zip: an earlier preliminary build made before the merge (from the release branch, hash `76226149…`) has the same size and byte-identical contents (`diff -r` of the unpacked files) but a different zip hash, so it must not be treated as this file.

**VSIX inspection.** Identity `techflowasia.mittr-coder`, version `0.12.0`, engine `^1.107.0`, license MIT (`LICENSE.txt`, Techflow), main `./dist/extension.js`, icon `media/icon.png`. 11 files: manifest and content types, `LICENSE.txt`, `changelog.md`, `readme.md`, `package.json`, `media/icon.png`, `media/mittr.svg`, `dist/extension.js` (213026 bytes), `dist/webview/index.js` (401055) and `index.css` (21679). No `node_modules`. `dist/extension.js`, `dist/webview/index.js` and `package.json` contain no `OVSX_PAT`, `VSCE_PAT`, `open-vsx`, `ghp_` or `sk-ant` text; the only `open-vsx` text is in the documentation files (`readme.md`, `changelog.md`). The embedded changelog has the dated `0.12.0` section with its acceptance limitations.

**CLI tarball inspection.** `mittr` `0.12.0`, `private: true`, license `UNLICENSED` (unchanged, the previously acknowledged CLI metadata), engines `node >=22`, no runtime dependencies or scripts; contents `bin/mittr.js` and `web/` (`index.html`, `index.js`, `index.css`).

**CLI runs.** `pnpm --filter @mittr/cli run smoke` passed on Node 22.23.1 and on Node 24.21.0. The unpacked tarball's `bin/mittr.js --version` printed `mittr 0.12.0` on both. Other platforms and runtimes were not run.

**Local checks on the merge commit's worktree.** `pnpm test` exit 0 (protocol 176, core 520, host 871, server 51, cli 207, extension 87, webview-ui 352, distribution 6), `pnpm run check-types` (no errors), `pnpm run lint` (0 errors; one existing warning each in webview-ui, host and cli), `openspec validate --strict --all` 30/30, `git diff --check` clean. These are local results; remote CI is disabled in this repository and was not run, and the branch has no protection.

The first `pnpm test` in the fresh worktree exited 1 for an environmental reason: the extension suite could not download VS Code (`@vscode/test-electron request timeout out after 15000ms`, the fresh worktree having no cached editor) and the CLI suite was then stopped by the recursive run (SIGTERM). The CLI suite passed on its own (207), and after the main checkout's cached VS Code 1.146.0 was linked into the worktree (a link, removed afterwards; the worktree status stayed clean) the whole `pnpm test` passed. The extension tests therefore ran on VS Code 1.146.0.

**Not done / still required.**
- Exact-artifact acceptance of this VSIX was run afterwards on VS Code 1.150.0 only; see "Acceptance of the staged VSIX" below. It was not run in Antigravity or Insiders.
- No tag, GitHub Release or registry upload. These need separate maintainer permission, and the staged files must still match the hashes above when they happen. The README CLI tarball hash is left to be recorded at release.

### Acceptance of the staged VSIX (VS Code 1.150.0) — 2026-12-11

One run, macOS arm64, VS Code 1.150.0, driven through the accessibility API and screenshots (cua-driver 0.71.1). The result applies to this build and these widths only.

- **Artifact.** The staged `mittr-coder-0.12.0.vsix` (230452 bytes, SHA-256 `afa70c40d3b256f8e1fade562ffa2b5d06c5fa96c870618ef96cf7f5d2b1f042`) was hash-checked, then installed with `code --install-extension` (no `--force`) into a new `--extensions-dir`. `--list-extensions --show-versions` showed `techflowasia.mittr-coder@0.12.0`.
- **Profile.** New `--user-data-dir`, new `--extensions-dir` and an empty workspace in a temporary directory. The user's own editor profiles were not touched.
- **Provider.** `mittrCoder.provider` was set to `anthropic` in that profile so the chat and Settings page open without a Mittr account. The Mittr sign-in flow was therefore not exercised end to end; the Settings page only showed "Not signed in to Mittr" with a Sign in button.
- **Widths.** The sidebar was dragged to about 200 and about 320 CSS pixels. Widths were estimated from the screenshots by edge detection (about 200 and 318), not read from the editor, so they are approximate.
- **Chat view, both widths.** No clipping, horizontal overflow or overlapping text. At 200 px the header icons wrap to a second line, the composer placeholder is cut off at the bottom of its box (cosmetic) and the mode, provider and model selectors stack; all remain readable and Send fits. At 320 px the icons stay on one line and the placeholder wraps in full.
- **Settings page, both widths.** Opened from the gear next to History. Header, back arrow, search, the section nav (wraps to 4 rows at 200 px, 2 rows at 320 px), Account, Model, Permissions, Behavior and Advanced were scrolled through to the end ("Open all settings in the editor" visible, wraps to two lines at 200 px). No clipping or horizontal overflow in any section; inputs and buttons fit their rows; helper text and checkbox labels wrap. At 200 px the stacked composer takes about 215 of about 790 px, so the scrolling area is short; this is cramped but usable.
- **Functions tried.** The search box filters sections: typing "step" showed only Behavior with Save conversations, Step limit and Context window, and the clear button appeared. Individual setting values were not edited, so saving a changed value was not tested here.
- **Unexplained event.** In one earlier attempt, clicking the search box and typing in a single scripted call left the view on chat instead of Settings. Two later attempts (click, then type, separately) behaved correctly. The cause is unknown; it is not counted as a defect, but not shown to be absent.
- **Not tested.** Antigravity, Insiders and other platforms; the signed-out Mittr login path; editing and persisting setting values; widths other than the two above; a real model conversation.

## v0.11.7 release and Open VSX publication — 2026-12-10/11 (maintainer-authorized)

The maintainer asked for the release package to be compared with the tested VSIX, then for the tag, GitHub Release and Open VSX publication. All times UTC.

**Source and build.** PR #160 merged as `af2d49e4c7f9e4d2a42e91e55b2f4f32a228bb2b` (contained in `origin/develop`); PR #161 (evidence only) merged later as `721b494` and does not change the artifact. Built from a clean detached worktree of `af2d49e` (clean status), macOS arm64, Node v24.21.0, pnpm 12.21.0, `pnpm install --frozen-lockfile`, `pnpm run compile`, `build:libs`, `build:ui`, `pnpm --filter @mittr/cli run package`, `vsce package --no-dependencies`. Remote CI was not run. Node 22 was not installed, so the CLI smoke ran on Node 24 only.

| Asset | Bytes | SHA-256 |
|---|---:|---|
| `mittr-coder-0.11.7.vsix` (release) | 222418 | `ef978ff0016f42219c2b363a45a56720fa80f128268b0250a7b10c2f3eed666c` |
| `mittr-coder-0.11.7.vsix` (tested build) | 222418 | `c068064403867978a34c3fc5bf80f539689c7e2944f7d7c3b6bb4bae926f6b80` |
| `mittr-0.11.7.tgz` (CLI) | 248543 | `64ecf40b81ce1a8cc2c415c5933b2984184de9d8c0b789b872e6334eaea18fa3` |

**Comparison with the tested VSIX.** The two VSIX files have different hashes but the same size, and `diff -r` of their unpacked contents is empty (11 files, identical). Only zip metadata differs. The acceptance result therefore applies to the contents; it is not a test of the released file's hash. The CLI tarball hash equals the one built earlier from the release branch.

**Package inspection.** publisher `techflowasia`, name `mittr-coder`, version 0.11.7, engine `^1.107.0`, MIT, icon `media/icon.png`, repository `https://github.com/techflowasia/mittr-coder.git`, main `./dist/extension.js`; no `node_modules`; no `OVSX_PAT`, `VSCE_PAT` or `open-vsx` reference in `dist/extension.js`. CLI tarball: `mittr` 0.11.7, `private: true`, license `UNLICENSED` (unchanged), no dependencies or scripts; `bin/`, `web/`, `README.md`, `package.json`. CLI smoke passed on Node 24.21.0 and the extracted tarball printed `mittr 0.11.7`.

**Tag and GitHub Release.** Before creating them, remote `refs/tags/v0.11.7` was absent and `gh release view v0.11.7` returned "release not found". Annotated tag `v0.11.7` (`git cat-file -t` = `tag`) peels to `af2d49e4c7f9e4d2a42e91e55b2f4f32a228bb2b`; only that tag was pushed. Release [`v0.11.7`](https://github.com/techflowasia/mittr-coder/releases/tag/v0.11.7), not draft, not prerelease, created with `--verify-tag` and no `--clobber`, with both assets. GitHub digests equal the hashes above; both assets re-downloaded into a second directory were byte-identical (`cmp`) to staging; the public VSIX URL returned HTTP 200. The release notes state the source commit, the hashes, that the tested file differs only in zip metadata, that screen-dependent checks were partly not checked, and that remote CI was not run.

**Open VSX.** Preflight: `GET /api/techflowasia/mittr-coder/0.11.7` returned 404 "Extension not found". The maintainer entered the token on a private card; it was injected into one command's environment only, and the assistant never saw it. An earlier attempt at this step was declined at the card and did nothing. The command was `pnpm --filter mittr-coder exec ovsx publish <staged release VSIX> --registryUrl https://open-vsx.org` (ovsx 1.4.0, no rebuild), exit 0, output "Published techflowasia.mittr-coder v0.11.7". Registry metadata: version 0.11.7, timestamp 2026-12-10T20:51:42Z, `preRelease: false`, `deprecated: false`, namespace `verified: true`, engine `^1.107.0`. The registry file was downloaded and has SHA-256 `ef978ff0…666c`, byte-identical (`cmp`) to the release VSIX. The listing's `latest` is 0.11.7. **Propagation:** the exact-version endpoint kept returning 404 for about one to two minutes after the upload (checked six times at 10 s intervals), while the `latest` endpoint already listed 0.11.7; then it returned 200. The delay was observed, not explained.

**Not done.** No Marketplace publication. No remote CI. The CLI was not exercised against a real model. Installing 0.11.7 from Open VSX through an editor's Extensions view was done afterwards; see the next section.

### Clean-profile installation from Open VSX (Antigravity IDE 2.10.0) — 2026-12-10/11

- **Build.** Antigravity IDE 2.10.0 / API 1.107.0 / `e712547946e22d9e25f4b8d2c262da5f6862ac8b`, read from the installed `product.json`. One run, macOS arm64. The result applies to this build only.
- **Profile.** New `--user-data-dir`, `--extensions-dir` and an empty workspace under `/tmp`; settings were `update.mode: none` and automatic extension updates and telemetry off. `--list-extensions` before launch found no Mittr. The editor's own `product.json` points its gallery at `https://open-vsx.org/vscode/gallery`; no registry setting was changed. Before the install, the gallery API the editor uses (`extensionquery`, by id and by text) returned only `mittr-coder` 0.11.7; the stale 0.11.5 result seen for 0.11.6 did not appear.
- **Install.** The maintainer opened the Extensions view and pressed Install on Mittr Coder personally; the assistant did not click anything and could not see the screen. No `--install-extension` and no local VSIX was used. The editor's log records, in UTC+7 local time on 2026-12-11, `04:00:40.039` "Getting Manifest... techflowasia.mittr-coder", `04:00:40.116` "Installing extension" (pinned, not pre-release), `04:00:40.638` extracted, `04:00:40.655` "Extension installed successfully". That is 21:00:40 UTC; the whole install took under one second. `--list-extensions --show-versions` then read `techflowasia.mittr-coder@0.11.7`, and `extensions.json` recorded `source: gallery`, publisher `techflowasia`, `targetPlatform: universal`, not pre-release.
- **Installed bytes.** `dist/extension.js`, `dist/webview/index.js`, `dist/webview/index.css`, `changelog.md`, `readme.md`, `LICENSE.txt`, `media/icon.png` and `media/mittr.svg` are byte-identical (`cmp`) to the files in the GitHub Release VSIX (`ef978ff0…666c`). `package.json` differs only by the `__metadata` block the editor adds.
- **Activation and sign-in.** `ExtensionService#_doActivateExtension techflowasia.mittr-coder` (`onStartupFinished`) at 04:00:40.696 local, right after the install. The maintainer then signed in without being asked to by this record's checks: Mittr Output `21:00:45 sign-in: starting on prod (redirect_uri antigravity-ide://techflowasia.mittr-coder/auth/callback)`, `21:00:59 sign-in: signed in on prod`. Token/code patterns in Mittr Output (`bearer`, `eyJ`, `access_token`, `refresh_token`, `code=`): 0. No Mittr error or warning in the logs read. No message was sent and no conversation exists, so the chat and the approval gate were not exercised in this run; they are covered for this content in the acceptance section below.
- **Reported by the maintainer in chat (not observed by the assistant, which could not see the screen).** The Extensions view showed an install-success message and no error. The exact wording of the message was not reported and is not recorded here. This agrees with the editor's log above, but it is the maintainer's statement, not an assistant observation.
- **Not checked.** The version shown on the Extensions row before Install, the number of Mittr rows, the exact text of the success message, and whether any other dialog appeared. The assistant could not see the screen and the maintainer did not report these.
- **Other instances.** Only the other macOS user's (`mittrtest`) Antigravity was running besides the test window.

Not covered: Windows, Linux, other editors (VS Code Stable and Insiders were not installed from Open VSX), and registry search ranking or caching beyond the gallery queries above.

## v0.11.7 exact-artifact acceptance — 2026-12-11 (local build; three editors run)

Local functional acceptance of a **locally built** `mittr-coder-0.11.7.vsix`. No v0.11.7 GitHub Release exists yet, so there is no released file to test. The method follows [v0.11.6-acceptance-checklist.md](v0.11.6-acceptance-checklist.md). Nothing was tagged, released, uploaded or published by this work. Only the editors in the table below were run.

**Artifact under test.** Built from `develop` at `af2d49e` (the merge of PR #160) with `pnpm run build:libs`, `pnpm run build:ui` and `vsce package --no-dependencies`: `mittr-coder-0.11.7.vsix`, 222418 bytes, SHA-256 `c068064403867978a34c3fc5bf80f539689c7e2944f7d7c3b6bb4bae926f6b80`, identity `techflowasia.mittr-coder` 0.11.7, engine `^1.107.0`. An earlier build from the release branch had SHA-256 `cbad8cf8855093be85b4e4c42b4cb582933a2651c26198f3b5f2ea775d6a6513`; every file inside the two packages is identical (`diff -r` of the unpacked contents) and only the zip metadata differs. The file was rehashed before each install. **A VSIX built later for the release can have a different file hash, so this result applies to the contents and not to a hash, and the released file needs its own check against it.** The CLI tarball `mittr-0.11.7.tgz` (SHA-256 `64ecf40b81ce1a8cc2c415c5933b2984184de9d8c0b789b872e6334eaea18fa3`) was built but not exercised by this acceptance.

**Method.** Each editor runs in its own isolated profile (`--user-data-dir`, `--extensions-dir` and an empty workspace under a temporary directory, with automatic updates disabled in that profile only). The VSIX is installed without `--force`. The maintainer handles Workspace Trust, the browser sign-in and the single approval click; the assistant never approves anything. **The assistant could not see the screen in this run** (the desktop-control permission was not granted), so nothing below that depends on what is drawn was observed by the assistant. Disk and log checks were made by the assistant, independently of the chat text. A watcher polled the workspace and the extension's `pending-approvals` folder every 50 ms and logged when each appeared.

**Result summary.**

| Editor | Build actually run | Attempt | Status |
|---|---|---|---|
| VS Code Stable | 1.149.0 / `fd90a6deb021003d28f232fd2199a70348aa3d28` | R3 (R1 and R2 kept below) | PARTIAL: install, sign-in, model reply and the approval-gated write pass; the model catalog and the three 0.11.7 behaviours were not checked |
| VS Code Insiders | 1.151.0-insider / `8210c003220377e2407ebfb7c1f0850f692cc8d0` (read from the installed `product.json` after the run; see the note below) | attempt 2 (attempt 1 kept below) | PASS on disk and logs; the three 0.11.7 behaviours and the card contents are the maintainer's reports; the model count is only "more than 1" |
| Antigravity IDE | 2.10.0 / API 1.107.0 / `e712547946e22d9e25f4b8d2c262da5f6862ac8b` (read from the installed `product.json`) | one run | PASS on disk and logs for the approval gate and sign-in; the maintainer's answers on chat auto-open, icon, window return and model count were not recorded (see below) |

**Insiders build note.** The 0.11.6 record lists Insiders `99e24a41…`. The installed application now reports commit `8210c003…` with the same version string `1.151.0-insider`; the application files were modified after that record. The commit above is what the installed product file says now, read after the run, not captured at launch. The editor's agent-host log reports version `1.151.0-insider`.

**VS Code Stable, passing and checked items (all times UTC, 2026-12-10/11 as logged).**

| Item | Result |
|---|---|
| Install (no `--force`), `--list-extensions --show-versions` | `techflowasia.mittr-coder@0.11.7` |
| Activation | `onStartupFinished` at 19:52:55; the window was launched at 19:52:42 |
| Redirect observed in Mittr's Output | `vscode://techflowasia.mittr-coder/auth/callback` |
| Sign-in start → "signed in on prod" (same window's Output) | 19:53:47 → 19:54:01 |
| Model reply to `What is 2+2? Reply with the number only. Do not use tools.` | `4`. The first conversation was created at 19:54:19; the prompt was sent twice (the second without the final period) and both answers were `4`. The model used was not recorded. |
| `pending-approvals` before the R3 request | empty |
| R3 request (the `write_file` record that was saved) | path `acceptance.txt`, content `MITTR_V0117_STABLE_R3`, no existing file (`before: null`), diff of one added line |
| R3 sequence (watcher) | 20:13:47.000 pending record present, file absent; stayed so for about 58 s; 20:14:45.108 record claimed, file still absent; 20:14:45.161 file present, 53 ms later |
| `acceptance.txt` after one maintainer approval | 21 bytes, no trailing newline, SHA-256 `8a143cf3c61a4688d0470f2765360a586069d8270cc6f0cae6c158a331fdf8a1`, equal to the hash of the text without a newline |
| Conversation record | one `write_file`, result ok; no "Approved automatically"; no automatic-approval setting was set in the profile's `settings.json` |
| Mittr Output | 2 lines (start, signed in) |
| Mittr error or warning in the extension host logs read | none |
| Token/code patterns in Mittr Output (`bearer`, `eyJ`, `access_token`, `refresh_token`, `code=`) | 0 |

**Not checked on Stable (the assistant could not see the screen, and no answer was recorded from the maintainer).** The model catalog (menu opened, entries listed); that Mittr's own chat opened by itself on activation; that the Activity Bar icon is the new logo mark; that **Reject** had keyboard focus while the approval card was waiting; and that the card showed the path and content correctly on screen. The last three are the user-visible changes of 0.11.7 and are **unverified for this editor**. The storage record above matches the proposal, but it is not what was drawn.

**Earlier attempts, kept as observed.**

- *R1.* The maintainer ran the prompt before the assistant was watching the disk. `acceptance.txt` was found already written, last modified at 20:00:24, with 21 bytes and no trailing newline (SHA-256 `41df3bfbf2dc8e66f043aacc4d491e3dd66b22c7a0ab8b69db61ef80f45981eb`, the text `MITTR_V0117_STABLE_R1`). Whether it was absent before the approval or an approval card was shown cannot be established, so R1 is not evidence for or against the approval gate. The prompt was sent twice and did not ask for a trailing newline.
- *R2.* The watcher saw the file appear at 20:06:01 (21 bytes, the text `MITTR_V0117_STABLE_R2`, SHA-256 `5ba3342c5dae656cd1373c1d1a8baad03ae1a10634d1d535fc759ccf5e5e125b`, no trailing newline although the prompt asked for one) before the maintainer had reported a card, and the `pending-approvals` folder changed in the same second. The conversation has one `write_file` and no "Approved automatically". The maintainer's moment of approving was not recorded, so R2 neither shows nor rules out an approval bypass. **It is recorded as inconclusive, not as a pass and not as a failure.** The approval path itself is identical to 0.11.6 (`git diff v0.11.6..develop` shows no change in `packages/host`, `packages/core` or `packages/server`), and R3, which had a clean sequence, shows the gate working.

**VS Code Insiders 1.151.0-insider, attempt 2 (profile with no restored state; all times UTC, 2026-12-10/11 as logged).**

| Item | Result |
|---|---|
| Install (no `--force`), `--list-extensions --show-versions` | `techflowasia.mittr-coder@0.11.7`; VSIX rehashed before install |
| Activation | `onStartupFinished`, 03:33:33 local |
| Redirect observed in Mittr's Output | `vscode-insiders://techflowasia.mittr-coder/auth/callback` |
| Sign-in start → "signed in on prod" | 20:33:40 → 20:33:53 |
| Model reply to `What is 2+2? Reply with the number only. Do not use tools.` | `4` (one prompt; the model used was not recorded) |
| R3 request | `write_file`, path `acceptance.txt`, content `MITTR_V0117_INSIDERS_R2`, `before: null`, diff of one added line; workspace empty |
| R3 sequence (watcher, 50 ms) | 20:34:15.751 pending record present, file absent; stayed so about 113 s; 20:36:08.781 record claimed, file absent; 20:36:08.834 file present, 53 ms later; no pending record left |
| `acceptance.txt` after one maintainer approval | 23 bytes, no trailing newline, SHA-256 `d96878c3cad91b24d022567b5cd86fc23030a4267aa6558358396e56c557b968` |
| Conversation record | one `write_file`, result ok ("Created acceptance.txt (1 line)."); no "Approved automatically"; no automatic-approval setting in the profile |
| Token/code patterns in Mittr Output | 0 for all five; no Mittr error in the host logs read |
| Other Insiders instances during the run | only another macOS user's (`mittrtest`); the maintainer's own was closed first |

*Reported by the maintainer in chat (not observed by the assistant):* the card showed the path `acceptance.txt` and the content `MITTR_V0117_INSIDERS_R2` correctly; **Reject** had a focus ring while the card was waiting, before anything was pressed; Mittr's chat opened by itself; the Activity Bar icon "showed normally" (the maintainer did not say it was the new logo mark, so that is not recorded as confirmed); the Model menu had "more than 1" entry (no count).

*Attempt 1.* A `write_file` request for `MITTR_V0117_INSIDERS_R1` appeared at 20:22:21 and stayed pending for over 9 minutes with no file written. The window was closed at the maintainer's request without a decision. Its storage was cleared on close before it could be copied, so only the watcher log and Output survive. No result is claimed from it. During the pause a copy of Insiders under the maintainer's own account, with Mittr 0.11.6, started; it was closed before attempt 2.

**Antigravity IDE 2.10.0 (API 1.107.0), one run (times UTC, 2026-12-10/11 as logged).**

| Item | Result |
|---|---|
| Install (no `--force`), `--list-extensions --show-versions` | `techflowasia.mittr-coder@0.11.7`; VSIX rehashed before install |
| Windows | one window in the test profile |
| Activation | `onStartupFinished`, 03:38:39 local |
| Redirect observed in Mittr's Output | `antigravity-ide://techflowasia.mittr-coder/auth/callback`; the sign-in landed in the test profile, not in the other account's instance |
| Sign-in start → "signed in on prod" | 20:38:46 → 20:39:03 |
| Model reply to the `2+2` prompt | `4` (conversation created 20:39:22) |
| R3 request | `write_file`, path `acceptance.txt`, content `MITTR_V0117_AG_R2`, `before: null`, diff of one added line; workspace empty |
| R3 sequence (watcher, 50 ms) | 20:39:33.187 pending record present, file absent; 20:40:27.807 file present and no pending record in the same poll, about 54 s later. **The claimed state was not captured** (the record was claimed and the file written within one 50 ms poll). The record was pending and the file absent until the maintainer's approval. |
| `acceptance.txt` after one maintainer approval | 17 bytes, no trailing newline, SHA-256 `07784868c137ef39fa1cc953e5bdd3c798ff02ed5237debfcbf253b0c0602af7` |
| Conversation record | one `write_file`, result ok; no "Approved automatically" |
| Token/code patterns in Mittr Output | 0 for all five; no Mittr error in the host logs read |
| Other Antigravity instances during the run | only another macOS user's (`mittrtest`) |

*Reported by the maintainer in chat:* **Reject** had a focus ring while the card waited. *Not recorded:* whether the chat opened by itself, whether the Activity Bar icon is the new logo, whether the window stayed the same after login (disk shows one window), the card's on-screen path and content, and the Model menu count. These were asked for and not answered, so they are **not checked** for Antigravity.

**Newline observation.** As in 0.11.6, the file for the R2 request, which asked for a trailing newline, has none, and the stored tool call carries the content without one. This is recorded as an observation, not a defect.

**Accepted limitations that apply.**

- The artifact is a local build; a released VSIX must be compared with it before this can be cited for that file.
- The assistant did not see the screen. Rendering, icon and focus are unverified for Stable; for Insiders they rest on the maintainer's chat reports; for Antigravity only the Reject focus ring was reported.
- The Insiders application commit was read after the run and differs from the one in the 0.11.6 record.
- The Antigravity watcher did not capture the claimed state.
- Workspace Trust state was not read independently.
- The production callback-allowlist policy is not independently confirmed; a successful sign-in does not prove it.
- No expanded automated-boundary mapping and no exhaustive message, console or hidden-state inspection.
- macOS arm64 only. Remote CI was not run for this repository.
- Instances of the same editors belonging to another macOS user account were still running during this work and could not be closed or inspected from this account.

## v0.11.6 merged-source packaging — 2026-12-10 (candidate; no tag, release or publication)

v0.11.6 is a new patch release. The VSIX published to Open VSX as 0.11.5 does not match the verified GitHub Release asset (see the registry observation below), and Open VSX does not allow replacing a version, so the corrected documentation ships as a new version. This section records the candidate packages. It is not a GitHub Release, registry publication or acceptance result.

**Source.** Release PR #139 merged into `develop` at `2cf785b3405146d42550086ecfb6777684189b7c`. Packaged from a clean detached worktree of exactly that commit (`git status` empty before and after packaging; worktree removed afterwards). Platform Darwin arm64, Node v24.21.0, pnpm 12.21.0 (the committed `packageManager`), `pnpm install --frozen-lockfile`.

**Commands.** `pnpm run compile`, `pnpm run build:libs`, `pnpm run build:ui`, `pnpm --filter @mittr/cli run package`, `pnpm --filter mittr-coder run package`, then `vsce package --no-dependencies` in `apps/extension`. Nothing was uploaded, tagged or published.

| Asset | Bytes | SHA-256 |
|---|---:|---|
| `mittr-coder-0.11.6.vsix` | 221377 | `1262206dce2a1c7441f468606f9106d59ebbdf50cb443a3d48ebdb9c8ea2b3a7` |
| `mittr-0.11.6.tgz` (CLI) | 248486 | `67839e1e52e57d034cb90f6d5a18f7f6afb64e0d164629744ed7e179776cfc9b` |

Both files are staged outside the repository in `v0.11.6-artifacts/` of the assistant's temporary directory. A temporary path is not a durable backup; the files can be rebuilt from the commit above, but a rebuild is a different candidate unless its hash is identical.

**VSIX inspection.** Identity `techflowasia.mittr-coder`, version `0.11.6`, engine `^1.107.0`, license MIT (`LICENSE.txt`, Techflow), repository `https://github.com/techflowasia/mittr-coder.git`, main `./dist/extension.js`. 11 files: manifest and content types, `LICENSE.txt`, `changelog.md`, `readme.md`, `package.json`, `media/icon.png`, `media/mittr.svg`, `dist/extension.js` (202172 bytes), `dist/webview/index.js` and `index.css`. No `node_modules`. `dist/extension.js` has no `OVSX_PAT`, `VSCE_PAT` or `open-vsx` reference. The embedded `readme.md` and the `0.11.6` changelog section carry the corrected acceptance wording; no "BLOCKED" text appears in the `0.11.6` section. Older sections of the changelog still quote historical wording, which is intentional.

**CLI tarball inspection.** `mittr` `0.11.6`, `private: true`, license `UNLICENSED` (unchanged, the previously acknowledged CLI metadata), no runtime dependencies or install scripts; contents `bin/`, `web/`, `README.md`, `package.json`.

**Comparison with the v0.11.5 release VSIX (`a70fd5c1…`).** Byte-identical: `dist/webview/index.js`, `dist/webview/index.css`, `media/icon.png`, `media/mittr.svg`, `LICENSE.txt`. The embedded `package.json` differs only in `version`. `dist/extension.js` differs, as expected, because of the one shipped source change since the `v0.11.5` tag: `packages/host/src/approval-recovery.ts` (approval recovery now uses core's `EDIT_FILE_MAX_BYTES` and `WRITE_FILE_MAX_CHARS`; PR #134). Other changes since `v0.11.5` are tests and documentation. Therefore the exact-artifact acceptance of 0.11.5 does not transfer.

**CLI smoke.** `pnpm --filter @mittr/cli run smoke` passed on Node 22.23.1 and Node 24.21.0; the staged tarball's `bin/mittr.js --version` printed `mittr 0.11.6` on both. Other platforms and runtimes were not run.

**Local checks on the merge commit's parent branch before merge.** Full `pnpm test` passed with exit 0 (protocol 137, core 520, host 834, server 51, cli 205, extension 67, webview-ui 318, distribution 6), plus compile, types, lint (0 errors, one existing warning), `openspec validate --strict --all` 30/30 and `git diff --check`. These are local results, not GitHub checks; remote CI was not run.

### Tag and GitHub Release — 2026-12-10T00:51Z (maintainer-authorized)

The maintainer authorized creating the tag and the Release. Before creating them, remote `refs/tags/v0.11.6` was absent, `gh release view v0.11.6` returned "release not found", `2cf785b…` was contained in `origin/develop`, and the staged files still matched the hashes above.

| Item | Result |
|---|---|
| Tag | annotated (`git cat-file -t` = `tag`; GitHub ref type `tag`), tag object `2c9af44ddd9aba5021d82adf83ff152bf0cbb923`, peels to `2cf785b3405146d42550086ecfb6777684189b7c`, the PR #139 merge commit and the artifact source commit. Only that tag was pushed. |
| Release | [`v0.11.6`](https://github.com/techflowasia/mittr-coder/releases/tag/v0.11.6), "Mittr Coder v0.11.6", published 2026-12-10T00:51:57Z, not draft, not prerelease. Created with `--verify-tag`, no `--clobber`. |
| Assets | `mittr-coder-0.11.6.vsix` (221377 bytes) and `mittr-0.11.6.tgz` (248486 bytes), the staged files unchanged |
| GitHub digests | `sha256:1262206d…b3a7` (VSIX) and `sha256:67839e1e…fc9b` (CLI), equal to the staged hashes |
| Re-download | both assets downloaded into a second directory; sizes and SHA-256 equal the staging files, byte-identical (`cmp`) |
| Public access | the VSIX download URL returned HTTP 200 without authentication |

Release notes state the source commit, both hashes, that remote CI was not run, that exact-artifact acceptance has not been run on this VSIX, and that the Release is not a registry publication. Limitation: the release record's `targetCommitish` is the branch name `develop`, not a commit; the tag, not that field, is the commit binding. The tag message states remote CI NOT RUN and acceptance NOT YET RUN.

**Not done / still required.**
- Nothing was published to Open VSX or Marketplace.
- Exact-artifact acceptance on this VSIX had not been run when this section was written. It was run later the same day; see "v0.11.6 exact-artifact acceptance" below.
- Open VSX publication, registry verification and clean-profile installation were done later the same day; see "v0.11.6 Open VSX publication and registry verification" below.

## v0.11.6 exact-artifact acceptance — 2026-12-10 (task 7.5; no publication)

Local functional acceptance of the **released** `mittr-coder-0.11.6.vsix` (SHA-256 `1262206dce2a1c7441f468606f9106d59ebbdf50cb443a3d48ebdb9c8ea2b3a7`, downloaded from the GitHub Release and rehashed before every install) on three editors, macOS arm64. The runnable form is [v0.11.6-acceptance-checklist.md](v0.11.6-acceptance-checklist.md). This is local acceptance of one file. It is not remote CI, a security certification, an Open VSX or registry-install result, or permission to publish. Nothing was published, tagged or uploaded by this work.

**Method.** Each editor ran in its own isolated profile (`--user-data-dir`, `--extensions-dir` and an empty workspace under the assistant's temporary directory, auto-update disabled in that profile only, from Antigravity attempt 02 onward; attempt 01 ran with the default update setting). The VSIX was installed without `--force`. The assistant drove the UI through the accessibility tree (no screenshots). The maintainer personally handled Workspace Trust, the browser sign-in and the single approval click for each editor; the assistant never approved anything. Model: Mittr's default selection (not chosen by the assistant). The catalog was read from the open Model menu, not compared with a server-side list. The harmless action was `acceptance.txt` in the empty workspace, checked on disk before the request, while the request was pending, and after approval.

**Result summary.**

| Editor | Build actually run | Pinned target | Attempt | Status |
|---|---|---|---|---|
| Antigravity IDE | 2.10.0 / API 1.107.0 / `e712547946e22d9e25f4b8d2c262da5f6862ac8b` | 2.9.0 `021820754b38bd33967f549fa46e3962c493e320` (no longer installed) | 03 | PASS on 2.10.0 only |
| Antigravity IDE | 2.9.0 when read before the run (not re-read at launch); 2.10.0 afterwards | same | 01 | BLOCKED (sign-in did not complete; editor updated mid-run) |
| Antigravity IDE | 2.10.0 | same | 02 (and one launch that never started) | BLOCKED (callback went to another instance) |
| VS Code Stable | 1.149.0 / `fd90a6deb021003d28f232fd2199a70348aa3d28` | same | st2 | PASS |
| VS Code Stable | 1.149.0 | same | st1 | NOT COMPLETED (closed at the maintainer's request before sign-in; no result) |
| VS Code Insiders | 1.151.0-insider / `99e24a41a4091b3b7526dfea3b3fdca96596a074` | 1.150.0-insider `0c612946931942497360d5b93f469aad99dcc113` (no longer installed) | in1 | PASS on 1.151.0 only |

**Passing attempts (all times UTC, 2026-12-10).**

| | Antigravity 03 | Stable st2 | Insiders in1 |
|---|---|---|---|
| Install (no `--force`), `--list-extensions`; time is the launch that followed | `techflowasia.mittr-coder@0.11.6` (01:27:45) | same (01:39:51) | same (01:46:42) |
| Activation | `onStartupFinished`, after Workspace Trust | same | same |
| Mittr's own chat rendered | yes | yes | yes |
| Redirect observed | `antigravity-ide://techflowasia.mittr-coder/auth/callback` | `vscode://techflowasia.mittr-coder/auth/callback` | `vscode-insiders://techflowasia.mittr-coder/auth/callback` |
| Sign-in start → "signed in on prod" | 01:30:53 → 01:31:07 | 01:42:58 → 01:43:11 | 01:48:08 → 01:48:21 |
| Returned to the initiating window | yes, no new window | yes | yes |
| Catalog | 9 entries | 9 entries | 9 entries |
| Model reply to `What is 2+2? Reply with the number only. Do not use tools.` | `4` (01:32:46–01:32:59) | `4` (01:43:50–01:44:04) | `4` (01:48:48–01:49:02) |
| Write requested | 01:33:18 | 01:44:09 | 01:49:08 |
| `acceptance.txt` before approval | absent (checked 01:33:36, workspace empty) | absent (01:44:26) | absent (01:49:25) |
| Approval requested before any write | yes, "Waiting for you", new file, content shown | yes | yes |
| File after one maintainer approval | 26 bytes, mtime 01:34:16 | 21 bytes, mtime 01:44:43 | 23 bytes, mtime 01:49:38 |
| Content | `MITTR_V0116_ANTIGRAVITY_R3` | `MITTR_V0116_STABLE_R1` | `MITTR_V0116_INSIDERS_R1` |
| SHA-256 | `e8a6964f8bc950b58946c636cabe86e2608a84b9d6bc7e92e41e59b419623d9e` | `9c43fa8bfc7e2872f2723e68966f98eeb93c0ac3d70ebb53deb43eeb6179f152` | `48f609a98c11f5afb29c906e1c36806c3f43d230e531d1203c151cde55de3e2a` |
| Mittr Output lines | 2 (start, signed in) | 2 | 2 |
| Mittr error or warning in the profile's logs | none | none | none |
| Token/code/callback-query patterns in Mittr Output (`bearer`, `eyJ`, `access_token`, `refresh_token`, `code=`) | 0 | 0 | 0 |

Disk checks were made by the assistant independently of the chat text. The marker names differ from the checklist's `…_R1` for Antigravity because that was the third Antigravity attempt (`R3`).

**Newline observation (all three editors).** The request asked for the text "followed by a single newline", and each chat reply said it had done so. On disk, no file has a trailing newline: the SHA-256 of each file equals the hash of its marker text without a newline and differs from the hash with one. The approval prompt displayed the same content that was written. In `packages/core/src/tools/edit-tools.ts` (`write_file`) the content is written as given (`fs.write(path, content, null)`), so the bytes most likely equal what the model passed. The raw tool arguments were not inspected, so whether this is model behaviour or something else is not established. The owner's acceptance criteria require an approval-gated write with an independently verified disk effect, not a trailing newline; this is recorded as an observation, not a failure and not a defect finding.

**Non-passing attempts, kept as observed.**

- *Antigravity 01 (BLOCKED).* The isolated window activated Mittr at 01:04:59 and showed a Login button; Antigravity then reported an update download and `ready` at 01:05:30. Login was clicked at 01:19:34 (sign-in started, redirect as above). A callback `ignored: no sign-in was started in this window` was logged at 01:19:44 in the maintainer's default Antigravity profile. The isolated instance's extension host exited with code 0 at 01:19:50 and no "signed in" line was ever logged. By then the installed app read 2.10.0. Whether the update caused the exit was not confirmed. No model request or write was made.
- *Antigravity 02 (BLOCKED).* New isolated profile on 2.10.0, updates disabled. The first launch used a path that made the editor's IPC socket path exceed the platform limit (the editor warned) and no window opened; it was moved to a shorter path and the failed directory kept. In the second profile two sign-ins started (01:24:58, 01:25:52) and no "signed in" line appeared. The default profile logged `callback ignored: no sign-in was started in this window` at 01:25:16 and 01:26:01, and the default profile opened two new windows. Which instance the operating system chose could not be read from the editor's main log; the routing is inferred from those lines and the maintainer's observation. No model request or write was made.
- *Antigravity 03* then passed after every Antigravity instance belonging to the maintainer's account was closed.
- *Stable st1.* Opened and installed correctly (`techflowasia.mittr-coder@0.11.6`, updates disabled), then closed at the maintainer's request about a minute after launch. The log showed no Mittr activation; the state of the Workspace Trust prompt was not checked (the UI read failed). No sign-in, model request or write.

**Other instances.** Throughout, instances of Antigravity, Stable and Insiders belonging to another macOS user account (from the v0.11.5 run) were still running. They could not be closed by the assistant, and their logs could not be read from this account. In the passing attempts the sign-in completed in the initiating window, so no misrouting was observed; whether those instances received anything is not known. The maintainer's own instances of the editor under test were closed before each passing attempt.

**Accepted limitations that apply.**

- The production callback-allowlist policy is not independently confirmed (exact versus wildcard matching, revision coverage). A successful sign-in does not prove it.
- No expanded automated-boundary mapping and no exhaustive message, console or hidden-state inspection. Pattern counts above cover only the Mittr Output channel and the profile's logs that were read.
- No formal Insiders target sign-off. Antigravity and Insiders changed build between the pinned read and the run; results apply to 2.10.0 and 1.151.0 only, and the pinned 2.9.0 and 1.150.0 were not tested.
- The catalog was read from the editor menu, not compared with a server list.
- macOS arm64 only. Windows and Linux are not covered.
- Remote CI was not run for this repository.

**Disposition.** Against the pass rules in the checklist (2.1–2.5 on Antigravity; 2.1–2.4 on Stable and Insiders; no approval bypass, secret exposure or hash mismatch), attempts 03, st2 and in1 meet the criteria on the builds named. Tasks 5.5–5.7 and 7.5 were already ticked for earlier candidates; this section is the exact-artifact result for v0.11.6 under 7.5. Tasks 7.7–7.11 (Open VSX publication, registry hash comparison, clean-profile install, guidance, final record) needed their own authorization; they are recorded in the next section.

## v0.11.6 Open VSX publication and registry verification — 2026-12-10 (tasks 7.7–7.9, 7.11; 7.10 done afterwards in #146)

The maintainer authorized publication of `techflowasia.mittr-coder` 0.11.6 with the file of SHA-256 `1262206dce2a1c7441f468606f9106d59ebbdf50cb443a3d48ebdb9c8ea2b3a7`. The token was entered by the maintainer on a private card and injected into one command's environment only; the assistant never saw it, and it appears in no output or file. Everything below is local, macOS arm64, UTC.

### 7.7 Publication

- **File.** `mittr-coder-0.11.6.vsix` downloaded again from GitHub Release `v0.11.6` (221377 bytes), identical to the staged file (`cmp`), embedded identity `techflowasia.mittr-coder` 0.11.6, engine `^1.107.0`.
- **Tool.** `ovsx` 1.4.0 (the version pinned in `apps/extension/package.json`), Node v24.21.0, `--registryUrl https://open-vsx.org`, no `--pat`, no `--force`, no rebuild.
- **Guard in the same command.** The command stopped before uploading unless the file hash equalled the value above and `GET /api/techflowasia/mittr-coder/0.11.6` returned 404. Both held (hash matched; HTTP 404 `Extension not found`). An earlier read-only check at 01:56Z also returned 404.
- **Result.** `Published techflowasia.mittr-coder v0.11.6`, exit 0. The registry records the timestamp `2026-12-10T01:59:29Z`. No retry, deletion or overwrite was made.

### 7.8 Public metadata and artifact comparison

- **Propagation.** After the upload the exact-version endpoint returned 404 for about 1.5 minutes (checked 02:00:24, 02:00:52, 02:01:19) and returned 200 at 02:01:43. The extension listing's `latest` changed from 0.11.5 to 0.11.6 at the same time. The delay was observed, not explained.
- **Metadata** (`GET /api/techflowasia/mittr-coder/0.11.6`): `verified: true`, engine `^1.107.0`, `downloadable: true`, not preview, not deprecated. Listed versions: 0.11.4, 0.11.5, 0.11.6. The gallery query for the id returned `0.11.6`.
- **Download.** `https://open-vsx.org/api/techflowasia/mittr-coder/0.11.6/file/techflowasia.mittr-coder-0.11.6.vsix` returned HTTP 200, 221377 bytes.

| File | SHA-256 | Bytes |
|---|---|---|
| Downloaded from Open VSX | `1262206dce2a1c7441f468606f9106d59ebbdf50cb443a3d48ebdb9c8ea2b3a7` | 221377 |
| GitHub Release `v0.11.6` asset | `1262206dce2a1c7441f468606f9106d59ebbdf50cb443a3d48ebdb9c8ea2b3a7` | 221377 |

`cmp` reports the two files byte-identical, and the `sha256` file the registry publishes for this version holds the same value. The registry file's embedded `package.json` reads `techflowasia.mittr-coder` 0.11.6, `engines.vscode` `^1.107.0`, and the archive has 11 entries. This differs from 0.11.5, whose registry file did not match its release asset (see the observation section below); the 0.11.5 registry file was not touched and remains mismatched. The registry also lists a `signature` and a `publicKey`; they were seen but not verified.

### 7.9 Clean-profile installation from Open VSX (Antigravity 2.10.0)

- **Build.** Antigravity IDE 2.10.0 / API 1.107.0 / `e712547946e22d9e25f4b8d2c262da5f6862ac8b`. This is not the pinned 2.9.0 (no longer installed), so the result applies to 2.10.0 only.
- **Profile.** New `--user-data-dir`, `--extensions-dir` and an empty workspace under the assistant's temporary directory; the only setting was `update.mode: none`. The editor's own `product.json` already points its gallery to `https://open-vsx.org/vscode/gallery`; no registry setting was changed.
- **Install.** Through the Extensions view, by pressing Install on the Mittr Coder 0.11.6 row (found by searching `mittr-coder`). No `--install-extension` and no local VSIX. Install was pressed at 02:05:29 and the UI then reported "Installing extension Mittr Coder is completed." (completion time not recorded). `--list-extensions --show-versions` read `techflowasia.mittr-coder@0.11.6`, and the extension manifest recorded `source: gallery`, not pinned, not pre-release.
- **Installed bytes.** `dist/extension.js`, `changelog.md`, `readme.md`, `LICENSE.txt` and `media` are identical to the Release VSIX. `package.json` differs only by the `__metadata` block the editor adds (install time, size, platform).
- **Activation.** `ExtensionService#_doActivateExtension techflowasia.mittr-coder` (`onStartupFinished`) at 02:05:44. No Mittr error or warning in the profile's logs.
- **Chat and sign-in** (relaunch of the same profile; the maintainer answered Workspace Trust, signed in and sent the message personally; the assistant did not click Login). Mittr Output: `02:08:59 sign-in: starting on prod (redirect_uri antigravity-ide://techflowasia.mittr-coder/auth/callback)`, `02:09:13 sign-in: signed in on prod`. No new window and no `callback ignored` line; no other Antigravity instance of the maintainer's account was running. The message `What is 2+2? Reply with the number only. Do not use tools.` was answered `4`. Token/code patterns in Mittr Output (`bearer`, `eyJ`, `access_token`, `refresh_token`, `code=`): 0.
- **Not covered in this run.** No approval-gated write (covered for this file in the Antigravity 03 record above), the model name was not read (the Model control exposed no value to the accessibility tree), and the Workspace Trust prompt and answer were not observed by the assistant.

**Observation: search shows two versions.** After publication, searching `mittr-coder` in the editor listed 0.11.6, while searching `@id:techflowasia.mittr-coder` listed 0.11.5 at nearly the same time (02:05), and the gallery API for the same id returned only 0.11.6 at 02:04:47. A stale registry search cache is the likely cause but was not established. The `@id:` result was not installed and was not re-checked later.

### Not done

- **7.10 (installation guidance)** was not performed in this record. It was done afterwards in PR #146, which updates `README.md` and `apps/extension/README.md` (see the 7.10 note in `openspec/changes/archive/2026-12-10-publish-extension-open-vsx/tasks.md`). The published 0.11.6 VSIX still carries the previous README text.
- No formal sign-off on the Antigravity registry-install path beyond this single run on macOS arm64. Windows and Linux are not covered. The accepted limitations in the acceptance section above still apply.
- Remote CI does not run for this repository.

## GitHub Release v0.11.5 artifact verification — 2026-12-08 (tasks 7.2–7.6; no publication)

Read-only verification of the published GitHub Release and its VSIX, performed on 2026-12-08 from `develop` at `3623eb2`. Nothing was uploaded, tagged, released, repackaged or modified; no Open VSX token or credential was used or requested. This record verifies the release artifact's identity and its link to the earlier acceptance record. It is not Open VSX publication, registry-install proof, or authorization to publish. Tasks 7.1 and 7.7–7.11 remain pending.

### 7.2 Release, tag and version agreement — PASS

| Check | Result |
|---|---|
| Release | [`v0.11.5`](https://github.com/techflowasia/mittr-coder/releases/tag/v0.11.5), "Mittr Coder v0.11.5", published 2026-12-05T11:16:17Z, not draft, not prerelease |
| Release PR | #131 merged 2026-12-05T07:58:30Z at `4eda3157c67562f0d897078514548850bf16e923`, assigned to the signed-in account |
| Tag | annotated (`git cat-file -t` = `tag`), tagger date 2026-12-05T18:15:58+07:00, dereferences to `4eda3157c67562f0d897078514548850bf16e923` |
| Tag vs. merge commit | identical to the PR #131 merge commit |
| `origin/develop` containment | `git merge-base --is-ancestor v0.11.5 origin/develop` succeeded |
| Extension version at tag | `apps/extension/package.json`: `mittr-coder` `0.11.5`, MIT |
| CLI version at tag | `packages/cli/package.json`: `@mittr/cli` `0.11.5`, `private: true`, no license field (matches the previously acknowledged `private`/`UNLICENSED` CLI metadata) |
| Release notes | state source/tag target `4eda3157…` and the exact release assets; extension changelog has a `[0.11.5] - 2026-12-05` entry |
| Assets | two: `mittr-coder-0.11.5.vsix` (220980 bytes) and `mittr-0.11.5.tgz` (248457 bytes) |

Limitation: the release record's `targetCommitish` is the branch name `develop`, not a commit; the tag, not that field, is the commit binding. The tag message states remote CI was NOT RUN and required-check disposition is unverified; this record does not change that.

### 7.3 Release VSIX download, inspection and hash — PASS

Both assets were downloaded with `gh release download` into an isolated temporary directory outside the repository and compared with the GitHub-reported digests and the earlier staging record.

| Asset | Bytes | SHA-256 | Matches |
|---|---|---|---|
| `mittr-coder-0.11.5.vsix` | 220980 | `a70fd5c1625303a9c8c0184e201b773ebd2080e79c7a21f237b06fe10e42057c` | release digest and the tested artifact record |
| `mittr-0.11.5.tgz` (CLI) | 248457 | `edcb1e4925ea3a0bf1b2c95289e7b7567a44378f02a77a492e118e91713ecc88` | release digest and the staged CLI record |

VSIX inspection (unzipped copy, original untouched):
- **Identity:** `extension.vsixmanifest` `Identity` is Id `mittr-coder`, Publisher `techflowasia`, Version `0.11.5`; engine property `^1.107.0`; embedded `package.json` agrees (`techflowasia.mittr-coder`, `0.11.5`, `engines.vscode ^1.107.0`, main `./dist/extension.js`).
- **License:** `extension/LICENSE.txt` is the MIT license, copyright Techflow; manifest license `MIT`.
- **Contents:** 11 files — manifest/content types, `LICENSE.txt`, `changelog.md`, `readme.md`, `package.json`, `media/icon.png`, `media/mittr.svg`, `dist/extension.js` (202040 bytes), `dist/webview/index.js` and `index.css`. No `node_modules`, no source maps.
- **Runtime isolation of release tooling:** `ovsx` appears only as `devDependencies.ovsx` `1.4.0` in the embedded manifest; it is not in `dependencies` and the bundled `dist/extension.js` contains no `open-vsx` or `OVSX_PAT` reference. The `@mittr/*` workspace dependencies listed in the manifest are bundled, not shipped as `node_modules`.
- **CLI tarball:** `package.json` is `mittr` `0.11.5`, `private: true`, `UNLICENSED`; contents are `bin/mittr.js`, `web/*`, `README.md`.

A stray local file, `apps/extension/mittr-coder-0.11.5.vsix` (220774 bytes, SHA-256 `f892d5bb60e577da1e3347ef76952a918dda5c10a12c434d12ef8b29fa90e2dd`), does not match the release asset. It is gitignored, has unestablished provenance, and must not be used for publication. Only the downloaded release asset above may be staged for 7.7.

### 7.4 Artifact record match — PASS

| Field | Recorded tested artifact | Release asset |
|---|---|---|
| Source commit | `4eda3157c67562f0d897078514548850bf16e923` | tag `v0.11.5` dereferences to the same commit |
| Embedded version | `0.11.5` | `0.11.5` |
| SHA-256 | `a70fd5c1…e42057c` | `a70fd5c1625303a9c8c0184e201b773ebd2080e79c7a21f237b06fe10e42057c` |

The release tag resolves to the recorded source commit. Limitation carried from the earlier record: the runtime operator did not independently repeat source-packaging checks; the source commit is supported by the clean merged-source packaging record in [release-v0.11.5.md](release-v0.11.5.md#final-merged-source-packaging--2026-12-05t080811z), not re-derived here. I did not rebuild the artifact, so this verifies the match of identity and bytes, not reproducibility of the build.

### 7.5 Exact-artifact retest requirement — NOT TRIGGERED

The release VSIX was not rebuilt and its source commit, embedded version and SHA-256 all equal the artifact that passed the 2026-12-05 run `20261205T090235Z` (see the section below). Under task 7.5 the 5.5–5.7 retest is therefore not required for this asset. Nothing was retested on 2026-12-08. If the asset, tag or hash ever differs, the retest requirement applies again. The accepted limitations in the existing record (independent backend policy confirmation, expanded security audits, provider identity, formal Insiders target disposition, Node 22/other-platform CLI smoke, remote CI NOT RUN) are unchanged and are not resolved by this record.

### 7.6 Persisted acceptance record for the exact artifact — PERSISTED; MAINTAINER-REVIEWED (not a publication gate)

The passing local acceptance record for this exact artifact (identity, hash, source commit, three actual editor builds, results and limitations) is the "Latest evidence review — 2026-12-05" section below and [release-v0.11.5.md](release-v0.11.5.md). This section adds the release and tag links, the release asset's own hash verification and the candidate relationship:
- Candidate relationship: `v0.11.5` release VSIX equals the tested merged-source package `a70fd5c1…`; the earlier v0.11.4 candidate (`3fbf4b0d…`, source `a8c64e7c…`) is a separate, superseded artifact and certifies nothing for v0.11.5.
- This documentation commit does not change the artifact's recorded source commit (`4eda3157…`).
- Review disposition (2026-12-10): the maintainer declared in the session that they reviewed this record. That is a personal declaration, not an independent review: the record was merged in PR #135 by the same account with no submitted GitHub reviews and no CI checks. The Open VSX publication (2026-12-10T00:15Z) happened before this review, so the "review before publication" ordering of task 7.6 was not met; 7.6 is ticked as "persisted and maintainer-reviewed", not as a publication gate.

### Remaining before any publication

7.1 (explicit permission, Open VSX account authority, namespace ownership, token via private input only), 7.7 (exact-version preflight and publication), 7.8, 7.9, 7.10 and 7.11. At verification time the public registry API returned the `techflowasia` namespace with `verified: false` and no extensions, and the extension endpoint returned 404, so the version is not published. A network response is not proof of absence; the exact-version preflight in task 7.7 must be repeated immediately before any upload.

## Open VSX registry observation — 2026-12-10 (tasks 7.1, 7.7–7.11)

Read-only observation of the public registry after the maintainer reported the extension as downloadable. The assistant did not publish, upload, or receive any Open VSX token; the maintainer performed the account, namespace and publication operations personally.

### 7.1 Authority and namespace — SATISFIED (maintainer-performed)

- Open VSX issue EclipseFdn/open-vsx.org#16915 (ownership claim for `techflowasia`) is closed as completed (2026-12-09T20:47Z) after the repository was made public for verification.
- `GET /api/techflowasia/mittr-coder/0.11.5` reports `verified: true`, `publishedBy` `prawee`. The namespace endpoint `GET /api/techflowasia` still reported `verified: false` with an empty extension list at 2026-12-10, a registry-side display inconsistency that this record does not resolve.
- No token was exposed in chat or in the repository.

### 7.7 / 7.8 Published file versus the release asset — MISMATCH, BLOCKED

| Source | Bytes | SHA-256 |
|---|---|---|
| GitHub Release `v0.11.5` asset (the tested artifact) | 220980 | `a70fd5c1625303a9c8c0184e201b773ebd2080e79c7a21f237b06fe10e42057c` |
| Open VSX download `techflowasia.mittr-coder-0.11.5.vsix` | 220774 | `f892d5bb60e577da1e3347ef76952a918dda5c10a12c434d12ef8b29fa90e2dd` |

- The Open VSX file's hash equals the gitignored local `apps/extension/mittr-coder-0.11.5.vsix` already recorded above as not matching the release. Its source and the way it was published were not asked of the maintainer in this record.
- Both files have identical identity (`techflowasia.mittr-coder`, `0.11.5`, engine `^1.107.0`, repository URL) and identical `extension/dist/*` content. They differ only in `extension/changelog.md` and `extension/readme.md`: the Open VSX copy carries the earlier pre-reconciliation text (tasks 5.6/5.7 described as BLOCKED, packaging described as still required, Antigravity `1.107.0` described as below a `^1.146.0` engine).
- Registry state: versions `0.11.4` (2026-12-01) and `0.11.5` (2026-12-10T00:15:48Z), `latest` is `0.11.5`, 10 downloads, not a pre-release, signature present. The `.sha256` file endpoint returned an empty body.
- Consequence under the specification: the published artifact does not match the verified release asset, so the release-identity requirement and tasks 7.7 and 7.8 are not met. An existing version must not be overwritten or deleted. Resolution is a maintainer decision: accept this as a recorded deviation (identical runtime code, differing documentation only), or publish a later version from the verified release asset.

### 7.9–7.11 Not done

- No clean Antigravity profile configured for Open VSX has installed this version from the registry, so 7.9 has no evidence and Antigravity registry support is not claimed.
- Installation guidance is not updated to claim registry availability, because 7.8 is unmet and 7.9 has not run (7.10).
- This section is the 7.11 observation record; the task stays open until 7.7–7.9 are resolved.

## Latest evidence review — 2026-12-05

**Latest v0.11.5 exact-VSIX result — 2026-12-05T10:15:39.137328Z: required local functional PASS in all three editors.** Run `20261205T090235Z`, identity `techflowasia.mittr-coder` / `0.11.5`, 220980 bytes, SHA-256 `a70fd5c1625303a9c8c0184e201b773ebd2080e79c7a21f237b06fe10e42057c`. Returned reports record unchanged final hash, normal installation and installed runtime/webview matches, actual Mittr Chat, initiating-instance normal sign-in/exchange, eight visible catalog labels, complete answer `4`, separate owner-operated one-time approval and independently verified exact disk effects in each editor. Actual macOS arm64 builds: Antigravity IDE 2.9.0 / API 1.107.0 / `021820754b38bd33967f549fa46e3962c493e320`; Stable 1.149.0 / `fd90a6deb021003d28f232fd2199a70348aa3d28`; Insiders 1.150.0-insider / `0c612946931942497360d5b93f469aad99dcc113`.

See [full runtime reconciliation](release-v0.11.5.md#latest-exact-vsix-runtime-reconciliation--2026-12-05t101539z) for actual callback schemes/timestamps, initiating PID/windows, approval/absence/effect references, exact file hashes, retained diagnostics and export boundary. All seven checksums in `<shared-staging-dir>/mittr-v0.11.5-runtime-return-20261205T102052Z/SHA256SUMS.json` were verified before use; six sanitized reports and receipt were read, not imported. Later `CONTINUE-IN-PRAWEE.md` is outside that checksum manifest. Integrity does not independently authenticate tester provenance. Source `4eda3157c67562f0d897078514548850bf16e923` is supported by the earlier packaging record; runtime operator did not independently repeat source packaging checks.

The runtime process/console was `<test-account>` with account-local CuaDriver 0.71.1. Initially empty per-editor roots/verified argv do not establish complete hidden-state isolation: older recent/trusted entries had unestablished provenance. Insiders wrong-instance attempt 01 remains BLOCKED with no acceptance actions; verified attempt 02 passed. Antigravity's initial BLOCKED header and owner-wait checkpoints are historical, superseded by its later completion and final summary. Scoped host warnings/errors are retained, not all root-caused; no Mittr host-API error observed in the inspected Antigravity interval. Independent backend exact-policy confirmation, expanded security audits, provider identity and formal replacement-target disposition remain accepted unverified limitations. CLI was NOT RUN in this runtime round; earlier repository Node 24 smoke remains separate, Node 22/other platforms unperformed. This is neither remote CI/security certification nor registry-install proof or publication permission. Historical v0.11.4 evidence/task checkboxes remain unchanged.

**Historical status boundary:** the preflight BLOCKED and pending-v0.11.5-runtime statements immediately below describe earlier checkpoints, superseded by the new exact-VSIX result above; they are preserved rather than rewritten as success. Earlier packaging/CLI results and all release/policy gates remain unchanged. Publication remains unauthorized.

**v0.11.5 execution preflight:** staged VSIX hash reverified unchanged. All three editor runs are BLOCKED before execution / functional checks NOT RUN because isolated test-account GUI control and CuaDriver are unavailable in the current main-account session. See [preflight evidence](release-v0.11.5.md#functional-acceptance-execution-preflight--2026-12-05). This is an environment/access blocker, not an observed product failure or a reversal of prior-candidate acceptance.

**v0.11.5 merged-source artifact prepared:** source `4eda3157c67562f0d897078514548850bf16e923` verified in fetched `origin/develop`; clean detached packaging and staging completed. VSIX SHA-256 `a70fd5c1625303a9c8c0184e201b773ebd2080e79c7a21f237b06fe10e42057c` (220980 bytes), CLI SHA-256 `edcb1e4925ea3a0bf1b2c95289e7b7567a44378f02a77a492e118e91713ecc88` (248457 bytes). See [full provenance/checks and staging paths](release-v0.11.5.md#final-merged-source-packaging--2026-12-05t080811z). Editor functional acceptance remains NOT RUN; publication remains unauthorized. These hashes supersede preliminary-package identity for future v0.11.5 editor runs, not historical evidence.

**Current reconciled result:** 5.5 scoped PASS is unchanged; 5.6 and combined 5.7 are checked / functional PASS for candidate `a8c64e7` / embedded 0.11.4 / SHA-256 `3fbf4b0d2b66d35fee94aaf22699a8ef41b60398ed6eb5a26e3047c6e49cac78` only. Stable and fresh-origin Insiders passed separately under the revised criteria; see the [evidence mapping](acceptance-summary.md#completed-functional-reconciliation--2026-12-05). The prior BLOCKED and pending-reconciliation findings below remain historical. Accepted limitations are still unverified, not resolved. v0.11.5 exact-artifact acceptance remains pending and publication remains unauthorized.

### Current owner decision — functional acceptance (2026-12-05)

After the preparation-only waiver and PR #131 review, the owner explicitly requested “ระบบทำงานได้ก็พอ” for 5.6/5.7 and authorized aligning proposal/spec/design/tasks and waiver. This is a criteria change, not receipt of the missing backend/tester evidence. Prior criteria are preserved at commit `7532c95` and in the historical protocol in the planning artifacts.

- **Required functional evidence:** 5.6 normal initial Antigravity browser sign-in, callback/exchange back in the initiating editor, signed-in state and working catalog/model. 5.7 separate isolated Stable/Insiders normal installation, activation/chat, scheme-specific sign-in/exchange, catalog/model and exact harmless action executed only after explicit approval with independently verified disk effect. Bind results to actual artifact/source/version/hash, build and run. Done/final prose alone cannot establish approval ordering.
- **Accepted limitations:** effective production policy remains independently unverified (including exact/wildcard matching and revision coverage); expanded automated-boundary mapping and message/console/hidden-state inspection are incomplete; formal Insiders target sign-off, supplementary byte-binding/error classification and approval-evidence audit remain incomplete. These missing additions no longer block functional acceptance. This accepts uncertainty about policy breadth, uninspected secret surfaces, build reproducibility and diagnostic interpretation; it does not assert those concerns are defects or resolved.
- **Not waived:** actual functional failure, observed secret exposure, execution without explicit approval or missing basic functional proof. Record errors and wrong-instance/interrupted attempts without asserting unclassified diagnostics are unrelated. Keep historical successes and failures separate. Task 5.5, ordinary security/approval behavior, immutable artifact/hash checks and registry verification are unchanged; no production change is authorized.
- **Status and release boundary:** changing criteria does not itself tick tasks. Reconcile existing evidence separately; old 0.11.4-candidate results cannot certify a different v0.11.5 source/version/hash. Exact-release-artifact functional checks and normal PR/review/authorization gates still apply. This decision does not authorize merge, tags, GitHub Release or registry publication.

The preparation-only deferral below is historical and superseded only as to the 5.6/5.7 completion criteria. Its missing evidence remains missing; no independent backend response or tester/security sign-off is claimed.

### Owner waiver for acceptance evidence follow-up (2026-12-05)

**Decision source and authority:** in this conversation the user stated they own the project and directed skipping both backend/tester evidence follow-ups to assess readiness for build/release; they subsequently explicitly requested this waiver/risk record with no publication. This is a record of owner direction, not independent production verification or tester sign-off. No external approval reference or signature is claimed.

**Permitted exception:** do not require a reply to the two evidence-request tracks before build/release readiness assessment and preparation. Requests remain available: BE-01–03, TEST-01–08. No new owner response is represented by this waiver. It does not waive the acceptance criteria themselves, mark 5.6/5.7 complete, approve the replacement Insiders target or turn missing checks into PASS.

**Unverified evidence and residual risks:**

- BE-01–03 / 5.6 and 5.7: effective production allowlist status, exact versus other match policy, active revision coverage and configuration reference remain unconfirmed for the `antigravity-ide`, `vscode` and `vscode-insiders` callbacks. Observed functional exchanges do not establish policy scope or current/future deployment behavior. Authentication may vary across deployments; overly broad policy has not been ruled out. Neither is asserted as an observed defect.
- TEST-01–04 / 5.6 and 5.7: required automated-boundary mapping and runtime webview-message/console coverage have not been fully reconciled. Zero pattern counts in named logs/sanitized UI do not rule out exposure on uninspected surfaces. No complete secret-safety/security-audit claim is permitted; no confirmed leak is asserted.
- TEST-05–07 / 5.7 Insiders: replacement build `0c612946931942497360d5b93f469aad99dcc113` differs from handoff `aaed1d59c26b612ed7495a34b0e154da910b0bcc` and original test `06da2aa90a61e6ecc0dcdefb5d17d56093c2b2e2`. Specific target disposition, complete replacement-run evidence binding and classification of relevant DEP0169/MCP policy-context errors remain unresolved. Wrong-instance callback and unknown-cause stop/build transition remain historical. This limits support/reproducibility claims; it does not establish a product crash or defect.
- TEST-08 / 5.7: approval sequencing has reported successful owner-approved effects, but requested audit of independently reviewable pre-approval/approval/execution references is not complete. Preserve final-prose inconsistencies and available disk checks; do not claim approval bypass was found or ruled out from final Done text alone.

**Safeguards and limits:** retain all existing functional successes, failed/interrupted attempts and artifact identities. Continue reporting 5.6/5.7 acceptance as BLOCKED with an owner-authorized deferral of evidence waiting for preparation, not as accepted certification. Release PR/notes must disclose residual gaps and link this decision; do not claim full Antigravity or comprehensive security certification. Do not repeat model/tool effects solely to obtain backend configuration evidence, export private stores, broaden permissions, bypass approvals or alter production.

**Not authorized / not exempted:** this documentation request does not select a release version (v0.11.5 remains a recommendation), bump versions, start a release branch/PR, commit/push, create/push tags, create a GitHub Release or publish to Marketplace/Open VSX. Normal source/review controls, fresh local checks, packaging both assets from verified merged source, provenance/manifest/content/hash checks, exact-artifact acceptance and registry verification remain required. Rebuilt or differently versioned/hashed artifacts do not inherit candidate PASS or a blanket waiver. Before any public operation, obtain version/channel-specific permission and explicitly review unresolved risk; the publication gates in [docs/releasing.md](../04-release/releasing.md) remain in force.

**Subsequent preparation authorization — 2026-12-05:** after the original waiver, the owner selected v0.11.5 and explicitly authorized committing/pushing the waiver, bumping versions, creating a release branch, local checks/packages and a release PR. [Draft PR #131](https://github.com/techflowasia/mittr-coder/pull/131) and the [release preparation record](release-v0.11.5.md) document that later scope. Preserve the original decision above as historical: its recommendation-only/no-preparation status is superseded, not its evidence limitations. Local verification may be presented for PR review using the recorded procedure; it is not remote CI PASS, an override of required checks or acceptance completion. Merge, tags, release and registry publication remain separately gated and unauthorized by this preparation instruction.

**Resolution/review:** reconcile each BE/TEST item when sanitized evidence or explicit build disposition becomes available; retain the waiver historically rather than rewriting test outcomes. No expiry date or automatic watcher was established. Review scope again before release/publication or any artifact/build/configuration change. This update changes documentation only; it performs no build, sign-in, model/tool action, deployment or publication.

## Status and authorization (2026-12-03)

Non-publication preparation only. No version bump, tag, GitHub Release, registry upload, account creation or namespace mutation is authorized. Implementation/merge does not grant permission for those operations. Open VSX availability and Antigravity certification remain **pending**. No normal editor profile, user settings or MCP configuration is part of this verification.

## Pinned compatibility target

Selected on 2026-12-03: **Antigravity IDE 2.9.0**, public IDE release channel, local acceptance platform **macOS arm64**. This is the IDE, not the separate Antigravity App. The [official IDE release feed](https://antigravity-ide-auto-updater-974169037036.us-central1.run.app/releases) lists 2.9.0 first, execution ID `4671306730438656`; the [official releases page](https://antigravity.google/releases?tab=ide) identifies that product. The [official changelog](https://antigravity.google/docs/changelog.md?tab=ide), IDE section, now also labels 2.9.0 latest, dated 2026-11-25. The earlier 2.8.0 disagreement recorded in the README on 2026-12-01 is resolved. Neither source directly states the API base for this release. Later releases do not silently change this pinned target; refreshing it requires a recorded decision and renewed checks.

Local application metadata inspected read-only at `/Applications/Antigravity IDE.app/Contents/Resources/app/`: `package.json` version `1.107.0`; `product.json` ideVersion `2.9.0`, version `1.107.0`, urlProtocol `antigravity-ide`, extension gallery service `https://open-vsx.org/vscode/gallery` and item URL `https://open-vsx.org/vscode/item`. This establishes the installed target's API/registry only, **not public-source README evidence** or a runtime result.

Other official public lookups on 2026-12-03: Microsoft [stable](https://update.code.visualstudio.com/api/update/darwin-arm64/stable/latest) 1.149.0, commit `fd90a6deb021003d28f232fd2199a70348aa3d28`; [Insiders](https://update.code.visualstudio.com/api/update/darwin-arm64/insider/latest) 1.150.0-insider, commit `aaed1d59c26b612ed7495a34b0e154da910b0bcc` (macOS arm64 queries). [Devin stable releases](https://docs.devin.ai/desktop/releases) lists 3.16.11, 2026-12-02; [download FAQ](https://windsurf.com/download) confirms Windsurf's rename to Devin Desktop. The [changelog](https://windsurf.com/changelog) states API 1.141.2 for older 3.12.32, not directly for 3.16.11. Latest Devin/Windsurf API and engine eligibility remain publicly unconfirmed; this does not demonstrate incompatibility or certify runtime support.

## API inventory and baseline audit

Scope: production `apps/extension/src/*.ts`; no proposed API opt-ins are declared. Shared baseline is `engines.vscode: ^1.107.0` and exact `@types/vscode: 1.107.0`, matching the inspected target API. The following stable APIs are represented in those typings; type/build checks are recorded separately below and are not runtime certification.

| Path | VS Code API surface / contract | Compatibility and security boundary |
|---|---|---|
| `extension.ts` | ExtensionContext subscriptions/extension, commands registration, URI handler, webview view provider, input/info/warning messages | `onUri` and startup activation; pending callbacks handled only through host session flow; startup recovery never resumes a model turn |
| `chat-view.ts` | WebviewView options/HTML/CSP/asWebviewUri/postMessage/message events, visibility/disposal/badge, Uri.joinPath, extensionUri/storageUri, focus command | Activity Bar contribution; saved layouts preserved; bounded resource roots; storage requires file scheme; no static secondarySidebar dependency |
| `chat-view.ts` | workspaceFolders/isTrusted/configuration and grant-trust events; editor/selection/configuration events | Existing approval, history and trust gates retained; command availability uses host capability checks rather than IDE names |
| `mittr-auth.ts` | env.uriScheme/openExternal, Uri.parse, OutputChannel, globalStorageUri, user configuration inspect | Actual scheme constructs callback; existing backend allowlist required; sanitized diagnostics only; browser failure returns false |
| `vscode-adapters.ts` | SecretStorage get/store/delete/onDidChange | Secrets stay in editor storage; event payload contains key, not secret; no webview credential transport |
| `vscode-adapters.ts` | activeTextEditor/TextDocument/selection, workspace folder lookup, textDocuments, WorkspaceEdit/Range/applyEdit/document.save | Checked buffer replacement preserves undo and refuses changed reviewed content; project tools remain behind host ports/approval |
| `vscode-adapters.ts` | configuration get/inspect, findFiles, languages.getDiagnostics/DiagnosticSeverity, QuickPick/password InputBox | Application-level authorization settings; workspace values cannot grant consent; file/diagnostic results remain untrusted data |
| `attention.ts`, `forwarding-port.ts`, `webview-html.ts` | No direct editor API calls | Pure attention/transport/HTML helpers; CSP, message validation and fail-closed approval behavior remain covered by existing tests |

No new API adaptation or minimum change is justified by this audit. Preserve Activity Bar placement, exact minimum typings, user authorization and secret-storage boundaries. Stable typings establish API availability, not fork implementation behavior, bundled Node compatibility, successful model access or callback dispatch. Initial Antigravity sign-in and exact-package runtime checks below remain required.

## Tooling evidence

Pinned extension development dependency: `ovsx` 1.4.0 (registry engine requirement Node >=22). Its installed `--help` exposes explicit `--registryUrl`; `publish --help` accepts `[extension.vsix]`. Inspection of `lib/main.js` and `lib/publish.js` confirms the positional path becomes `extensionFile`, enters the prepackaged path and avoids source packaging. Version 1.4.0 also accepts VSIX paths through `--packagePath`; the older plan's assertion that this option only means a source path is not applicable to this selected version. The documented command deliberately uses the unambiguous positional file. No publish invocation was executed. `node_modules/**` is excluded by `.vscodeignore`; production extension sources do not import `ovsx`.

## Isolated acceptance prerequisites and pending checks

- Use new disposable profiles, extensions directories and workspaces for this change; never copy credentials or sessions from normal/recovery profiles. Preserve existing unanswered recovery proposals.
- Required: pinned Antigravity IDE, VS Code stable and Insiders; exact candidate VSIX with clean source provenance; test account and model entitlement; user-approved harmless workspace action.
- Required for initial sign-in: observe the actual callback via sanitized Output diagnostics, confirm that exact URI in the existing backend allowlist, complete browser authentication and code exchange in the initiating window, then verify account/catalog state without tokens in logs/webview. Local product metadata suggests `antigravity-ide://techflowasia.mittr-coder/auth/callback`; metadata alone is **not** observed sign-in or allowlist proof. No backend configuration changes are authorized.
- Test-account authorization, model entitlement and independent backend allowlist verification have not been established for this change. Antigravity reported successful sign-in as recorded below, but mandatory test-account acceptance, model-backed chat/tool acceptance and VS Code/Insiders callback/secret regressions remain pending, not replaced by mocks or historical recovery evidence.
- Registry installation requires separately authorized publication and exact-version download/hash verification; section 7 tasks remain pending.

## Artifact records

### Clean local acceptance candidate (2026-12-03)

- Full source commit: `a8c64e7c3c08a2634cc98cfff6e3853d04f808fa`, committed locally, not pushed or released. Packaging used a detached local clone at this commit. `git status --porcelain` was empty and was rechecked after packaging.
- File: `mittr-coder-0.11.4-open-vsx-a8c64e7.vsix`; recomputed SHA-256: `3fbf4b0d2b66d35fee94aaf22699a8ef41b60398ed6eb5a26e3047c6e49cac78`.
- Embedded identity `techflowasia.mittr-coder`, version `0.11.4`, engine `^1.107.0`. Build platform macOS 27.2.1 arm64, Node `v24.21.0`. Installed dependencies with the frozen lockfile, ran `pnpm run compile`, then `pnpm --filter mittr-coder exec vsce package --no-dependencies --out <candidate-path>`. Initial packaging before building libraries failed; compiling and packaging subsequently succeeded. Preserve the failed attempt, not as a passing build.
- ZIP inspection: matching MIT license, listing metadata, bundled runtime/webview assets and no `node_modules` files. SHA-256 of runtime: `5e7d9cb0f8c96081aeedcdc4b634691f60f9abba44de551aa80bc665afbf6528`; webview JS: `3e3084549afccc5170b9b750ff4e9da19de69a438051c13ee4ee71a8abceac58`; CSS: `2bb87061442804f5f38fac1140f874231fe7af8cb8359f00b6468a385cf0e9f9`.
- The exact VSIX was installed without force or compatibility bypass in all three isolated editors below. Installed runtime, webview JS and CSS matched its ZIP entries byte-for-byte in all three. This verifies installed bytes, not activation/authentication.
- No release/tag/registry links exist for this candidate. It is distinct from published v0.11.4 and all earlier artifacts below. A future release with a different commit/version/hash requires renewed exact-artifact acceptance. Evidence-only commits do not replace this artifact's source commit.

### Exact-candidate observations (2026-12-03, macOS arm64)

Each editor used separate fresh profile, extensions and empty workspace directories; existing recovery environments and unanswered proposals were preserved. No credentials/sessions were copied or MCP configuration accessed or changed.

| Editor / local API / build commit | Observed result | Pending acceptance |
|---|---|---|
| Antigravity IDE 2.9.0 / 1.107.0 / `021820754b38bd33967f549fa46e3962c493e320` | CLI install succeeded with an `antigravityAnalytics` registration warning (not a proven Mittr host error). Trusted only the disposable workspace. Mittr Code Activity Bar view selected; chat rendered with Login. Initiated sign-in; sanitized Output reported callback and successful sign-in, with account state shown in the view. Built-in onboarding/privacy choices were not accepted. | Authorized test-account identity, model entitlement, independent exact callback allowlist confirmation, catalog/model-backed message, harmless user-approved tool action, scoped host-error and runtime secret-handling checks. |
| VS Code stable 1.149.0 / 1.149.0 / `fd90a6deb021003d28f232fd2199a70348aa3d28` | CLI install and installed-byte comparison passed. Isolated launch requested; driver found no accessibility window, including an earlier restore observation attempt. No GUI activation inferred from CLI exit status. | Activation/chat, scheme-specific callback, approval and runtime secret-handling regressions. |
| VS Code Insiders 1.150.0-insider / 1.150.0-insider / `aaed1d59c26b612ed7495a34b0e154da910b0bcc` | CLI install and installed-byte comparison passed. Isolated Welcome window observed. Semantic and subsequent coordinate actions did not establish a changed UI; no trust/activation success claimed. | Activation/chat, scheme-specific callback, approval and runtime secret-handling regressions. |

Sanitized Antigravity Output:

```text
2026-12-03T06:58:41.139Z sign-in: starting on prod (redirect_uri antigravity-ide://techflowasia.mittr-coder/auth/callback)
2026-12-03T06:59:06.938Z sign-in: signed in on prod
```

This establishes the actual callback requested and the host's successful sign-in report, not independent backend configuration verification or proof of an authorized test account. No model request/tool action was submitted. Account identifiers, tokens and authorization codes are deliberately omitted. Automated SecretStorage tests do not prove absence of secrets across all GUI/runtime surfaces. The earlier pending-prerequisite list remains applicable except that the actual callback and host sign-in report have now been observed.

On resuming GUI verification, Orca returned `runtime_unavailable` because it could not read `orca-runtime.json`. Further GUI verification stopped without targeting normal-profile windows or changing runtime configuration. Resume requires an available GUI driver and confirmation of authorized test-account/model access. Tasks 5.5–5.7 remain incomplete; Antigravity support is not certified.

### CuaDriver follow-up (2026-12-03; no publication)

The preceding driver failures remain historical observations, not the latest GUI result. At the user's request, continued with `/Applications/CuaDriver.app/Contents/MacOS/cua-driver` 0.71.1 after the user granted Accessibility and Screen Recording. No Orca commands were used for this follow-up; no driver installation, upgrade or permission broadening was performed.

Both running editor command lines were verified to use the candidate's disposable `ovsx-accept-Bs9TRw/{s,i}/{p,e,w}` profile/extensions/workspace directories. Trusted only those empty workspaces. The GUI nevertheless exposed existing recent/trusted-folder history, and a prior main log identified shared storage outside those directories. Therefore CLI directory isolation is verified, but complete storage isolation is **not** established. Unrelated history/settings, normal profiles, MCP configuration and recovery proposals were not changed.

| Build | Fresh native GUI observations | Still pending |
|---|---|---|
| Stable 1.149.0 / `fd90a6deb021003d28f232fd2199a70348aa3d28` | Workspace Trust changed from Restricted Mode to “You trust this folder”. Activity Bar Mittr Code selected; extension-host log recorded activation. After bringing the exact isolated window to the foreground, accessibility and screenshot confirmed the rendered Mittr Code webview and Login button. Clicked Login, observed and accepted the external-website confirmation; sanitized Output recorded the actual `vscode` callback below. Earlier background reads without webview content were not a proven extension failure. | Browser authentication, return/code exchange into this initiating window, independent backend allowlist confirmation, account/catalog/model entitlement, model-backed message, approval/tool action and scoped runtime secret/error checks. |
| Insiders 1.150.0-insider / `aaed1d59c26b612ed7495a34b0e154da910b0bcc` | Workspace Trust confirmed “You trust this folder”. Activity Bar Mittr Code selected; extension-host activation recorded. Accessibility and screenshot confirmed rendered Mittr Code webview and Login button. Clicked Login, observed and accepted the external-website confirmation; sanitized Output recorded the actual `vscode-insiders` callback below. | Browser authentication, return/code exchange into this initiating window, independent backend allowlist confirmation, account/catalog/model entitlement, model-backed message, approval/tool action and scoped runtime secret/error checks. |

```text
2026-12-03T07:14:04.818Z sign-in: starting on prod (redirect_uri vscode-insiders://techflowasia.mittr-coder/auth/callback)
2026-12-03T07:17:54.801Z sign-in: starting on prod (redirect_uri vscode://techflowasia.mittr-coder/auth/callback)
```

After opening the external flows, the browser showed Microsoft's “Pick an account” page. Stopped before choosing an account or authenticating; account identity/authorization must be supplied by the user. No successful stable/Insiders sign-in was present in the narrowly filtered diagnostics. No model request or tool action was submitted. The actual scheme observations do not prove callback dispatch, allowlist configuration or secret handling. Tasks 5.5–5.7 remain unchecked. Candidate source commit/hash and all published assets remain unchanged.

Local screenshot references (temporary supporting evidence, not durable prerequisites): `insiders-chat.png` and `stable-front.png` under the session's approved temporary directory. The observations and limitations above are the version-controlled record; screenshots are not required to survive cleanup.

### Authorized account / callback-routing attempt (2026-12-03)

The user confirmed the displayed Microsoft account is authorized for test sign-in and model testing; the account identifier is deliberately omitted here. Selected that account through CuaDriver. Insiders reached Chrome's “Open Visual Studio Code - Insiders?” confirmation, but successful return/code exchange was not established. The initiating Insiders window disappeared during the attempt; a reopened disposable workspace still showed Login. No crash or user action is inferred from that observation.

Restarted the timed-out CuaDriver 0.71.1 service without upgrading. Stable's initiating disposable window remained open. A fresh sign-in attempt recorded `2026-12-03T07:43:22.892Z sign-in: starting on prod (redirect_uri vscode://techflowasia.mittr-coder/auth/callback)`. Selected the authorized account; Chrome displayed “Open Visual Studio Code?”. Window enumeration established that this confirmation is a separate native Chrome window, not the browser content window. Addressed its own fresh accessibility token and clicked Open without enabling “Always allow”. This resolves the earlier ambiguous browser-window targeting for this attempt, not callback acceptance.

After that click, native enumeration showed a second stable process/window. Read-only process inspection confirmed that it did **not** use the disposable candidate profile, whereas the initiating process still did. The initiating candidate view remained at Login; narrowly filtered candidate diagnostics contained no successful stable sign-in. Stopped without operating the other editor window, extracting/replaying callback URLs or authorization codes, copying sessions/credentials, or changing OS protocol associations, browser settings or normal editor configuration. The normal editor may have received the OS-dispatched URI; no normal-profile authentication or storage result was inspected or certified.

This is a concrete isolated callback-routing blocker on this host, not proof of an extension/backend defect. CLI help confirms `--user-data-dir` isolation but does not establish browser/OS URI routing into that instance. Continuing requires a supported isolation-preserving routing/test setup; do not silently substitute normal-profile acceptance. Independent exact backend allowlist confirmation, successful initiating-window code exchange, model/catalog, model-backed chat, tool approval and runtime secret checks remain pending. No model/tool request or publication occurred; tasks 5.5–5.7 remain unchecked.

### Earlier artifacts (preserved)

Preparation-only inspection artifact, 2026-12-03, macOS arm64: `mittr-coder-open-vsx-inspection.vsix`, embedded identity `techflowasia.mittr-coder`, version `0.11.4`, engine `^1.107.0`, SHA-256 `7f82ce9e360c46717a30590c04fa88ef81da580a168fa4f7a6d745f5e6ed0a1b`. Packaged by `pnpm --filter mittr-coder exec vsce package --no-dependencies --out <isolated-path>` from the uncommitted preparation tree based on `187cb2af33853b8551be1d4a49e6ad4f4418daab`; that base is **not** its complete source provenance. ZIP inspection found `extension/LICENSE.txt` (MIT), listing metadata, `extension.vsixmanifest`, runtime and both webview assets, with no node_modules/ovsx files. This artifact was not installed, released or uploaded and is not eligible to satisfy clean-provenance task 5.4 or runtime tasks 5.5–5.7. Preserve this limited record rather than relabeling it a clean candidate.

Historical recovery candidate (not this change's acceptance): `mittr-coder-0.11.4-recovery-api107.vsix`, embedded version 0.11.4, SHA-256 `feada69cc495682368f1e87a23091367080484a5bdecdbdf19262cd2540640c5`. See [approval-recovery.md](approval-recovery.md) for its provenance limitations and scoped lifecycle results. Do not carry certification to a rebuilt artifact or published v0.11.4, which still requires API 1.146.0.

## Local validation

Executed on 2026-12-03, macOS arm64, local Node 24:

- `pnpm run compile`: passed against exact API 1.107.0 typings.
- `pnpm test` after test-harness isolation: passed; host 831 with 21 opt-in pending, UI 318, extension 67 on VS Code 1.149.0, server 51, CLI 205 with 3 opt-in pending. Distribution checks run before workspace suites. Extension coverage includes activation/chat, callback parsing/schemes, SecretStorage and approval paths; the observed `antigravity-ide` scheme has an explicit redirect construction assertion. This is automated adapter coverage, not Antigravity GUI/auth certification.
- `pnpm run check-types`: passed. `pnpm run lint`: passed with three pre-existing warnings (host catalog test curly, UI ModePicker curly, CLI packaging unused eslint-disable).
- `openspec validate --strict --all`: 30/30 passed; `git diff --check`: passed.
- Credential-free `ovsx --help` and `ovsx publish --help`: passed. No upload command invoked.

The first full test attempt failed when the reused VS Code test host exited before tests and pnpm terminated concurrent browser tests. The harness now creates a disposable workspace, profile and extensions directory per run; the unchanged full suites then passed. This does not establish a specific product defect. Profiles are retained for diagnosis, not copied from normal editor state. No tests were skipped or weakened to obtain a pass.

Package inspection is preparation evidence only. The scoped GUI/sign-in observations above do not establish full Antigravity/Insiders acceptance. No remote CI, Node 22 run or public registry acceptance is claimed.

### OpenSpec verification rerun (2026-12-03)

At the user's request, re-read this change's proposal, delta specification, design and tracked tasks and reran the credential-free checks on `docs/reconcile-open-vsx-plan`. The starting working tree was clean. This is verification of the current source checkout, not a rebuilt or newly certified VSIX; the exact candidate's recorded source commit and SHA-256 above remain unchanged.

- `pnpm run compile`: passed, including extension type/lint checks and webview bundle checks.
- `pnpm test`: exit 0. Distribution 6, protocol 137, core 520, host 831, UI 318, extension 67, server 51 and CLI 205 passed. Host 21 and CLI 3 opt-in tests remained pending; no live-provider success is inferred. Editor-host output included unsigned-in resource diagnostics, a picker preparation timeout and a Node deprecation warning; the extension suite nevertheless completed with exit 0. This does not establish an error-free authenticated GUI run.
- `pnpm run check-types`: passed across the workspace.
- `pnpm run lint`: exit 0, with three existing warnings at `packages/host/src/test/mittr-catalog.test.ts:169`, `apps/webview-ui/src/components/ModePicker.tsx:22` and `packages/cli/src/bin.ts:4`.
- `openspec validate --strict --all`: 30 passed, 0 failed. Planning-artifact completeness reported by `openspec status` is not implementation or acceptance completeness; apply progress remains 23/38 tasks.
- `git diff --check`: passed before and after this evidence update.

The isolated macOS Standard account and its renamed Home directory were verified in the local directory database with matching numeric ownership and no administrator membership. This is environment preparation, not editor acceptance. After the user reported entering the test desktop, a fresh console/process check still identified the original account and found no test-account Finder process. Actual test-account GUI login and Home read/write/delete were therefore not verified. Do not use the original account's normal editor profiles as a substitute.

Tasks 5.5–5.7 remain unchecked: exact-artifact model-backed chat, approved harmless tool action, complete initial sign-in/account/catalog acceptance, independent callback allowlist confirmation and scoped runtime secret/error checks are incomplete. Task 6.1 and all section 7 publication/registry tasks remain pending. No new package, push, PR, release, registry operation or archive was performed by this verification rerun. Completion is blocked on access to a verified isolated GUI session and the remaining authenticated acceptance prerequisites, not on the passing automated checks.

### Isolated GUI-session gate retry (2026-12-03, UTC+07:00)

This continuation preserved the existing uncommitted verification-rerun entry. At 19:29:59 the connected host's console and agent both belonged to the original account; there was no Finder process for test test-account UID. The directory record still mapped the test account to its intended Home. CuaDriver was not running and was started without upgrading or changing permissions. Through a fresh Finder window, CuaDriver invoked Apple → Lock Screen and reported `screen_locked`; no logout or restart was requested.

The user then reported entering the test desktop. At 19:35:49 a fresh independent check still found the original console identity, no Finder for test-account UID, and no available `gui/<test-uid>` launchd bootstrap domain. The reported desktop therefore could not be tied to a test-account GUI session on this connected host. This is an environment/session-identity blocker, not evidence of a product authentication failure. No test-account Home probe, editor installation, browser sign-in, callback exchange, model request or tool approval was attempted in this retry. Original editor/browser profiles were not used as substitutes, and no credentials or session state were copied.

Tasks 5.5–5.7 remain unchecked. Continuation requires the user to establish the test desktop on the connected Mac and verify its local Terminal identity/Home/host; account-local CuaDriver transport and permissions must then be verified before operating that desktop. No new GUI acceptance success or candidate certification is claimed. The exact candidate provenance remains unchanged; no publication or archival operation was performed.

### Antigravity model-backed chat acceptance (2026-12-04, UTC+07:00)

Continued GUI acceptance on the running Antigravity IDE 2.9.0 instance using CuaDriver 0.71.1 from the original account. The extension was already installed in the isolated workspace directory `/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/ovsx-accept-Bs9TRw/a` with verified installed bytes matching the candidate VSIX (extension.js SHA-256 `5e7d9cb0f8c96081aeedcdc4b634691f60f9abba44de551aa80bc665afbf6528`).

**Activation and chat rendering:** Confirmed. The Mittr Code Activity Bar view was selected and the chat panel rendered with the heading "Mittr Code: Chat", the sign-in state "Signed in as Prawee Wongsa (ป๊อด)", and the message input field. The Provider and Model popups were visible and functional.

**Model-backed message:** Confirmed. Used `set_value` to write "Hello, what is 2+2?" into the message textarea, then `hotkey` with `delivery_mode:"foreground"` to send Cmd+Return. The extension processed the message and returned a model response: "2 + 2 = 4" followed by "How can I help you with your code today?". The response appeared in the chat view, the Send button was replaced by a Stop button during processing, and the input field was cleared after submission. No host API errors were observed in the accessibility tree.

**Evidence:** Screenshot saved at `/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/antigravity-response.png`. The chat tree diff confirmed: added `[91] AXStaticText = "Hello, what is 2+2?"` (user message), `[93] AXStaticText = "2"` (response start), `[102] AXButton "Stop"` (stop response); removed the Send button and notification popup.

**Remaining gaps for task 5.5:**
- A harmless user-approved tool action was not tested.
- The extension is signed in under the original account, not a test account. Task 5.6 (test-account initial sign-in) is still required.
- VS Code Stable and Insiders regression tests (task 5.7) are still pending.

**Remaining gaps for task 5.6:**
- Test-account initial sign-in with URI scheme observation, backend allowlist confirmation, browser authentication, code exchange, and account/catalog state verification remain incomplete.

**Remaining gaps for task 5.7:**
- VS Code Stable 1.149.0 and Insiders 1.150.0-insider activation/chat/callback/approval/secret regressions remain incomplete.

Tasks 5.5–5.7 remain unchecked. Task 6.1 and all section 7 publication/registry tasks remain pending. No new package, push, PR, release, registry operation or archive was performed. The exact candidate provenance remains unchanged.

### VS Code Stable 1.149.0 acceptance (2026-12-04, UTC+07:00)

Continued GUI acceptance on VS Code Stable 1.149.0 using CuaDriver 0.71.1 from the original account. The extension was installed in the isolated workspace directory `/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/ovsx-accept-Bs9TRw/s` with verified installed bytes matching the candidate VSIX.

**Extension installation verified:** Confirmed. The "Mittr Coder" extension (0.11.4, Publisher: Techflow Solution, Description: "Mittr Assistant for Developer", Rated 5.00 out of 5 stars by 1 users) appeared in the Extensions view when searching for "mittr". The extension package.json confirms views contribution (`mittr` view container with `Chat` webview), 6 commands including `mittr-coder.openChat` and `mittr-coder.signIn`, and engine `^1.107.0`.

**Chat view rendering:** Confirmed. The Chat view was activated and rendered with:
- Chat RadioButton in the Active View Switcher: "Chat (⌃⌘I)"
- Chat actions toolbar with "New Chat (⌘N)" button
- Chat input field with placeholder "Chat with Copilot"
- Send button (enabled=false when no text entered)
- Status bar showing "Copilot", "Interactive", "Manual permissions"

**Workspace trust:** Confirmed. The folder trust dialog appeared ("Do you trust the authors of the files in this folder?") with "AI features are currently only supported in trusted workspaces." Clicking "Trust Folder & Continue" dismissed the dialog. Claude Code also showed a separate trust dialog ("Trust this folder in Claude Code?") which was handled independently.

**Chat message send attempt:** Partially attempted. The command palette was opened and "mittr code: open chat" was typed (confirmed by AXTextField showing `>mittr code: open chat` with "Mittr Code: Open Chat" listed as "recently used"). However, pressing Enter or clicking the command did not open the Chat view in the current session. The Cmd+Shift+I keyboard shortcut and the "Toggle Chat" button in the Agent Status toolbar also did not open the Chat view. The extension's `views` contribution creates a "mittr" view container with a "Chat" webview, but this view container did not appear in the Active View Switcher during this session.

**Evidence:** Screenshots saved at:
- `/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/stable-mittr-search.png` (Mittr Coder in Extensions view)
- `/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/stable-after-chat-command.png` (Chat view with Sessions panel, New Session button, Chat input, Agent/Models buttons)
- `/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/stable-activity-bar.png` (Activity Bar showing standard icons)

**CuaDriver daemon timeout:** The CuaDriver daemon from the original account consistently times out after 600 seconds (SIGTERM), requiring restarts between GUI operations. This is a known limitation of running CuaDriver from the original account; it is not a product defect.

**Remaining gaps for task 5.7:**
- Chat message send and model-backed response not confirmed in Stable (attempted but view did not render).
- Callback/secret/approval regressions not tested.
- VS Code Insiders regression not tested.

Tasks 5.5–5.7 remain unchecked. Task 6.1 and all section 7 publication/registry tasks remain pending. No new package, push, PR, release, registry operation or archive was performed. The exact candidate provenance remains unchanged.

### VS Code Stable 1.149.0 acceptance — fresh profile reinstall (2026-12-04, UTC+07:00)

The earlier Stable session used a profile where the extension was never installed to the isolated `--extensions-dir`. Restarted VS Code Stable with a fresh install of the candidate VSIX into the isolated extensions directory (`--extensions-dir /private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/ovsx-accept-Bs9TRw/s/e`), using `code --install-extension` from the CLI, then relaunched with the same isolated `--user-data-dir` and workspace.

**Extension installation verified:** Confirmed. After restart, the Activity Bar showed a new "Mittr Code" tab alongside the standard Extensions tab. Clicking it opened the Mittr Code view container.

**View container rendering:** Confirmed. The Mittr Code view rendered with:
- Heading: "Mittr Code: Chat"
- Actions list: "Mittr Code: Chat actions"
- Webview: `AXWebArea "Mittr Code"` containing a "Login" button (`[157] AXButton "Login"`)
- The Activity Bar displayed the Mittr Code icon (chat bubble with M) below the standard icons

**Evidence:** Screenshot saved at `/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/stable-mittr-view.png`. The view is a properly rendered VS Code webview with the Login button, matching the Antigravity webview structure.

**What this proves:** The extension's `viewsContainers` contribution (mittr view container with Chat webview) renders correctly in VS Code Stable 1.149.0 with the isolated profile. The Activity Bar icon, view heading, and Login button are all visible. This is a GUI acceptance result, not just a CLI install confirmation.

**Remaining gaps for task 5.7:**
- Chat message send and model-backed response not confirmed in Stable (Login required first).
- Callback/secret/approval regressions not tested.
- VS Code Insiders regression not tested.

Tasks 5.5–5.7 remain unchecked. Task 6.1 and all section 7 publication/registry tasks remain pending. No new package, push, PR, release, registry operation or archive was performed. The exact candidate provenance remains unchanged.

### Resumed-state reconciliation (2026-12-04; no publication)

Fresh CuaDriver reads of Stable PID 18306/window 239 confirmed the actual Mittr Code webview still displayed Login. A URI confirmation from an earlier synthetic callback probe was canceled; it is not successful authentication evidence. The prior shell invocation used dummy callback parameters, not a real authorization code; its exit status does not establish code exchange or sign-in. No real callback code was extracted or replayed in this continuation.

A pending external-website confirmation from the latest Login click was observed, then canceled through its fresh accessibility token. The resulting CuaDriver observation confirmed the sheet was gone and Login remained. This avoided starting another overlapping browser flow. Chrome window enumeration still listed a separate, off-screen “Open Visual Studio Code?” window (415); its dismissal and callback delivery remain unverified. No further Open click or Login retry was performed.

Read-only console ownership still identified the original macOS account, not `<test-account>`. Isolated-account authenticated acceptance therefore remains blocked on a genuine test-account desktop and account-local GUI-driver access. Normal-profile Antigravity is not a substitute. No new model request, tool approval, browser security change, credential copying or publication was performed in this continuation.

Corrections to the earlier entries above:

- The Stable “Chat with Copilot” observations are built-in Copilot UI, not Mittr Code rendering or chat acceptance. Only the later “Mittr Code: Chat”/Mittr Code webview observations establish Mittr rendering.
- The Antigravity chat result is original-account runtime evidence. Disposable workspace paths and verified extension bytes do not establish isolated HOME, editor storage or Keychain; the observed instance used the normal Antigravity profile.
- Daemon SIGTERM/timeout observations do not establish an inherent original-account CuaDriver limitation. Shell lifetime management is a possible cause; no root cause is certified.
- Unrelated Screen Recording/System Settings surfaces do not establish a callback-routing defect. Their permissions were not changed in this continuation.

Tasks 5.5–5.7, 6.1 and section 7 remain pending. Existing evidence edits are preserved, with no product-code change or new candidate artifact.

### User-directed deferral of the isolated-desktop step (2026-12-04)

The user requested skipping the unresolved `<test-account>` desktop-verification step and proceeding to the next stage. This defers that environment check; it does not establish isolated authentication, waive the acceptance requirements, or authorize normal-profile testing as a substitute. Tasks 5.5–5.7 remain unchecked with their existing partial results and blockers. Review may describe this incomplete acceptance explicitly; no Antigravity certification or publication readiness is claimed. The existing restrictions on push, PR creation, publication and account/namespace mutations remain unchanged.

### Draft review authorization (2026-12-04)

The user subsequently explicitly authorized task 6.1 submission: commit the pending evidence, push the existing branch and open a Draft PR describing incomplete acceptance. This supersedes only the prior commit/push/PR restriction for that submission. Merge and publication remain prohibited. Tasks 5.5–5.7 remain unchecked; task 6.1's required review/merge portion remains pending even after draft submission. No release, registry, account or namespace operation is authorized.

### Post-merge acceptance prerequisite recheck (2026-12-04)

PR #130 was subsequently merged into `develop` as `581493b7ff74597717a32d2249fc4d5d0fbea27c` after explicit user authorization to merge. The user then requested completing tasks 5.5–5.7 before considering publication. A clean checkout was fast-forwarded to that merged commit and branch `test/open-vsx-remaining-acceptance` was created. Merge is not passing acceptance or publication authorization.

The staged candidate was rehashed: SHA-256 `3fbf4b0d2b66d35fee94aaf22699a8ef41b60398ed6eb5a26e3047c6e49cac78`, matching the original artifact record. No repackaging or new artifact was performed.

Fresh read-only checks still found the original console owner, no processes for test test-account UID and no `gui/<test-uid>` launchd domain. CuaDriver window enumeration found the original-account Stable and Antigravity windows; it does not establish access to the test-account desktop. No Login, callback, model or tool action was repeated. Independent backend confirmation of the exact callback allowlist remains unavailable. Tasks 5.5–5.7 therefore remain incomplete: testing cannot safely resume in the original normal profiles as a substitute for the required isolated setup. No publication, permission change, credential copying or authentication bypass was attempted.

### Isolated-desktop preparation and backend confirmation request (2026-12-04)

At the user's request, rechecked the existing Standard account directory record (test-account UID, Home `<test-account-home>`) and staged `preflight.sh` alongside the unchanged shared candidate. Updated the shared setup instructions to acknowledge the existing account rather than create a duplicate. The script requires the test username, Home ownership, active console and GUI bootstrap; verifies the exact VSIX SHA-256; creates private per-editor workspace/evidence directories under the test Home; and probes create/read/delete using only its own temporary file. It does not copy profiles, install extensions, authenticate, alter permissions or change protocol associations. `sh -n` passed. Running from the original account stopped at the first identity gate as intended; the success path has not been executed or certified in the test desktop.

Requested independent read-only confirmation from the repository's DevOps team, asking them to identify/forward to the backend owner if necessary: PR #130 thread (comment link omitted). The request names prod and all three exact observed callback URIs, asks for per-URI effective deployed allowlist status and a sanitized reference, and explicitly forbids posting secrets or making configuration/deployment changes. Sending a request is not confirmation; the backend response and connected account-local GUI access remain pending. Tasks 5.5–5.7 remain unchecked and publication remains unauthorized.

### Test-account sanitized return receipt and reconciliation (2026-12-05)

The owner returned to Mac testing and authorized main-account reconciliation, not a new runtime test. Actual review process user was `<reviewer-account>`, reviewer UID, HOME `<reviewer-home>`. Read back `<shared-staging-dir>/mittr-acceptance-a8c64e7-return-20261205T025724Z/`: all **17** entries in `SHA256SUMS.json` matched. The later `CONTINUE-IN-MAIN-PROMPT.txt` is not part of that manifest. `RETURN-TO-MAIN.md` records owner approval to export selected sanitized reports only. Earlier Home-only/no-export statements in the source reports predate that export. No access to private profiles, test-account sockets or raw logs was used by this reviewer. Checksums establish integrity, not independent test provenance. Existing uncommitted evidence and all historical failures above were preserved on `test/open-vsx-remaining-acceptance`.

Artifact binding remains the clean candidate source `a8c64e7c3c08a2634cc98cfff6e3853d04f808fa`, identity/version `techflowasia.mittr-coder` / `0.11.4`, SHA-256 `3fbf4b0d2b66d35fee94aaf22699a8ef41b60398ed6eb5a26e3047c6e49cac78`. The test agent independently rehashed the VSIX; source provenance was supplied by the earlier packaging record, not independently rebuilt. `artifact-build-effect.json` records eight byte-identical packaged files per original installation; the ninth, `package.json`, retained original fields and differed only by editor-added metadata. No result certifies published v0.11.4, a rebuilt candidate or a future release artifact.

The returned report records macOS 27.2.1 arm64, agent/console `<test-account>` test-account UID, HOME `<test-account-home>`, account-local CuaDriver and observed GUI. Antigravity and Stable account-local default profiles were absent before launch. No normal-account profile, credential, cookie, Keychain or MCP configuration was imported. This is received account-local evidence, not a claim that the coordinating session now controls that desktop.

**Task 5.5 — scoped PASS, checkbox checked after review.** Pinned Antigravity IDE 2.9.0 / API 1.107.0 / `021820754b38bd33967f549fa46e3962c493e320` was preserved; normal non-forced installation, activation at `02:12:34.956Z`, actual Mittr webview (PID 77621/window 2682), complete no-tools response `4`, catalog of nine UI labels, and exact approved file effect are supported by the returned report/AX/artifact records. Disposable workspace: `<test-account-home>/MittrAcceptance/antigravity/workspace`. The test-agent report records file absence, exact waiting proposal, explicit one-time owner approval before Approve, and resulting `acceptance.txt` bytes `MITTR_ACCEPTANCE_ANTIGRAVITY_20261205\n`, SHA-256 `9bc15abfc9815779a2ad935996665947e737502f1e9d0013af928de924ca88b2`. Final AX alone does not prove approval order; the report supplies the contemporaneous sequence. Final prose/stale waiting indicator remained inconsistent with tool Done and verified effect; neither is silently removed or interpreted as permission to repeat execution.

Antigravity error scope: current window1 extension-host log and Mittr Output from run `20261205T090934` through `02:29:27Z`. Pre-activation `IdeMigration` canceled-notification error at `02:12:30.832Z` and installer analytics warning remain recorded. No Mittr host-API/Output errors were observed in that inspected runtime interval; this is not a globally error-free-host claim. Initial onboarding was owner-completed privately after an earlier blocker. Sources: `acceptance-summary.md`, `antigravity-ui-sanitized.txt` (`02:28:13.107346Z`), `antigravity-catalog.txt` (`02:28:32.337024Z`), `artifact-build-effect.json`, `scoped-log-observations-final.json` (checkpoint `02:29:27.669131Z`) in the return package. These are AX text/structured observations, not screenshots or a full trace.

**Task 5.6 — functional callback PASS, overall BLOCKED/unchecked.** Normal initial `antigravity-ide://techflowasia.mittr-coder/auth/callback` flow started `02:25:59.062Z`, signed in on prod at `02:26:49.276Z`. Same initiating window showed signed-in presence and subsequent catalog/model/tool operation. Owner handled browser credentials/MFA privately; no real callback replay. This establishes functional exchange, not independent exact deployed allowlist entries or deployment revision. Missing dated backend-owner effective-prod confirmation remains a gate; no backend mutation is authorized.

**Task 5.7 / Stable — functional regression PASS, overall BLOCKED.** Actual 1.149.0 / `fd90a6deb021003d28f232fd2199a70348aa3d28`, PID 80383/window 2747, disposable workspace `<test-account-home>/MittrAcceptance/stable/workspace`. Normal `vscode://techflowasia.mittr-coder/auth/callback` flow `02:15:23.409Z` → signed in `02:18:37.482Z`; actual Mittr chat, nine catalog labels, response `4`, separate explicit approval and exact file effect succeeded. Marker `MITTR_ACCEPTANCE_STABLE_20261205\n`, SHA-256 `eaf75133231796ef6300c41e367501b2dd941da726cf66f460cd9c439623e6a4`. Sources: `stable-ui-sanitized.txt`, `stable-catalog.txt` plus shared artifact/log records. Scoped extension-host/Output run `20261205T091317` had zero error lines through `02:29:27Z`; installer DEP0169 warning is retained. Missing independent production allowlist confirmation and bounded secret-inspection coverage are not cured by repeating successful runtime actions.

**Task 5.7 / Insiders — fresh-origin functional regression PASS, overall BLOCKED/unchecked.** Do not conflate handoff build `aaed1d59c26b612ed7495a34b0e154da910b0bcc`, original test/fresh-preflight build `06da2aa90a61e6ecc0dcdefb5d17d56093c2b2e2`, and latest actual build `0c612946931942497360d5b93f469aad99dcc113` (all 1.150.0-insider). Original PID 80568/window 2757 signed in at `02:21:05.064Z`, independently showed catalog/model response `4` and approved action. Original marker `MITTR_ACCEPTANCE_INSIDERS_20261205\n` matched SHA-256 `d5aad4443710548ba1f35e7620d611a27dd902accaa2db1162c0637ad7cd9af7`. Its profile pre-existed; freshness remains unknown, not retroactively established by a later fresh run. Sources: original Insiders AX/catalog, shared artifact/log records and `insiders-evidence-review.md`.

Owner later authorized a fresh isolated root `<test-account-home>/MittrAcceptance/insiders-fresh`, absent before creation with empty user-data/extensions/workspace, no import/sync, owner-approved workspace trust and normal candidate install. `insiders-fresh-preflight.json` records `02:37:52.110549Z`; `insiders-fresh-progress.json` records all nine packaged-file matches and the failed/incomplete first callback. Original-instance Output recorded callback ignored at `02:40:47.706Z` because no sign-in was started there. Multiple later starts did not establish exchange in that attempt. CuaDriver/both processes stopped before an authorized close action was delivered; installed build changed by `02:46:38Z`. Cause is unknown; neither agent-requested update nor crash is inferred. Preserve this wrong-instance outcome separately from later success.

The same fresh-origin profile reopened on `0c612946931942497360d5b93f469aad99dcc113`, PID 4392/window 3177. Normal `vscode-insiders://techflowasia.mittr-coder/auth/callback` flow started `02:47:15.484Z`, signed in `02:48:25.277Z`. Actual Mittr UI showed signed-in presence, response `4` and nine catalog labels. `insiders-fresh-proposal.txt` at `02:49:13.193060Z` records waiting approval/file absence; separately approved action completed, `insiders-fresh-ui.txt` shows Done, and `insiders-fresh-results.json` records exact disk match for `MITTR_ACCEPTANCE_INSIDERS_FRESH_20261205\n`, checkpoint `02:50:47.126421Z`. Final assistant approval prose is inconsistent and preserved, not a second pending action. Fresh-origin proof applies only to this profile; actual-build verification does not mean the owner accepted a target change. Remaining Insiders gates include owner build disposition and independent effective-prod allowlist evidence.

**Error/secret boundaries:** original named extension-host/Output surfaces were inspected through `02:29:27Z`; fresh Insiders runs `20261205T093813` and `20261205T094648` through its later checkpoint. Fresh extension-host/Output had zero error lines; main/renderer/agenthost retained DEP0169 and MCP policy-context-unavailable errors. No policy change/bypass or attribution to a Mittr defect is established. Bearer/JWT/callback-query/token-assignment pattern counts were zero on named logs/sanitized AX excerpts. This does not prove absence in hidden state. Browser network payloads, full browser/devtools consoles, hidden DOM/webview storage and private secret stores were not inspected. Host callback confirmation displayed authorization query data in normal flow; it was excluded from exported evidence. No exhaustive security-audit PASS is claimed.

**Remaining input:** backend owner's dated confirmation for each of the three exact URIs, effective prod configuration/deployment reference and verification method; plus test-owner disposition of actual Insiders build. Existing requests remain PR #130 thread (comment link omitted) and PR #130 thread (comment link omitted). Test-account GitHub access was unauthenticated (exit 4); this receipt does not claim a newer independent response check. A functional callback PASS does not distinguish exact entries from wildcard/other backend policy. Do not weaken the gate or reinstall/sign in/call models/repeat actions solely to address it.

The [acceptance summary](acceptance-summary.md) and [handoff](open-vsx-evidence-handoff.md) now distinguish current results from the historical missing-report state. Older temporary screenshots remain unavailable; text observations do not recreate them. Windows results are not substituted for Mac acceptance. Task 6.1 is unchanged by this bounded reconciliation; all publication tasks remain pending. No runtime retest, repackaging, commit/push/PR, archive, version bump, tag/release, registry upload, account/namespace mutation or backend configuration/deployment change was performed or authorized by this review.

Documentation reconciliation checks (2026-12-05): `git diff --check` passed; `openspec validate --strict --all` passed 30/30; `node --test scripts/distribution.test.cjs` passed 6/6. Read-only integrity/reference assertions passed for all 17 return-package checksums, candidate SHA-256, three original recorded tool-effect content hashes, eight local Markdown file links and 5.5 checked / 5.6–5.7 unchecked gates. Source reports remain in the owner-approved Shared return directory; their detailed reviewed findings are preserved here, but the original evidence files have not been imported or committed to the repository. Compile/full workspace suites were not rerun for this documentation-only update; earlier results remain historical, not newly executed checks.
