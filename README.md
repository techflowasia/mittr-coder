# Mittr Coder

AI Coding Assistant Platform. The VS Code extension is the first host; the agent core is host-agnostic so it can later power a CLI or web app. In the extension an assistant (your own Anthropic or OpenAI-compatible provider) chats beside your editor, reads your project, edits files, and runs commands, with your approval for every change.

See [docs/03-contributing/architecture.md](docs/03-contributing/architecture.md) for the design and phased plan.

**Status:** Phases 1 to 5 are complete (Phase 5: a terminal host, a local server and a browser page). The chat (a sidebar view with its own Activity Bar icon) streams replies with editor context, reads the project (including the editor's problems), lets you mention files with `@` and attach a workspace skill from `.agents/skills/` with `/` (or lets the assistant ask to load one, every load asked), asks questions, edits files and runs commands with the user's approval (opt-in auto-approve in the user's own settings), works in Code, Architect or Debug mode, condenses long conversations, saves conversations per workspace, can undo the newest reply's file changes, can hand research to a read-only sub-agent, and can use tools from the user's own MCP servers (every call asked). What each phase built: [phase 1](docs/05-history/phase-1-chat-agent-core.md), [phase 2](docs/05-history/phase-2-tools-and-editing.md), [phase 3](docs/05-history/phase-3-agentic.md), [phase 4](docs/05-history/phase-4-multi-agent-and-mcp.md), [phase 5](docs/05-history/phase-5-other-hosts.md). Latest release: see [Releases](https://github.com/techflowasia/mittr-coder/releases).

## Layout

| Path | Purpose |
|---|---|
| [apps/extension](apps/extension) | VS Code extension (published artifact) |
| [packages/protocol](packages/protocol) | Shared message/event types |
| [apps/webview-ui](apps/webview-ui) | React + Vite chat UI shown in the Mittr Code tab (built into the extension) |
| [packages/cli](packages/cli) | The `mittr` command: the same assistant in a terminal (interactive or one shot). macOS and Linux; not published yet |
| [packages/host](packages/host) | Host logic with no editor (chat controller, modes, checkpoints, history, mentions, skills, MCP host) plus Node adapters in `src/node`. Must not import `vscode` |
| [packages/core](packages/core) | Host-agnostic agent core (ports, provider interface, agent loop, tools). Must not import `vscode` |

## Installing the VS Code extension

### Editor versions and VS Code base compatibility

The latest published release, v0.13.0, declares `engines.vscode: ^1.107.0` and pins its development typings to `1.107.0`, the lowest inspected installed-editor API base. It uses one VSIX with an Activity Bar contribution rather than a newer static Secondary Side Bar contribution. An editor's product version can differ from its underlying VS Code API base; the base determines whether it meets this requirement. Installation compatibility is not runtime certification; see the [v0.12.0 acceptance record](docs/06-records/publish-extension-open-vsx.md#acceptance-of-the-staged-vsix-vs-code-11500--2026-12-11) for what was run.

The following records the latest product versions listed by official public sources checked on 2026-12-03. Eligibility is evaluated against the earlier v0.11.4 release's `^1.146.0`, not v0.11.6's `^1.107.0`. A VS Code base is included only when those sources directly establish it for that latest version; installed-app manifests and base statements for older releases are not substitutes. VS Code Insiders is a preview channel, not a stable release. Microsoft update queries target macOS Apple Silicon; availability can vary by platform and rollout. Antigravity/Devin release lists cover desktop platforms; local acceptance targets macOS Apple Silicon only. This is not a runtime support certification.

| Editor / tool | Product version (public release source) | VS Code base | Evidence for this base | Meets v0.11.4's version requirement? |
|---|---|---|---|---|
| VS Code | 1.149.0 (latest stable) | 1.149.0 | Official Microsoft update metadata for this version | Yes |
| VS Code Insiders | 1.150.0-insider (latest preview) | 1.150.0-insider | Official Microsoft update metadata for this version | Yes, by the Insiders API base |
| Antigravity IDE | 2.9.0 (latest listed in official release feed) | Not confirmed from official public sources for this version | Release feed lists the product version but does not state its base | Not confirmed |
| Devin Desktop | 3.16.11 (latest listed stable, 2026-12-02) | Not confirmed from official public sources for this version | Linked changelog states a base for an older release, not directly for 3.16.11 | Not confirmed |
| Windsurf (now Devin Desktop) | 3.16.11 (latest listed stable, 2026-12-02) | Not confirmed from official public sources for this version | Same current product as Devin Desktop; no separate latest-version base statement | Not confirmed |

**Public official sources — what readers can verify from links:**

- **VS Code / Insiders:** Microsoft's official [stable update metadata](https://update.code.visualstudio.com/api/update/darwin-arm64/stable/latest) and [Insiders update metadata](https://update.code.visualstudio.com/api/update/darwin-arm64/insider/latest) return `1.149.0` and `1.150.0-insider`, respectively. Insiders builds can change without changing the displayed version; the checked preview commit is `aaed1d59c26b612ed7495a34b0e154da910b0bcc`.
- **Antigravity IDE:** The [official releases page](https://antigravity.google/releases?tab=ide) uses this [IDE release feed](https://antigravity-ide-auto-updater-974169037036.us-central1.run.app/releases), which lists `2.9.0` first (execution ID `4671306730438656`). The [official changelog](https://antigravity.google/docs/changelog.md?tab=ide) now agrees: its IDE section labels `2.9.0` latest (2026-11-25), resolving the earlier `2.8.0` disagreement. Neither source declares the VS Code base of `2.9.0`.
- **Devin / Windsurf:** The [official Windsurf download FAQ](https://windsurf.com/download) confirms the rename to Devin Desktop. Its [official stable releases page](https://docs.devin.ai/desktop/releases) lists **3.16.11 (2026-12-02)** as newest. The [official changelog](https://windsurf.com/changelog) explicitly states **VS Code 1.141.2** for **3.12.32 (2026-11-08)**, not directly for `3.16.11`. The rename establishes a shared product lineage, not identical bases across historical builds or the Next/beta channel.

**Evidence limit:** The linked public sources do not directly establish a VS Code base for the latest Antigravity IDE or Devin/Windsurf version. Their engine eligibility is therefore left unconfirmed here, rather than inferred from an older changelog entry, absence of later base updates, or a manifest on the maintainer's machine. "Not confirmed" means insufficient public evidence, not a demonstrated installation failure.

Antigravity IDE is distinct from the separate Antigravity desktop app. Passing the version requirement does not prove registry availability, successful installation, activation, chat, or sign-in; those require separate tests. Installing a VSIX or publishing to Open VSX does not bypass the engine requirement. **The current release cannot yet be considered installable across all five editors.**

### Marketplace and Open VSX

In an editor configured for Visual Studio Code Marketplace, open Extensions, search for **Mittr Code**, and install `techflowasia.mittr-coder`, or run `code --install-extension techflowasia.mittr-coder`.

[Open VSX listing](https://open-vsx.org/extension/techflowasia/mittr-coder): **v0.13.0 is published** (2026-12-17) and its file is byte-identical to the GitHub Release VSIX (SHA-256 `0ae2c7328089e4bd28bf3ef12db65bb346e5efcab3659ae27853c29a5bcaa3bf`; downloaded from the registry and compared with `cmp`). Installing v0.13.0 from Open VSX with the editor's own command line (`--install-extension`, no version given) in a clean profile of Antigravity IDE 2.10.0 installed v0.13.0 from the gallery; the installed files match the Release VSIX apart from the editor-added `__metadata` (one run, macOS Apple Silicon; the Extensions view, sign-in and a chat message were not used in Antigravity for v0.13.0). v0.13.0 is also on the Visual Studio Marketplace (uploaded by the maintainer; the file served by the Marketplace is byte-identical to the GitHub Release VSIX), and `code --install-extension techflowasia.mittr-coder` in a clean VS Code 1.151.0 profile installed it. The v0.12.0 record follows: **v0.12.0 is published** (2026-12-11) and its file is byte-identical to the GitHub Release VSIX (SHA-256 `afa70c40d3b256f8e1fade562ffa2b5d06c5fa96c870618ef96cf7f5d2b1f042`; downloaded from the registry and compared with `cmp`). Installing v0.12.0 from Open VSX with the editor's own command line (`--install-extension`, no local file) in a clean profile of Antigravity IDE 2.10.0 succeeded; the installed files are byte-identical to the GitHub Release VSIX and the extension activated without a Mittr error (one run, macOS Apple Silicon; the Extensions view and a chat message were not used in that command-line run). A separate run installed v0.12.0 through the Extensions view of a clean Antigravity IDE 2.10.0 profile; the maintainer signed in, and a test prompt showed the approval card, a rejection that wrote nothing and an approval that wrote the file (details in the [Antigravity record](docs/06-records/publish-extension-open-vsx.md)). v0.12.0 is also on the Visual Studio Marketplace (uploaded by the maintainer; the file served by the Marketplace is byte-identical to the GitHub Release VSIX), and `code --install-extension techflowasia.mittr-coder@0.12.0` in a clean VS Code 1.150.0 profile installed it. The v0.11.7 record follows: **v0.11.7 is published** and its file is byte-identical to the GitHub Release VSIX (SHA-256 `ef978ff0016f42219c2b363a45a56720fa80f128268b0250a7b10c2f3eed666c`; downloaded from the registry and compared with `cmp`). Installing v0.11.7 from Open VSX through the Extensions view of a clean Antigravity IDE 2.10.0 profile succeeded on disk and in the editor's log (installed from the gallery, installed files byte-identical to the Release VSIX, activated, signed in; macOS Apple Silicon, one run). The maintainer reported that the Extensions view showed an install-success message and no error (not observed by the assistant; the exact wording was not recorded), and no chat message was sent in that run. For v0.11.6, the registry file was likewise byte-identical to its Release VSIX (SHA-256 `1262206dce2a1c7441f468606f9106d59ebbdf50cb443a3d48ebdb9c8ea2b3a7`), and it installed from Open VSX through the Extensions view of a clean Antigravity IDE 2.10.0 profile, activated, signed in and answered a chat message (macOS Apple Silicon, one run). Editors configured for Open VSX can find `techflowasia.mittr-coder` in Extensions and install it. Search results may briefly show an older version after a release; if so, search for `mittr-coder` or use the VSIX below. Do not assume every fork uses Open VSX or change registry settings automatically. The earlier Open VSX v0.11.5 file does not match its GitHub Release asset; prefer v0.11.7 or v0.11.6. Registry availability, engine eligibility, tested support and backend callback allowlisting are independent; see [Open VSX acceptance evidence](docs/06-records/publish-extension-open-vsx.md). Antigravity observations do not certify untested forks or Devin/Windsurf.

### Install the release VSIX

**v0.13.1** (engine `^1.107.0`, unchanged) is the latest release: [GitHub Release v0.13.1](https://github.com/techflowasia/mittr-coder/releases/tag/v0.13.1) (published 2026-12-30; also on [Open VSX](https://open-vsx.org/extension/techflowasia/mittr-coder), not yet on the Visual Studio Marketplace); install it from either registry or from the VSIX below. The v0.13.1 VSIX (SHA-256 `a60511df817d9913dcca465903aa0e0c8247ba397d725dba470a950a5b15a275`, downloaded from the Release and verified) was accepted on **Antigravity IDE, VS Code Stable and VS Code Insiders 1.152.0-insider**, locally on macOS Apple Silicon in isolated profiles: sign-in on the production Mittr server, a model reply, and the file-change approval gate. The v0.13.0 record follows: **v0.13.0** (engine `^1.107.0`, unchanged) was published on [GitHub Release v0.13.0](https://github.com/techflowasia/mittr-coder/releases/tag/v0.13.0), also on Open VSX and the Visual Studio Marketplace. The exact v0.13.0 VSIX (SHA-256 `0ae2c7328089e4bd28bf3ef12db65bb346e5efcab3659ae27853c29a5bcaa3bf`, byte-identical to the file attached to the Release and to the files served by both registries) was accepted on **VS Code 1.151.0 and VS Code Insiders 1.152.0-insider**, locally on macOS Apple Silicon in isolated profiles, one run each: the maintainer's sign-in on the production Mittr server, choosing a model, a model reply, and the file-change approval gate (a rejected file creation wrote nothing, an approved one wrote the exact content). In Insiders, Mittr starts only after the workspace is trusted, as before. Not tested for v0.13.0: Antigravity beyond the command-line registry install, Suggested next prompts, the **Open settings** gear, Settings edits, commands under the approval gate, auto-approve, a multi-turn conversation, Windows or Linux. That the backend receives the `X-Mittr-Client` header is not yet confirmed in its logs. Remote CI was not run. See the [v0.13.0 acceptance record](docs/06-records/publish-extension-open-vsx.md#v0130-merged-source-packaging-and-exact-artifact-acceptance--2026-12-17-candidate-no-tag-release-or-publication); the v0.12.0 results below do not carry over to v0.13.0.

**v0.12.0**, the previous release (engine `^1.107.0`), is tagged and released on GitHub: [GitHub Release v0.12.0](https://github.com/techflowasia/mittr-coder/releases/tag/v0.12.0). It is also published on Open VSX and the Visual Studio Marketplace; to install it, request version 0.12.0 from a registry (for example `code --install-extension techflowasia.mittr-coder@0.12.0`) or download `mittr-coder-0.12.0.vsix` from that release. Remote CI was not run. The public-source compatibility table above remains historical v0.11.4 guidance. See [release risks and accepted limitations](docs/04-release/releasing.md#recorded-owner-exception--acceptance-evidence-follow-up-2026-12-05). The exact v0.12.0 VSIX (SHA-256 `afa70c40d3b256f8e1fade562ffa2b5d06c5fa96c870618ef96cf7f5d2b1f042`, byte-identical to the file attached to the Release) was accepted on **VS Code 1.150.0 only**, locally on macOS Apple Silicon in an isolated profile: chat and Settings were checked by eye at about 200 and 320 pixels of sidebar width with no clipping or horizontal scrolling. It was later installed through the Extensions view of Antigravity IDE 2.10.0 (one run), where the maintainer's sign-in, a model reply and the file-change approval gate (reject and approve, one file creation each) worked; on VS Code Insiders 1.151.0-insider (one run, installed from the Marketplace by command line) sign-in and the same reject-and-approve file-creation check, also worked; the v0.11.7 acceptance on VS Code 1.149.0 and Insiders does not carry over, and the following were not tested: saving an edited setting, commands under the approval gate, auto-approve, a multi-turn conversation, Windows or Linux; see the [v0.12.0 acceptance record](docs/06-records/publish-extension-open-vsx.md#acceptance-of-the-staged-vsix-vs-code-11500--2026-12-11) and the [v0.11.7 acceptance record](docs/06-records/publish-extension-open-vsx.md#v0117-exact-artifact-acceptance--2026-12-11-local-build-three-editors-run) for exactly what was and was not checked.

Install the [v0.13.1 release](https://github.com/techflowasia/mittr-coder/releases/tag/v0.13.1) from a downloaded local VSIX file:

```sh
code --install-extension ./mittr-coder-0.13.1.vsix
```

Or download it from GitHub and install it:

```sh
curl -fL -o mittr-coder-0.13.1.vsix https://github.com/techflowasia/mittr-coder/releases/download/v0.13.1/mittr-coder-0.13.1.vsix
code --install-extension ./mittr-coder-0.13.1.vsix
```

For VS Code Insiders, download the same VSIX using either method above, then install it with:

```sh
code-insiders --install-extension ./mittr-coder-0.13.1.vsix
```

For an Antigravity IDE build that meets the downloaded package's engine requirement, install the VSIX via **Extensions** → `...` → **Install from VSIX...**, then reload the window (**Developer: Reload Window**). The earlier v0.11.4 release required `^1.146.0`, which the locally inspected API 1.107.0 did not meet (see the [earlier candidate evidence](docs/06-records/approval-recovery.md)). The v0.11.7 release VSIX declares `^1.107.0`; its approval gate passed local acceptance on Antigravity IDE 2.10.0 (see the acceptance record for what was not checked). Sign-in separately requires the exact editor callback URI in the Mittr server's `DESKTOP_REDIRECT_URIS`: the inspected build declares `antigravity-ide`, giving `antigravity-ide://techflowasia.mittr-coder/auth/callback`. Confirm the actual URI in **Output → Mittr Code** for your build rather than assuming the older `antigravity` scheme (see [docs/03-contributing/architecture.md](docs/03-contributing/architecture.md#10-request-for-the-mittr-team-sign-in-from-the-editor) and [docs/handover/001-antigravity-infra-action-plan.html](docs/handover/001-antigravity-infra-action-plan.html) for backend context).

Reload the editor after installation. Extensions are installed for the current user/profile rather than per project; VS Code has no npm-style global VSIX installation. See the [extension installation guide](apps/extension/README.md#installation) for requirements and the graphical installation option.

## Development

```sh
pnpm install
pnpm --filter @mittr/cli exec playwright-core install --no-shell chromium
pnpm run compile   # build libs and the webview UI, then type check, lint and bundle the extension
pnpm test          # build libs and the web page, then run all tests (the host logic runs under plain mocha; only the VS Code adapters need a VS Code instance)
```

Press `F5` (`Fn+F5` on macOS) to launch an Extension Development Host. See [CONTRIBUTING.md](CONTRIBUTING.md) for branches and checks, and [SECURITY.md](SECURITY.md) to report a vulnerability.

Build the installable package:

```sh
pnpm run package
cd apps/extension && npx @vscode/vsce package --no-dependencies
```

## Using the CLI

```sh
pnpm run build:libs && pnpm --filter @mittr/cli run build
export ANTHROPIC_API_KEY=...                  # keys come from the environment only
node packages/cli/dist/bin.js                 # an interactive session in the current folder
node packages/cli/dist/bin.js -p "explain this folder"   # one shot
```

Settings are read from `~/.config/mittr/config.json` (the CLI never writes it, and refuses a file that other users can write): `provider`, `model`, `anthropic.baseUrl`, `openaiCompatible.baseUrl`, `openaiCompatible.apiKeyEnv`, `maxSteps`, `contextWindow`, `history.enabled`, `autoApprove.*` and `mcp.servers`, with the same meaning as the extension's settings. A folder must be trusted (a first-run question; `--trust` for one run only) before auto-approve, MCP servers or saved history apply. Everything printed is cleaned of terminal escape sequences. Approvals are asked as `Approve? [y/N]` and anything but y or yes rejects. In one-shot mode with no terminal, anything that needs your approval is rejected; the answer is on standard output and everything else on standard error. Commands in a session: `/help /new /mode /model /add /drop /skill /undo /history /open /stop /quit` (`/add` takes part of a file name: one match is attached, several are listed and `/add 2` picks one; `/skill` lists the skills in `.agents/skills/` and `/skill NAME` attaches one to your next message, in a trusted folder only; `mittr -p` attaches no skill). Run `mittr --help` for the options.

`mittr serve [--port N]` starts a local server for the current folder (same settings, keys and folder trust as above) and prints one address on standard output, `http://127.0.0.1:PORT/#token=…`, until Ctrl-C. Security notes: it listens on this computer only and cannot be told otherwise; the token is in the address's fragment and is needed for every API call, so do not share or paste the address; requests with a foreign `Host` or `Origin` are refused; one session per server. Open that address in a browser to use the same chat as the editor's sidebar view (build it first with `pnpm run build:ui`, which also writes the page into `packages/server/web`; without it the address shows a notice page). The page reads the token from the address and removes it from the address bar at once, keeps it in memory only, and stores nothing but your unsent draft (for that tab). It has the `@` file picker but no attach-active-file or selection (no editor), and if the token is wrong or the server is locked it says so instead of retrying. The API (`GET /api/events`, `POST /api/message`) can also be driven with curl.

## Installing the CLI

The `mittr` CLI requires Node.js 22 or newer on macOS or Linux. On Windows, install and run it inside WSL (see [Windows](#windows)). It is not published to a registry.

1. Download the CLI tarball (`mittr-0.13.1.tgz`) from the [v0.13.1 release](https://github.com/techflowasia/mittr-coder/releases/tag/v0.13.1). Its SHA-256 is `9a1edba5b564aeea2b3b0279a5e566e41de2be08684e4351089ec9d29a90747b`; compare it with `shasum -a 256`. The CLI passed its packaged smoke check on Node 22 and 24 but was not exercised against a real model in this release's acceptance.
2. In a terminal, change to the folder containing the downloaded file and install it:

   ```sh
   npm install -g ./mittr-0.13.1.tgz
   mittr --version
   ```

Alternatively, install the tarball directly from the GitHub release URL:

```sh
npm install -g https://github.com/techflowasia/mittr-coder/releases/download/v0.13.1/mittr-0.13.1.tgz
mittr --version
```

After installation, configure a provider key and start the CLI in your project folder, for example:

   ```sh
   export ANTHROPIC_API_KEY=your-api-key
   mittr
   ```

Run `mittr --help` for options, or `mittr -p "explain this folder"` for a one-shot prompt. See [Using the CLI](#using-the-cli) for settings and other features.

The tarball includes the bundled command and web page, with no dependencies or install scripts. To build it from a checkout instead, run `pnpm run package:cli`, then install `packages/cli/mittr-<version>.tgz` with `npm install -g`. Its version matches the extension's version. CI installs and tests the tarball on Node 22 and Node 24 (`pnpm --filter @mittr/cli run smoke` does the same locally).

## Windows

`mittr` does not run natively on Windows: it refuses to start there, because shell commands, MCP servers, the file-permission checks and the settings folder are written for macOS and Linux. The Linux build is the supported route on a Windows machine:

- **The terminal command and `mittr serve` through WSL (Windows Subsystem for Linux).** Inside a WSL distribution (Node 22 or newer) it is an ordinary Linux install: `npm install -g ./mittr-<version>.tgz`. Keep your projects and `~/.config/mittr` inside the WSL file system rather than under `/mnt/c`: mounted Windows drives by default report every file as writable by everyone, which the settings-file check refuses, and file access there is slow. For `mittr serve`, open the printed address in a browser on Windows; WSL 2 normally forwards `localhost`, and if it does not, use the address from inside WSL.
- **The VS Code extension** runs on Windows without the command tool and MCP servers. Use VS Code's *WSL* remote window (the extension then runs on the Linux side) to get them.

This route is expected to work because it is the Linux build, but the project has no Windows or WSL machine and has not run it there. Native Windows support is not planned; it would be several changes (the settings folder and permission check, shell commands, MCP servers, signals, and Windows validation), see `docs/05-history/phase-5-other-hosts.md`.

## Checks

CI runs locally only; GitHub Actions is not used for CI, including manual dispatch. Run `pnpm install --frozen-lockfile` and `pnpm run ci:local` on macOS or Linux. The extension tests need a display; on headless Linux, use Xvfb (`xvfb-run --auto-servernum pnpm run ci:local`). Also run `node packages/cli/scripts/smoke.js` under Node 22 as well as Node 24. This checks builds, types, lint, tests, OpenSpec, and the CLI package. Record the tested commit, platform, Node version, results and any skipped checks in the PR before merge; absent GitHub checks are not a test result. Live tests need provider keys and stay opt-in (`MITTR_LIVE=1`, see `.env.example`).

Before `pnpm test` or `pnpm run ci:local`, install full Chromium once after dependency installation and again after a Playwright revision change:

```sh
pnpm --filter @mittr/cli exec playwright-core install --no-shell chromium
```

On Linux, add `--with-deps` before `chromium` if system libraries are missing and you are authorized to install them. If using `PLAYWRIGHT_BROWSERS_PATH`, export the same directory for setup and testing. With the matching revision cached, browser tests need only loopback access: they use a fresh profile against `mittr serve` with a fake provider. They never download browsers or fall back to system Chrome.

For a missing revision, rerun installation. For launch errors or early disconnects, check permissions and libraries, then inspect `DEBUG=pw:browser` locally. Compare each launch PID with its exit code and signal; do not post raw logs. Direct local tests allow `MITTR_SKIP_BROWSER=1` with a visible notice. CI and `ci:local` refuse it.

The browser suites run Chromium with Playwright's default, which is without its sandbox. A launch with the sandbox enabled (`chromiumSandbox: true`) was observed to fail on Ubuntu 24.04.5 under its default AppArmor settings, with "Chromium sandboxing failed!" on Node 22.24.0 and 24.24.0, and "No usable sandbox!" in Chromium's log, which was examined on Node 24 only. This comes from that machine's setting, which its owner controls; it is not a defect in the browser suites, and these instructions do not ask you to change it. It was observed on one host, as a normal user; no other distribution or kernel was tested. The "Ubuntu 23.10+" in Chromium's own message is its wording and was not tested. Details: [the verification record](docs/06-records/linux-x86-64-offline-and-sandbox-8a1d1bb.md).

## Spec-driven workflow (OpenSpec)

Features are planned and tracked with [OpenSpec](https://github.com/Fission-AI/OpenSpec) (`npm install -g @fission-ai/openspec@latest`, Node 22.12+). Project constraints are in [openspec/config.yaml](openspec/config.yaml).

In Claude Code: `/openspec-explore` → `/openspec-propose <idea>` → `/openspec-apply-change` → `/openspec-archive-change`. Each change lives in `openspec/changes/<name>/`; archived changes update `openspec/specs/`.

Extension usage, safety model, settings, and installation: [apps/extension/README.md](apps/extension/README.md). Design and phases: [docs/03-contributing/architecture.md](docs/03-contributing/architecture.md). Release history: [apps/extension/CHANGELOG.md](apps/extension/CHANGELOG.md).
