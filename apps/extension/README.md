# Mittr Coder

Mittr Assistant for Developer — a VS Code extension. A chat opened from the Mittr Code Activity Bar icon where an AI assistant (your own Anthropic or OpenAI-compatible provider) can read your project, edit files, and run commands **with your approval**. The shared VS Code API baseline is `1.107.0`; you can move the view to the Secondary Side Bar using your editor's layout controls.

> Early development (version 0.x). It works end to end, but the settings and behavior may still change between releases. Read [Safety and approvals](#safety-and-approvals) before you turn on auto-approve.

## Quick start

1. Run **Mittr Code: Sign In** and sign in with your Mittr account.
2. The chat opens by itself each time the editor starts or reloads. If you closed it, click the **Mittr Code** Activity Bar icon or run **Mittr Code: Open Chat**, choose a model and ask a question. Existing editor layout choices may place the view elsewhere, and the chat opens where the editor keeps it.

Mittr is the default VS Code provider when none is explicitly configured; existing explicit provider settings are preserved. To keep using Anthropic, set `mittrCoder.provider` to `anthropic` in VS Code settings, run **Mittr Code: Set API Key**, and select your model. For Mittr details see [Sign in with Mittr](#sign-in-with-mittr).

For a local server such as Ollama, choose **OpenAI-compatible**, set `mittrCoder.openaiCompatible.baseUrl` (for example `http://localhost:11434/v1`) and a model name; no key is needed for localhost.

## What it can do

- **Suggested next prompts** — enable **Settings → Behavior → Suggested next prompts** (`mittrCoder.suggestions.enabled`, off by default, user-level only). After an eligible completed reply, up to three buttons above the message box suggest what to ask next. Clicking fills an editable draft; you decide when to send it. Each eligible reply uses one extra request to your configured provider and model (including Mittr account allowance), sending only your latest message (up to 2,000 characters) and latest reply (up to 6,000). No tools or attached file context are included in that request. Suggestions disappear when you type, navigate or change model; failures stay silent. Cancelled, short, truncated and secret-file-reading turns are skipped. Extension only.

- **Chat** — streaming replies with markdown and code blocks, a Stop button, New chat, and a provider/model picker. Your conversation keeps its context when you switch provider or model.
- **See your code** — the active file and your current selection are offered as chips above the message box; remove a chip to leave it out. `.env*`, key and certificate files, files outside the workspace, and binary files are never attached. Attached content is capped at 20,000 characters per message.
- **Explain or fix a selection** — select code, right-click, and choose **Mittr Code → Explain Selection** or **Fix Selection** (also in the Command Palette while text is selected). The chat opens with the selection pinned as a chip and a short prompt in the message box, which you can edit. **Nothing is sent until you send it.** The pinned chip keeps the lines as they were when you chose the action, even if you change the file or select something else; it replaces the file and selection chips until you send, remove it, or start a new chat. **Fix** also attaches the errors and warnings the editor reports on those lines (with the same limits as `get_diagnostics`: at most 50, errors first). The same rules as other attached context apply: excluded files are refused with the reason, and everything shares the 20,000-character limit. An action changes nothing while a reply is running, while the assistant is waiting for your answer, or while the message box already has your text; the editor says why. It never approves anything or changes the mode, provider or model.
- **Mention files with `@`** — type `@` in the message box and a picker lists workspace files (up to 8, best match first; arrows and Enter or Tab to choose, Escape to close). A chosen file becomes a chip above the message box (with a remove button) and its content goes with that one message as labelled reference data. Only a file you choose attaches: text you type that merely looks like a mention, an email address for instance, is just text. Up to 5 files per message, sharing the 20,000-character limit with the active file (what does not fit is cut and the chip says so); files that may contain secrets, binary files, and files outside the workspace are never offered or attached.
- **Attach a skill with `/`** — type `/` as the first character of the message box and a picker lists the skills in the workspace's `.agents/skills/` folder (name and a one-line description; arrows and Enter or Tab to choose, Escape to close). A chosen skill becomes a chip above the message box (with a remove button) and the text of its `SKILL.md` goes with that one message as labelled text from the workspace, which the assistant may follow. One skill per message, up to 30,000 characters (what does not fit is cut and the chip says so). Only a skill you choose attaches: typing `/name` by hand attaches nothing, and the picker does not open for a path such as `/etc/hosts`. **A skill never approves anything:** every edit, command and secret-file read it leads to asks you as usual, and your auto-approve settings are unchanged. Skills are offered only in a trusted workspace, and only from `.agents/skills/` (not from `.claude/skills/` or a user-level folder). **The assistant can also ask to load a skill itself**, when one fits the task. **Every such load asks you first**, showing the skill's name, its one-line description from the skill file, and where the text would go; there is no auto-approve for it and no "always allow", and approving covers that one call. The assistant is told the skill names only, never their descriptions, and a skill it loads still cannot approve anything. It works in every mode but not for sub-agents. Not supported yet: files next to `SKILL.md`, and `allowed-tools` (ignored).
- **Modes** — pick **Code**, **Architect** or **Debug** next to the provider and model. Code can use every tool (edits and commands still need your approval). Architect can only read and plan: it has no edit or command tools at all. Debug can read and run commands, with your approval, but cannot edit files. The limit is enforced by the extension, not just asked of the model, and your auto-approve settings never widen it. You can change the mode between replies, not during one; New chat returns to Code, and a saved conversation remembers its mode.
- **MCP servers** — list MCP servers in your user settings (`mittrCoder.mcp.servers`, for example `{ "docs": { "command": "/usr/local/bin/docs-mcp", "args": ["--stdio"], "inheritEnv": ["DOCS_TOKEN"] } }`) and the assistant can use their tools in **Code** mode. **A server is third-party software that runs on your computer with your permissions and can do anything you can; list only servers you trust.** Servers start when a Code turn needs them, in a trusted workspace only (macOS and Linux), with a minimal environment plus only the variables you name in `inheritEnv` (put no secret in the setting itself). The chat tells you which servers connected and how many tools they offer. **Every call asks you first**, showing the server, the tool, and the exact arguments; there is no auto-approve for them. What a server returns is treated as data, never as an instruction. MCP tools are not offered in Architect or Debug mode or to sub-agents, and Undo does not reverse what an MCP tool did. Supported: local (stdio) servers that speak MCP revision 2025-11-25 or earlier. Not supported yet: remote (HTTP) servers, OAuth, Windows, and servers that speak only the newest revision.
- **Sub-agents** — for a task that needs reading many files, the assistant can hand it to a sub-agent with the `delegate` tool. The sub-agent works in its own conversation with only the read tools (`read_file`, `list_files`, `search_files`, `get_diagnostics`): it cannot edit, run commands, ask you questions, or start another sub-agent. It has 10 steps, at most 5 are allowed per message, and only a short summary comes back, so your main conversation stays small. You see its work: each tool call it makes appears indented under the delegation card. If it needs a file that may contain secrets, you are asked as usual (the card says a sub-agent is asking) and auto-approve never covers it; Stop ends it. Every delegation costs extra requests to your provider.
- **Undo the assistant's changes** — after a reply that changed files, a bar lists the files and what **Undo** will do for each (put the old text back, or delete a file the assistant created). It works on the newest reply first and only between replies. A file you changed after the assistant's edit is never overwritten: it is left alone and named, and the other files are still undone. Open files are restored through the editor, so you can redo. The assistant is told what was undone with your next message. Not undone: commands the assistant ran (the bar says so), and folders it created. Changes are remembered in memory only (the last 10 replies), so Undo is gone after New chat, opening a saved conversation, or closing the window.
- **Read your project** — `read_file`, `list_files`, and `search_files` over the first workspace folder (plus `get_diagnostics`, below), including unsaved text from open editors. Files ignored by `.gitignore` are left out of listings and searches, and nothing outside the workspace can be read. Each use appears as a small card ("Read src/app.ts") that shows what it did and whether it worked, never the file's text.
- **Read the editor's problems** — `get_diagnostics` returns the errors and warnings the editor and its language extensions report, for one file or the whole workspace (unsaved changes included, at most 50, errors first), so the assistant can find real problems instead of guessing. An empty result does not prove the code is correct: a language extension may not be running. Files that may contain secrets are left out, and the card shows that the tool ran, not what it found.
- **Edit files** — `edit_file` replaces one exact piece of text in an existing file; `write_file` creates a new file. You see the exact change as a diff first.
- **Run commands** — `run_command` runs one shell command in the workspace folder (macOS and Linux). You see the exact command first.
- **Ask you questions** — the assistant can ask a question in the chat (with suggested answers). You can answer, pick a suggestion, or decline. Your answer is sent to the model, so do not type secrets; the assistant is told never to ask for them.
- **Remember conversations** — conversations are saved per workspace and can be opened again from **History**.
- **Long conversations** — before every request the assistant estimates how big the conversation is. When it passes 75% of the context window you set in `mittrCoder.contextWindow` (default 100,000 tokens; set it to match your model), it first shortens old tool results (file contents, command output), then, if that is not enough, asks the model for a summary of the earlier turns (one extra request, shown in the notice). You are told every time; everything stays on screen, but the model no longer sees the removed text. If it still cannot fit, the turn ends with a message saying the conversation is too long, so you can start a new chat or raise the setting. The estimate is rough, and a summary can lose detail, so keep important instructions in recent messages.
- **Step limit** — while it uses tools, the assistant stops after `mittrCoder.maxSteps` requests (default 25) for one message and tells you; send a message to continue. Stop ends it at once.

Other commands: **Mittr Code: Explain Selection** and **Mittr Code: Fix Selection** (above), **Mittr Code: Sign In**, **Mittr Code: Sign Out**, **Mittr Code: Clear API Key**, and **Mittr Coder: Hello** (prompts for your name and greets you; a sample command).

## Sign in with Mittr

Instead of an API key you can sign in with your Mittr account and use the models your Mittr server offers.

1. Use the default `mittr` provider, or select **Mittr** in the chat if another provider is configured.
2. Run **Mittr Code: Sign In** (or press **Sign in** in the chat). Your browser opens the Mittr sign-in page; when you finish, it sends you back to the editor.
3. Pick a model from the list in the chat. The list comes from your Mittr server and shows what your account may use.

Run **Mittr Code: Sign Out** (or press **Sign out**) to end it. You are asked to sign in again when the sign-in expires or the server stops accepting it.

- **Which server.** `mittrCoder.mittr.environment` is `prod` (default), `dev` or `local` (`http://localhost:3000`). It takes only these names, never an address, and only your own user settings count, never a workspace. A sign-in belongs to one environment: after you change the setting, sign in again.
- **What leaves your machine.** Your messages and the files and results the assistant uses go to the Mittr server you chose, and from there to the model it routes to (which may be a model run by Mittr or by a vendor). The sign-in token goes only to that server, never to the other providers, and it is kept in the editor's secret storage, not in settings or saved conversations. Nothing is sent to the chat page itself except your display name.
- **Several windows.** They share one sign-in. When one window renews it the others use the new one and no window signs you out.
- **Messages you may see.** Your account may not be allowed to use the assistant, the usage limit may be reached, or a reply may be cut off because the model hit its length limit; each is shown as a plain message, and a cut-off reply is a notice, not an error.
- **Editor only.** The terminal (`mittr`) and `mittr serve` do not support this provider; they say sign-in is available in the editor only.
- **For administrators.** The Mittr server must allow this extension's exact return address for each editor scheme in `DESKTOP_REDIRECT_URIS`, or sign-in fails with `400 desktop_redirect_not_allowed`. Examples are `vscode://techflowasia.mittr-coder/auth/callback` for VS Code and `antigravity-ide://techflowasia.mittr-coder/auth/callback` for the inspected Antigravity IDE 2.9.0 build. Confirm the actual URI in **Output → Mittr Code** for each build; do not assume the older `antigravity` scheme applies. This is separate from installation compatibility. See section 10 of [docs/architecture.md](../../docs/03-contributing/architecture.md) and [docs/handover/001-antigravity-infra-action-plan.html](../../docs/handover/001-antigravity-infra-action-plan.html) for backend context.

## Safety and approvals

Nothing that changes your files or runs on your computer happens without your say-so, unless you turn on auto-approve yourself.

| The assistant wants to | You see | Notes |
|---|---|---|
| Read a file that may contain secrets (`.env*`, keys, certificates) | The path, and the provider and host the text would be sent to | Never approved in advance, not even by auto-approve |
| Edit a file | The exact diff (removed lines `-`, added lines `+`, with a few lines around them; a long change is cut and says by how much) | If the text to replace is not in the file, or matches more than once, the call fails and you are not asked. If the file changes after you were shown the diff, nothing is written. A file open in an editor is changed in that editor, so Ctrl/Cmd+Z undoes it and your unsaved text is kept. Files that may contain secrets and paths outside the workspace cannot be changed |
| Create a file | The path and the text, shown as a new file | Never replaces an existing file |
| Run a command | The exact command as plain text and in full, the folder, the time limit, that it runs on your computer with your permissions, and where its output is sent | See below |

Every approval card has **Reject** first and selected by default, and the message box is off while a card waits. There is no "remember this" button on a card. The card shows what the program worked out, never the assistant's own description of what it will do.

**Commands in detail.** A command with empty text, more than 2,000 characters, or characters that could hide what it does (control, invisible, or text-direction characters) is refused without asking. The command gets no input, so it cannot wait for you. It runs with only a few harmless environment variables (`PATH`, `HOME`, `USER`, `LANG`, and similar), so your API keys and tokens are not visible to it; commands that need credentials from your environment (an ssh agent, a registry token) will fail. It is stopped after 60 seconds unless the assistant asks for up to 300, and Stop ends it and everything it started. The assistant gets the exit code and the last 30,000 characters of output; the card shows how the command ended, not its output. Not offered on Windows yet.

### Auto-approve (off by default)

To ask less, you can approve some kinds of call in advance, in your **own user settings** only:

- `mittrCoder.autoApprove.editFile` — edits to existing files.
- `mittrCoder.autoApprove.createFile` — new files.
- `mittrCoder.autoApprove.commands` — a list of commands, each matched against the **whole** command exactly. An entry may only be one line of letters, digits, spaces and `_ . / : = @ % + , -`; anything else is ignored, so `npm test` never approves `npm test; rm -rf ~`.

Limits: a workspace cannot turn these on (they are read only from your user settings); nothing is approved in advance in a workspace you have not trusted; reading a secret-looking file is never approved in advance; and at most 20 calls are approved this way for one message (then the next asks). While any is on, a bar above the message box says so, a card approved this way says "Approved automatically", and **Ask me every time** turns it off for the chat at once (**Resume** turns it back on).

**Read this before you turn it on:** you do not see an automatic edit before it happens, and if you also approve a command that runs project code (such as `npm test`), the assistant can edit code and run it with no one looking.

## History and privacy

The **History** button next to New chat lists the saved conversations of this workspace (title, time, number of messages). You can open one and carry on, delete one, or delete all (it asks twice).

- **What is saved:** conversations are saved in the editor's own storage for the workspace (outside your project, never in the repository) after every reply, when you press New chat, and when the window closes.
- **What is left out:** API keys are never saved. The content of a secret-looking file you approved the assistant reading is not saved (a note takes its place). Every saved tool result is cut to 4,000 characters.
- **Limits:** at most 50 conversations per workspace (the oldest goes first); a very long conversation keeps its newest turns.
- **When nothing is saved:** no folder is open, the workspace is not trusted, or `mittrCoder.history.enabled` is off. Turning it off deletes nothing; **Delete all** does.
- **Opening one:** it continues with the same history as before and in the mode it was saved in, and the provider and model stay what you have chosen now.

**Privacy.** Saved conversations are text on your disk: what you typed, what the assistant said, and the start of each tool result (a command's output within 4,000 characters, a file you attached or the assistant read). Secrets that you or a command put in that text are not removed, so use **Delete all** (or turn history off) in a workspace where that matters. Files you mention with `@` and the problems `get_diagnostics` returns (their messages can quote code) go to the provider too. What the assistant reads with a tool, like an attached file, is sent to the provider you configured (Anthropic, or your OpenAI-compatible server), and so is any file you approve it to read, any answer you give it, and the output of any command you approve (a command can read any file you can, so read the command before you approve it). Do not point it at a workspace whose contents you may not send there.

## Requirements

- VS Code API 1.107.0 or newer (v0.13.0 declares `engines.vscode: ^1.107.0`). The earlier v0.11.4 release required 1.146.0 or newer.
- An API key for Anthropic, or an OpenAI-compatible server (a local one needs no key), or a Mittr account.
- macOS or Linux to run commands (the rest works anywhere VS Code does).

## Installation

### Editor versions and VS Code base compatibility

The latest published release, v0.13.0, declares `engines.vscode: ^1.107.0`, pins `@types/vscode` to `1.107.0`, and contributes its view through the Activity Bar. Saved editor layouts remain authoritative. The exact v0.13.0 VSIX was accepted on VS Code 1.151.0 and Insiders 1.152.0-insider (see the [v0.13.0 acceptance record](../../docs/06-records/publish-extension-open-vsx.md#v0130-merged-source-packaging-and-exact-artifact-acceptance--2026-12-17-candidate-no-tag-release-or-publication)); the exact v0.12.0 VSIX was accepted on VS Code 1.150.0 (see the [v0.12.0 acceptance record](../../docs/06-records/publish-extension-open-vsx.md#acceptance-of-the-staged-vsix-vs-code-11500--2026-12-11)); the earlier exact-artifact acceptance on Antigravity is for v0.11.7 ([v0.11.7 acceptance record](../../docs/06-records/publish-extension-open-vsx.md#v0117-exact-artifact-acceptance--2026-12-11-local-build-three-editors-run)), which does not carry over; the earlier [candidate lifecycle evidence](../../docs/06-records/approval-recovery.md) covers the 0.11.4 recovery candidate, including Antigravity API 1.107.0. These observations are not blanket IDE certification.

An editor's product version can differ from its underlying VS Code API base; the base determines whether it meets a package's requirement. The public-source table below is a dated snapshot evaluated against the earlier v0.11.4 release; it has not been re-evaluated for v0.11.6.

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

### Installation methods

From the Visual Studio Code Marketplace: open the Extensions view, search for **Mittr Code**, and choose **Install**; or run:

```sh
code --install-extension techflowasia.mittr-coder
```

[Open VSX listing](https://open-vsx.org/extension/techflowasia/mittr-coder): **v0.13.1 is published** (2026-12-30) and its file is byte-identical to the GitHub Release VSIX (SHA-256 `a60511df817d9913dcca465903aa0e0c8247ba397d725dba470a950a5b15a275`; downloaded from the registry and compared). No installation from the Open VSX registry into an editor has been performed for v0.13.1. The v0.13.0 record follows: **v0.13.0 is published** (2026-12-17) and its file is byte-identical to the GitHub Release VSIX (SHA-256 `0ae2c7328089e4bd28bf3ef12db65bb346e5efcab3659ae27853c29a5bcaa3bf`; downloaded from the registry and compared with `cmp`). Installing v0.13.0 from Open VSX with the editor's own command line (`--install-extension`, no version given) in a clean profile of Antigravity IDE 2.10.0 installed v0.13.0 from the gallery; the installed files match the Release VSIX apart from the editor-added `__metadata` (one run, macOS Apple Silicon; the Extensions view, sign-in and a chat message were not used in Antigravity for v0.13.0). v0.13.0 is also on the Visual Studio Marketplace (uploaded by the maintainer; the file served by the Marketplace is byte-identical to the GitHub Release VSIX), and `code --install-extension techflowasia.mittr-coder` in a clean VS Code 1.151.0 profile installed it. The v0.12.0 record follows: **v0.12.0 is published** (2026-12-11) and its file is byte-identical to the GitHub Release VSIX (SHA-256 `afa70c40d3b256f8e1fade562ffa2b5d06c5fa96c870618ef96cf7f5d2b1f042`; downloaded from the registry and compared with `cmp`). Installing v0.12.0 from Open VSX with the editor's own command line (`--install-extension`, no local file) in a clean profile of Antigravity IDE 2.10.0 succeeded; the installed files are byte-identical to the GitHub Release VSIX and the extension activated without a Mittr error (one run, macOS Apple Silicon; the Extensions view and a chat message were not used in that command-line run). A separate run installed v0.12.0 through the Extensions view of a clean Antigravity IDE 2.10.0 profile; the maintainer signed in, and a test prompt showed the approval card, a rejection that wrote nothing and an approval that wrote the file (details in the [Antigravity record](../../docs/06-records/publish-extension-open-vsx.md)). v0.12.0 is also on the Visual Studio Marketplace (uploaded by the maintainer; the file served by the Marketplace is byte-identical to the GitHub Release VSIX), and `code --install-extension techflowasia.mittr-coder@0.12.0` in a clean VS Code 1.150.0 profile installed it. The v0.11.7 record follows: **v0.11.7 is published** and its file is byte-identical to the GitHub Release VSIX (SHA-256 `ef978ff0016f42219c2b363a45a56720fa80f128268b0250a7b10c2f3eed666c`; downloaded from the registry and compared with `cmp`). Installing v0.11.7 from Open VSX through the Extensions view of a clean Antigravity IDE 2.10.0 profile succeeded on disk and in the editor's log (installed from the gallery, installed files byte-identical to the Release VSIX, activated, signed in; macOS Apple Silicon, one run). The maintainer reported that the Extensions view showed an install-success message and no error (not observed by the assistant; the exact wording was not recorded), and no chat message was sent in that run. For v0.11.6, the registry file was likewise byte-identical to its Release VSIX (SHA-256 `1262206dce2a1c7441f468606f9106d59ebbdf50cb443a3d48ebdb9c8ea2b3a7`), and it installed from Open VSX through the Extensions view of a clean Antigravity IDE 2.10.0 profile, activated, signed in and answered a chat message (macOS Apple Silicon, one run). Editors configured for Open VSX can find `techflowasia.mittr-coder` in Extensions and install it. Search results may briefly show an older version after a release; if so, search for `mittr-coder` or use the VSIX below. Do not assume every fork uses Open VSX or change registry settings automatically. The earlier Open VSX v0.11.5 file does not match its GitHub Release asset; prefer v0.11.7 or v0.11.6. Registry availability, engine eligibility, tested support and backend callback allowlisting are independent; see [Open VSX acceptance evidence](../../docs/06-records/publish-extension-open-vsx.md). Antigravity observations do not certify untested forks or Devin/Windsurf.

Editors that do not use that Marketplace, and users needing a specific version, can install from a release `.vsix` file.

**v0.13.1** (engine `^1.107.0`, unchanged) is the latest release: [GitHub Release v0.13.1](https://github.com/techflowasia/mittr-coder/releases/tag/v0.13.1) (published 2026-12-30; also on [Open VSX](https://open-vsx.org/extension/techflowasia/mittr-coder), not yet on the Visual Studio Marketplace); install it from either registry or from the VSIX below. The v0.13.1 VSIX (SHA-256 `a60511df817d9913dcca465903aa0e0c8247ba397d725dba470a950a5b15a275`, downloaded from the Release and verified) was accepted on **Antigravity IDE, VS Code Stable and VS Code Insiders 1.152.0-insider**, locally on macOS Apple Silicon in isolated profiles: sign-in on the production Mittr server, a model reply, and the file-change approval gate. The v0.13.0 record follows: **v0.13.0** (engine `^1.107.0`) was published on [GitHub Release v0.13.0](https://github.com/techflowasia/mittr-coder/releases/tag/v0.13.0), also on Open VSX and the Visual Studio Marketplace. The exact v0.13.0 VSIX (SHA-256 `0ae2c7328089e4bd28bf3ef12db65bb346e5efcab3659ae27853c29a5bcaa3bf`, byte-identical to the file attached to the Release and to the files served by both registries) was accepted on **VS Code 1.151.0 and VS Code Insiders 1.152.0-insider**, locally on macOS Apple Silicon in isolated profiles, one run each: the maintainer's sign-in on the production Mittr server, choosing a model, a model reply, and the file-change approval gate (a rejected file creation wrote nothing, an approved one wrote the exact content). In Insiders, Mittr starts only after the workspace is trusted, as before. Not tested for v0.13.0: Antigravity beyond the command-line registry install, Suggested next prompts, the **Open settings** gear, Settings edits, commands under the approval gate, auto-approve, a multi-turn conversation, Windows or Linux. That the backend receives the `X-Mittr-Client` header is not yet confirmed in its logs. Remote CI was not run. See the [v0.13.0 acceptance record](../../docs/06-records/publish-extension-open-vsx.md#v0130-merged-source-packaging-and-exact-artifact-acceptance--2026-12-17-candidate-no-tag-release-or-publication); the v0.12.0 results below do not carry over to v0.13.0.

**v0.12.0**, the previous release (engine `^1.107.0`), is tagged and released on GitHub: [GitHub Release v0.12.0](https://github.com/techflowasia/mittr-coder/releases/tag/v0.12.0). It is also published on Open VSX and the Visual Studio Marketplace; to install it, request version 0.12.0 from a registry (for example `code --install-extension techflowasia.mittr-coder@0.12.0`) or download `mittr-coder-0.12.0.vsix` from that release. The public-source table above remains historical v0.11.4 guidance. See [release risks and accepted limitations](../../docs/04-release/releasing.md#recorded-owner-exception--acceptance-evidence-follow-up-2026-12-05). The exact v0.12.0 VSIX (SHA-256 `afa70c40d3b256f8e1fade562ffa2b5d06c5fa96c870618ef96cf7f5d2b1f042`, byte-identical to the file attached to the Release) was accepted on **VS Code 1.150.0 only**, locally on macOS Apple Silicon in an isolated profile; it was later installed through the Extensions view of Antigravity IDE 2.10.0, where sign-in (done by the maintainer), a model reply and the file-change approval gate (reject and approve) worked in one run. The same sign-in and reject-and-approve file-creation check also worked in one run on VS Code Insiders 1.151.0-insider (installed from the Marketplace by command line). Saving an edited setting, command approvals, auto-approve and multi-turn conversations were not tested. See the [v0.12.0 acceptance record](../../docs/06-records/publish-extension-open-vsx.md#acceptance-of-the-staged-vsix-vs-code-11500--2026-12-11). The v0.11.7 acceptance on Antigravity IDE 2.10.0, VS Code 1.149.0 and VS Code Insiders 1.151.0-insider (Windows and Linux were not tested; see the [v0.11.7 record](../../docs/06-records/publish-extension-open-vsx.md#v0117-exact-artifact-acceptance--2026-12-11-local-build-three-editors-run)) does not carry over to v0.12.0.

Download `mittr-coder-0.13.1.vsix` from the [v0.13.1 release](https://github.com/techflowasia/mittr-coder/releases/tag/v0.13.1), then run from the download folder:

```sh
code --install-extension ./mittr-coder-0.13.1.vsix
```

Alternatively, download the file directly from the GitHub release URL and install it:

```sh
curl -fL -o mittr-coder-0.13.1.vsix https://github.com/techflowasia/mittr-coder/releases/download/v0.13.1/mittr-coder-0.13.1.vsix
code --install-extension ./mittr-coder-0.13.1.vsix
```

For VS Code Insiders, download the same VSIX using either method above, then install it with:

```sh
code-insiders --install-extension ./mittr-coder-0.13.1.vsix
```

You can also install a downloaded file in an editor that meets that package's engine requirement via Extensions → `...` → **Install from VSIX...**. The earlier v0.11.4 release required `^1.146.0`, which the locally inspected Antigravity API 1.107.0 did not meet. The **v0.11.7 release VSIX** declares `^1.107.0` and passed the exact-artifact acceptance above on Antigravity IDE 2.10.0 (v0.12.0 declares the same range; it was installed and its file-change approval gate exercised on Antigravity IDE 2.10.0 in one run, see the acceptance record); satisfying the engine range alone is not certification of other builds. This does not establish the base of every Antigravity 2.9.0 build or alter the historical public-source table. Reload the window (**Developer: Reload Window**) after installation. VS Code installs extensions for the current user/profile, not per project; there is no npm-style global VSIX installation. For remote development, install the extension in the appropriate remote environment. Mittr sign-in separately requires the exact editor callback URI to be allowlisted on the backend (see [Sign in with Mittr](#sign-in-with-mittr)).

For other versions, see [Releases](https://github.com/techflowasia/mittr-coder/releases). If a release has no attached file, build it from the tag (see Development).

## Extension Settings

| Setting | Default | Purpose |
|---|---|---|
| `mittrCoder.provider` | `mittr` | `anthropic`, `openai-compatible` or `mittr` (sign in with your Mittr account) |
| `mittrCoder.mittr.environment` | `prod` | Which Mittr server to sign in to: `prod`, `dev` or `local` (user settings only; see Sign in with Mittr) |
| `mittrCoder.model` | `claude-sonnet-5-5` | Model name sent to the provider |
| `mittrCoder.anthropic.baseUrl` | empty | Override the Anthropic API address (HTTPS, or HTTP for localhost) |
| `mittrCoder.openaiCompatible.baseUrl` | empty | Address of an OpenAI-compatible server, including `/v1` |
| `mittrCoder.mcp.servers` | `{}` | MCP servers to start as local programs (user settings only; see MCP servers above) |
| `mittrCoder.contextWindow` | `100000` | The context window of your model, in tokens (a whole number of at least 4000); the conversation is condensed when it passes 75% of it |
| `mittrCoder.maxSteps` | `25` | Most requests the assistant may make for one message while it uses tools (a whole number of at least 1) |
| `mittrCoder.history.enabled` | `true` | Save conversations per workspace (see History and privacy) |
| `mittrCoder.autoApprove.editFile` | `false` | Approve edits to existing files in advance (user settings only) |
| `mittrCoder.autoApprove.createFile` | `false` | Approve new files in advance (user settings only) |
| `mittrCoder.autoApprove.commands` | `[]` | Exact commands that run without a question (user settings only) |

## Development

```sh
pnpm install
pnpm run compile   # from the repo root: build libs and the webview UI, then type check, lint and bundle
pnpm test          # run the extension tests in a VS Code test instance (the logic tests are in packages/host and run under plain mocha)
```

Press `F5` (`Fn+F5` on macOS) to launch an Extension Development Host.

To build the installable package (from the repo root, then the extension folder):

```sh
pnpm run package
cd apps/extension && npx @vscode/vsce package --no-dependencies
```

Opt-in live tests against a real provider: copy `.env.example` to `.env`, then `set -a; source .env; set +a; cd packages/host && MITTR_LIVE=1 pnpm test`. `MITTR_PROVIDER` selects `anthropic` or `openai-compatible`. The extension itself never reads `.env`.

## Feedback

Found a problem? Open an issue at [github.com/techflowasia/mittr-coder/issues](https://github.com/techflowasia/mittr-coder/issues).

## Release Notes

See [CHANGELOG.md](CHANGELOG.md) and the [Releases](https://github.com/techflowasia/mittr-coder/releases) page.

## License

[MIT](LICENSE)
