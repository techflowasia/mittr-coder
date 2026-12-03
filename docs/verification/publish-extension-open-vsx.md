# Open VSX preparation and compatibility evidence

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
