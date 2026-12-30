# Installing the extension

Current release: v0.13.1. Compatibility and the per-version install history are in [install-history.md](../06-records/install-history.md).

## Requirements

- VS Code API 1.107.0 or newer (`engines.vscode: ^1.107.0`, unchanged in v0.13.1). The earlier v0.11.4 release required 1.146.0 or newer.
- An API key for Anthropic, or an OpenAI-compatible server (a local one needs no key), or a Mittr account.
- macOS or Linux to run commands (the rest works anywhere VS Code does).

### Installation methods

From the Visual Studio Code Marketplace: open the Extensions view, search for **Mittr Code**, and choose **Install**; or run:

```sh
code --install-extension techflowasia.mittr-coder
```

Editors that do not use that Marketplace, and users needing a specific version, can install from a release `.vsix` file.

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

For an Antigravity IDE build that meets the downloaded package's engine requirement, install the VSIX via **Extensions** → `...` → **Install from VSIX...**, then reload the window (**Developer: Reload Window**). The earlier v0.11.4 release required `^1.146.0`, which the locally inspected API 1.107.0 did not meet (see the [earlier candidate evidence](../06-records/approval-recovery.md)). The v0.11.7 release VSIX declares `^1.107.0`; its approval gate passed local acceptance on Antigravity IDE 2.10.0 (see the acceptance record for what was not checked). Sign-in separately requires the exact editor callback URI in the Mittr server's `DESKTOP_REDIRECT_URIS`: the inspected build declares `antigravity-ide`, giving `antigravity-ide://techflowasia.mittr-coder/auth/callback`. Confirm the actual URI in **Output → Mittr Code** for your build rather than assuming the older `antigravity` scheme (see [docs/03-contributing/architecture.md](../03-contributing/architecture.md#10-request-for-the-mittr-team-sign-in-from-the-editor) and [docs/handover/001-antigravity-infra-action-plan.html](../handover/001-antigravity-infra-action-plan.html) for backend context).

Reload the editor after installation. Extensions are installed for the current user/profile rather than per project; VS Code has no npm-style global VSIX installation. See the [extension installation guide](../../apps/extension/README.md#installation) for requirements and the graphical installation option.

You can also install a downloaded file in an editor that meets that package's engine requirement via Extensions → `...` → **Install from VSIX...**. The earlier v0.11.4 release required `^1.146.0`, which the locally inspected Antigravity API 1.107.0 did not meet. The **v0.11.7 release VSIX** declares `^1.107.0` and passed the exact-artifact acceptance above on Antigravity IDE 2.10.0 (v0.12.0 declares the same range; it was installed and its file-change approval gate exercised on Antigravity IDE 2.10.0 in one run, see the acceptance record); satisfying the engine range alone is not certification of other builds. This does not establish the base of every Antigravity 2.9.0 build or alter the historical public-source table. Reload the window (**Developer: Reload Window**) after installation. VS Code installs extensions for the current user/profile, not per project; there is no npm-style global VSIX installation. For remote development, install the extension in the appropriate remote environment. Mittr sign-in separately requires the exact editor callback URI to be allowlisted on the backend (see [Sign in with Mittr](#sign-in-with-mittr)).

For other versions, see [Releases](https://github.com/techflowasia/mittr-coder/releases). If a release has no attached file, build it from the tag (see Development).
