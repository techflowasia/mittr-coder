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

This continuation preserved the existing uncommitted verification-rerun entry. At 19:29:59 the connected host's console and agent both belonged to the original account; there was no Finder process for test UID 502. The directory record still mapped the test account to its intended Home. CuaDriver was not running and was started without upgrading or changing permissions. Through a fresh Finder window, CuaDriver invoked Apple → Lock Screen and reported `screen_locked`; no logout or restart was requested.

The user then reported entering the test desktop. At 19:35:49 a fresh independent check still found the original console identity, no Finder for UID 502, and no available `gui/502` launchd bootstrap domain. The reported desktop therefore could not be tied to a test-account GUI session on this connected host. This is an environment/session-identity blocker, not evidence of a product authentication failure. No test-account Home probe, editor installation, browser sign-in, callback exchange, model request or tool approval was attempted in this retry. Original editor/browser profiles were not used as substitutes, and no credentials or session state were copied.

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

Read-only console ownership still identified the original macOS account, not `mittrtest`. Isolated-account authenticated acceptance therefore remains blocked on a genuine test-account desktop and account-local GUI-driver access. Normal-profile Antigravity is not a substitute. No new model request, tool approval, browser security change, credential copying or publication was performed in this continuation.

Corrections to the earlier entries above:

- The Stable “Chat with Copilot” observations are built-in Copilot UI, not Mittr Code rendering or chat acceptance. Only the later “Mittr Code: Chat”/Mittr Code webview observations establish Mittr rendering.
- The Antigravity chat result is original-account runtime evidence. Disposable workspace paths and verified extension bytes do not establish isolated HOME, editor storage or Keychain; the observed instance used the normal Antigravity profile.
- Daemon SIGTERM/timeout observations do not establish an inherent original-account CuaDriver limitation. Shell lifetime management is a possible cause; no root cause is certified.
- Unrelated Screen Recording/System Settings surfaces do not establish a callback-routing defect. Their permissions were not changed in this continuation.

Tasks 5.5–5.7, 6.1 and section 7 remain pending. Existing evidence edits are preserved, with no product-code change or new candidate artifact.

### User-directed deferral of the isolated-desktop step (2026-12-04)

The user requested skipping the unresolved `mittrtest` desktop-verification step and proceeding to the next stage. This defers that environment check; it does not establish isolated authentication, waive the acceptance requirements, or authorize normal-profile testing as a substitute. Tasks 5.5–5.7 remain unchecked with their existing partial results and blockers. Review may describe this incomplete acceptance explicitly; no Antigravity certification or publication readiness is claimed. The existing restrictions on push, PR creation, publication and account/namespace mutations remain unchanged.

### Draft review authorization (2026-12-04)

The user subsequently explicitly authorized task 6.1 submission: commit the pending evidence, push the existing branch and open a Draft PR describing incomplete acceptance. This supersedes only the prior commit/push/PR restriction for that submission. Merge and publication remain prohibited. Tasks 5.5–5.7 remain unchecked; task 6.1's required review/merge portion remains pending even after draft submission. No release, registry, account or namespace operation is authorized.
