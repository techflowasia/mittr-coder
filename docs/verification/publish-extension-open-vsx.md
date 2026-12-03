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
- No test account, model entitlement or current backend allowlist verification has been established for this change. Initial sign-in, model-backed chat/tool acceptance and VS Code/Insiders callback/secret regressions remain pending, not replaced by mocks or historical recovery evidence.
- Registry installation requires separately authorized publication and exact-version download/hash verification; section 7 tasks remain pending.

## Artifact records

No new clean-checkout acceptance candidate is recorded yet. Packaging the current dirty tree cannot establish a clean source commit; do not infer provenance from version or filename. A future entry must contain the full source commit, clean packaging status/commands, embedded version, SHA-256, test date, editor product/API/platform, individual acceptance outcomes and pending prerequisites, plus release/tag/registry links when available. Preserve failed and superseded entries. Evidence-only commits must not alter the recorded source commit.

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

Package inspection is preparation evidence only. No remote CI, Node 22 run, new Antigravity/Insiders GUI acceptance, authentication or public registry acceptance is claimed.
