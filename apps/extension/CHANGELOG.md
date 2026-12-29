# Change Log

All notable changes to the "mittr-coder" extension will be documented in this file.

The format is based on [Keep a Changelog](http://keepachangelog.com/).

## [Unreleased]

### Added

- **Explain Selection** and **Fix Selection** in a "Mittr Code" submenu of the editor's right-click menu and in the Command Palette, shown only while text is selected. They open the chat with the selection pinned and an editable prompt in the message box, and never send. Fix also attaches the errors and warnings the editor reports on the selected lines, with the same limits as `get_diagnostics`. Excluded files are refused with the reason. An action changes nothing while a reply runs, while a request waits for an answer, or while the message box has text.

### Documentation

- The **Chromium sandbox** documentation now explains that automated browser tests run without the sandbox by default. On one Ubuntu 24.04.5 LTS host with default AppArmor settings, Chromium failed to launch when the sandbox was enabled. Everyday use of Mittr Coder is unaffected, and no system security changes are required.
- The `X-Mittr-Client` check is recorded as client-verified by maintainer decision: the header is sent and production accepts the requests, but its arrival in backend logs was not checked (`docs/verification/x-mittr-client-backend-check.md`).

## [0.13.1] - 2026-12-30

### Added

- **Suggested next prompts request logging**: each suggestion request writes the fixed line `Suggested next prompts request started.` to the Mittr Code Output channel when a request is dispatched. Only fixed diagnostic messages are forwarded; no user message, reply, suggestion text, model name, API key or credential is logged, and logging failures are isolated so they never affect the chat.

### Acceptance limitations

- Acceptance results recorded for 0.13.0 apply only to that exact artifact. 0.13.1 is a different artifact and is not certified by them until its own exact-artifact acceptance record exists; see `docs/verification/publish-extension-open-vsx.md`.
- The manual Output UI verification for the suggestion request log was performed by the repository owner on 2026-12-29 (22:55 +07) as a verbal confirmation without an attached screenshot or copied log line (see issue #245).

## [0.13.0] - 2026-12-17

### Added

- Optional **Suggested next prompts** in the editor chat. Enable in Settings → Behavior (off by default). Up to three buttons fill an editable draft and never send it. Each eligible completed reply uses an extra request to the same provider and model, with only the latest message and reply. Typing, navigation and model changes discard stale suggestions.
- Requests the editor sends directly to the Mittr server (sign-in exchange and refresh, the model catalog and chat completions, including retries, conversation condensing and sub-agents) carry an `X-Mittr-Client: mittr-coder/<version>` header taken from the installed extension. It identifies the client only; it is not a credential and carries no account data. Browser sign-in pages and other providers are unchanged. These direct requests no longer follow HTTP redirects.

### Fixed

- The gear on the **Open settings** button (shown when a model name or base URL is missing) is drawn at 16×16 like the other button icons, instead of larger. Every icon in the chat now carries the shared icon style, so icons inside buttons keep a 16×16 size and do not shrink.

### Acceptance limitations

- Acceptance results recorded for 0.12.0 apply only to that exact artifact. 0.13.0 is a different artifact and is not certified by them until its own exact-artifact acceptance record exists; see `docs/verification/publish-extension-open-vsx.md`.
- That the Mittr backend receives the `X-Mittr-Client` header has not been confirmed in its logs; the check is documented in `docs/verification/x-mittr-client-backend-check.md` and its status is pending.
- Automated extension tests ran on macOS Apple Silicon. Linux was checked only in Docker (ARM64 native and x86_64 emulated); Windows and native Linux x86_64 were not tested. The CLI web page browser tests still fail occasionally for an unknown cause; a failure now prints a diagnostic report.
- The earlier accepted limitations (independent confirmation of the production callback policy, expanded security evidence and a formal replacement-build disposition) still apply. No complete Antigravity or exhaustive security certification is claimed.

## [0.12.0] - 2026-12-11

### Added

- A **Settings page** in the chat. A gear button in the top bar, next to History, shows it in place of the conversation; pressing it again, `Esc`, History or New chat closes it. Settings are grouped as Account, Model, Permissions, Behavior and Advanced, with a search box, a shortcut to each group and one line of help per setting. Changes apply at once and are written to your own (user-level) settings only. Raising risk (turning on automatic edits or file creation, adding or changing a pre-approved command, setting a base URL, changing the Mittr server) asks for confirmation in an editor dialog owned by the extension, not by the page. Permission, model and base URL changes are refused while a reply is running. MCP servers are listed with a **Manage** button that opens the setting in the editor. The terminal and browser hosts do not show the button.

### Changed

- The chat is usable at the narrowest sidebar the editor allows (about 170 pixels). The top bar, the message box controls (Mode, Provider, Model and Send) and the Settings page now wrap onto the next line instead of overlapping, being cut off or scrolling sideways.

### Acceptance limitations

- Acceptance results recorded for 0.11.7 apply only to that exact artifact. 0.12.0 is a different artifact and is not certified by them until its own exact-artifact acceptance record exists; see `docs/verification/publish-extension-open-vsx.md`. The Settings page and the narrow-sidebar layout were checked by eye at the narrowest sidebar in one editor (the Extension Development Host) and by automated tests; they were not checked in Antigravity or Insiders, and 200 and 320 pixel widths were not checked by eye in the editor.
- The earlier accepted limitations (independent confirmation of the production callback policy, expanded security evidence and a formal replacement-build disposition) still apply. No complete Antigravity or exhaustive security certification is claimed.

## [0.11.7] - 2026-12-11

### Changed

- The chat now opens by itself every time the editor starts, reloads or the extension activates, instead of waiting for a click on the Activity Bar icon. It is revealed where the editor keeps the view: it is not moved and no second chat is created. If the reveal fails it is reported and tried again only on the next activation.
- When the editor reveals the chat while an approval is waiting, keyboard focus goes back to **Reject**, the safe default. This only moves focus: it does not answer the request, run an action or change the conversation. The message box takes focus only when it first appears enabled, not whenever approval state changes. A new UI-only `focus_chat` message carries this from the extension to the chat page.
- The Activity Bar icon is now the Mittr logo mark (the "mj" shape, without the wordmark) as one single-color SVG that follows the theme's icon color, instead of the old speech bubble. The Extensions-list icon is unchanged.

### Acceptance limitations

- Acceptance results recorded for 0.11.6 apply only to that exact artifact. 0.11.7 is a different artifact and is not certified by them until its own exact-artifact acceptance record exists; see `docs/verification/publish-extension-open-vsx.md`. The new Activity Bar icon was checked in one editor (VS Code 1.150.0, dark and light themes) and not yet in Antigravity or Insiders.
- The earlier accepted limitations (independent confirmation of the production callback policy, expanded security evidence and a formal replacement-build disposition) still apply. No complete Antigravity or exhaustive security certification is claimed.

## [0.11.6] - 2026-12-10

### Fixed

- Approval recovery no longer rejects `edit_file` proposals that the editing tools accept. It now uses the editing tools' own size limits instead of duplicated per-field caps; the overall journal bound and the approval requirement are unchanged.

### Changed

- Documentation shipped with the extension (README, changelog) now reflects the current acceptance status. The 0.11.5 build published to Open VSX carried earlier wording that described acceptance as incomplete; the code in 0.11.5 and 0.11.6 differs only by the recovery fix above.
- The automated editor-undo test no longer depends on which view has focus. Test-only; production code is unaffected.

### Acceptance limitations

- Acceptance results recorded for 0.11.4 and 0.11.5 apply only to those exact artifacts. 0.11.6 is a different artifact and is not certified by them until its own exact-artifact acceptance record exists; see `docs/verification/publish-extension-open-vsx.md`.
- Independent confirmation of the production callback policy, expanded security evidence and a formal replacement-build disposition remain accepted unverified limitations. No complete Antigravity or exhaustive security certification is claimed.

## [0.11.5] - 2026-12-05

### Changed

- Use the audited VS Code API 1.107.0 baseline and an Activity Bar chat contribution, preserving saved layouts. Keep approval and secret-storage boundaries unchanged.
- Prepare explicit local release and Open VSX procedures with pinned development-only tooling, exact-artifact verification and no automatic tag-triggered publication. Open VSX availability remains pending verification.
- Isolate automated editor test profiles, extension directories and writable workspaces.

### Acceptance limitations

- Project owner revised tasks 5.6/5.7 to functional acceptance: normal sign-in/catalog/model operation and separate Stable/Insiders installation, activation/chat and explicitly approved harmless action. Independent production policy confirmation, expanded security evidence, formal replacement-build disposition and supplementary audits remain accepted unverified limitations, not completion gates. Task checkboxes await evidence reconciliation; the criteria change is not a test PASS or publication permission. See `docs/verification/publish-extension-open-vsx.md` for the current decision, historical waiver and detailed risks.
- Reconciliation under the revised criteria completed tasks 5.6/5.7 as functional PASS for the recorded 0.11.4 candidate only; the preceding awaiting-reconciliation statement describes the criteria-change checkpoint. Successful runtime/sign-in observations do not transfer automatically to a newly packaged 0.11.5 artifact. Exact merged-source packaging and release-artifact acceptance remain required before publication; no complete Antigravity or exhaustive security certification is claimed.

## [0.11.4] - 2026-12-01

### Changed

- Action buttons in the chat panel now include icons from Microsoft's vscode-codicons (send, debug-stop, check, close, history, add, copy, discard, trash, arrow-left, sign-in, sign-out, settings-gear, key, play, debug-pause, circle-slash). Icon + text for primary buttons, icon-only for small buttons. All icons use `currentColor` and follow the editor theme.

## [0.11.3] - 2026-11-30

The extension now publishes under the `techflowasia` publisher.

### Changed

- The extension id is now `techflowasia.mittr-coder` (it was `techflow.mittr-coder`). VS Code treats it as a different extension, so it does not update an earlier install: uninstall `techflow.mittr-coder` after installing this one.
- The sign-in return address is now `<editor scheme>://techflowasia.mittr-coder/auth/callback`. The Mittr server must allow it in `DESKTOP_REDIRECT_URIS`, or sign-in fails with `400 desktop_redirect_not_allowed`.

## [0.11.2] - 2026-11-30

The extension is now ready for a public listing.

### Added

- The extension is released under the MIT license. The license text is included in the package (`LICENSE.txt`), and the manifest declares it.
- The extension's listing now has links to report a problem and to the project page, and search keywords.

### Changed

- The Installation section of the README starts with installing from the Visual Studio Code Marketplace (search for "Mittr Code" or install `techflow.mittr-coder`). Installing from a `.vsix` file stays for other editors and for a specific version.

## [0.11.1] - 2026-11-30

A new look for the extension in the Extensions list.

### Changed

- The extension icon is now the Mittr logo (the mark with the "mittr" wordmark), shown in the Extensions list and on the extension's details page. The icon in the Activity Bar is unchanged: it stays a single-color shape that follows your theme.

## [0.11.0] - 2026-11-30

The chat picks up where you left off.

### Added

- **The latest chat comes back.** After you reload the window or sign in to Mittr, the chat view opens the conversation you worked on most recently in that workspace instead of an empty chat. This needs saving of conversations to be on (`mittrCoder.history.enabled`) and the workspace to be trusted.
- If the saved conversation cannot be read, the next most recent one is opened; with nothing saved the chat starts empty, and nothing is written to disk just to look for history.
- Signing in keeps what you are working on: the open conversation is saved first, and it stays open if it is already the latest, if it could not be saved, or if nothing else can be restored. A **New chat** or a conversation you open from the history while this happens is never replaced.
- An ordinary session refresh (for example another window signing in or out) never swaps the conversation you have open.

### Changed

- The `mittr` command and `mittr serve` are unchanged: each run still starts with an empty conversation, so a one-shot `mittr -p` never sends an earlier conversation to the model. Open an earlier one on purpose with `/history` and `/open`.

## [0.10.2] - 2026-11-29

Open chats now follow Mittr session changes across editor windows.

### Fixed

- An open chat now updates sign-in status, account name, model catalog and selected model after another editor window signs in, signs out or refreshes the session, without requiring a reload.
- Catalog refresh races cannot restore stale account data or overwrite a newer session or explicit model selection; token material remains out of panel messages and webview state.

## [0.10.1] - 2026-11-24

A smoother Mittr model setup when you reopen the chat.

### Fixed

- Mittr is now the default provider for new VS Code settings; an explicitly configured provider is preserved.
- The Mittr model catalog is reconciled on chat reload and after sign-in. Stale catalog responses and session changes no longer leave an unavailable model selected or overwrite a newer session.
- Extension integration tests are more reliable on slower CI runners.

## [0.10.0] - 2026-11-23

Sign in with a Mittr account (editor only).

### Added

- **Sign in with Mittr.** A new `mittr` provider: run **Mittr Code: Sign In**, finish in the browser, pick a model from the list your Mittr server offers. **Mittr Code: Sign Out** ends it. The sign-in uses PKCE, is kept in the editor's secret storage, and is renewed before it expires; windows share it and do not sign each other out.
- `mittrCoder.mittr.environment` (`prod`, `dev`, `local`; user settings only, never an address). A sign-in belongs to one environment.
- The extension now has a `publisher` (`techflow`), so its id is `techflow.mittr-coder` and the return address is `vscode://techflow.mittr-coder/auth/callback`. The extension starts when the editor opens that address.
- The model list now loads when you choose `mittr` or open the tab with a sign-in already stored (for example after a reload), not only right after signing in.
- Plain messages for a refused account, a reached usage limit and an expired sign-in. A reply cut off at the model's length limit now ends with a notice instead of silently stopping (OpenAI-compatible servers and Mittr; Anthropic is unchanged).

### Safety

- The sign-in token is sent only to the chosen Mittr server and never to Anthropic or an OpenAI-compatible server. A workspace cannot change which server is used.

### Known limits

- The server must list the return address for each editor (see `docs/architecture.md`, section 10) or sign-in fails. The terminal and `mittr serve` do not support this provider.
- Checked by automated tests with fake servers and a VS Code test instance. A real sign-in against the dev server was checked by hand: sign-in works and the models load. **Not checked yet:** two windows renewing at once on real files.

## [0.9.0] - 2026-11-21

Skills: the assistant can now use the workspace's shared skills, either one you choose or one it asks to load.

### Added

- **Attach a skill with `/`.** Type `/` as the first character of the message box and pick a skill from the workspace's `.agents/skills/` folder. Its `SKILL.md` goes with that one message as labelled text from the workspace, which the assistant may follow. One skill per message, up to 30,000 characters. In the terminal, use `/skill` (list) and `/skill NAME`; the browser page has the same picker.
- **The assistant can ask to load a skill itself.** When a skill fits the task, the assistant can ask to load it, and **every load asks you first**: the card shows the skill's name, its one-line description from the skill file, and where the text would go. There is no auto-approve and no "always allow" for it. The assistant is told the skill names only, never their descriptions. It works in Code, Architect and Debug mode, not for sub-agents. In one-shot `mittr -p` the request is refused, because nobody can approve it.
- Twelve OpenSpec workflow skills under `.agents/skills/` in this repository (`.claude/skills/` links to them). They are repository files and are not part of the vsix.

### Safety

- **A skill never approves anything.** Every edit, command, secret-file read and further skill load that a skill leads to asks you as usual, and your auto-approve settings are unchanged.
- Skills are read only from `.agents/skills/` and only in a trusted workspace. The host checks the name against its own list and the real path of the file; a link that leaves the workspace is refused.

### Known limits

- Files next to `SKILL.md` and the `allowed-tools` field are not supported (ignored).
- Checked by automated tests only: a fake model that always calls the tool, the real terminal command, and a headless Chrome. **Not checked:** a real model deciding by itself when to load a skill, and the load card inside a real VS Code window.
- Skill folders are linked on macOS and Linux; checking out the links on Windows was not tried.

## [0.8.0] - 2026-11-18

The chat moves to the Secondary Side Bar, beside other AI chats such as Claude Code.

### Changed

- **Mittr Code lives in the Secondary Side Bar.** Its icon is no longer in the Activity Bar. Open the chat from the Secondary Side Bar on the right, or run **Mittr Code: Open Chat** (shows the bar if it is hidden). You can still drag the view to the Primary Side Bar. Needs VS Code 1.146 or newer (as before).

## [0.7.0] - 2026-11-18

The chat moves from an editor tab to a sidebar view with its own icon in the Activity Bar.
### Changed

- **The chat is a sidebar view, not an editor tab.** After installing, click the new **Mittr Code** icon in the Activity Bar, or run **Mittr Code: Open Chat** (same name as before; it now opens the sidebar and puts the cursor in the chat). The button in the editor title bar is gone. To get more room, drag the Mittr Code view to the Secondary Side Bar on the right.
- **Closing the sidebar no longer cancels a reply that is running.** The sidebar is only hidden; the conversation, a running reply, your draft and any request that is waiting for you are kept, and the page keeps its scroll position. Use **Stop** or **New chat** to end a reply. Closing the window still ends the conversation.
- **A request that waits for you shows as a number on the icon** (a badge), and the notification that offers to show the chat appears when the sidebar is not visible. The tab-title count is gone.
- The chat now fits a narrow sidebar (320 pixels and wider): the model box no longer pushes the page sideways. This also helps the browser page on a narrow screen.

### Added

- An Activity Bar icon and an icon for the Extensions list.
- Windows: `mittr` does not run natively on Windows, but the README now says how to use it through WSL (the Linux build), and what native support would need.
- The browser page is now tested in a real headless Chrome as part of the repository's checks (not part of the vsix).

### Known limits

- The new sidebar was checked by automated tests (a real VS Code test instance for opening, hiding and showing it, and Chrome for the narrow layout); how the icon and the badge look, restoring after a window reload and dragging the view to the Secondary Side Bar were not checked by the maintainers' tests.
- Below about 320 pixels (for example 240) the Send button can stick out past the edge.
- `mittr` and the browser page: unchanged limits from 0.6.0 (macOS and Linux, Node 22 or newer, not published, checked in Chrome only).

## [0.6.0] - 2026-11-17

Follow-ups to Phase 5: the terminal command can now be installed from one file, the terminal and the browser page can find files by name, the browser page is checked in a real browser, and one editor bug is fixed.
### Fixed

- **A message, mode change or undo sent right after a reply finished could be silently dropped.** The chat reported "idle" a moment before it accepted input (while the finished reply's conversation was still being saved), so a fast client could lose a message. Now idle means ready. A person typing could not normally hit the gap; this mostly affects the browser page and scripts.

### Added

- **`mittr` as one installable file (not in the vsix).** `mittr-0.6.0.tgz` installs with `npm install -g ./mittr-0.6.0.tgz` and needs Node 22 or newer on macOS or Linux. It holds the command and the web page, has no dependencies and no install scripts, and is not published anywhere; it is attached to the GitHub release next to the extension.
- **Find a file by part of its name (terminal and browser).** In the terminal, `/add math` lists the matching files, numbered, and `/add 2` attaches one (an exact path or a single match is attached at once). In the browser page the `@` picker now works too. The search honors `.gitignore`, never offers secret-looking files, and stays inside the folder. The editor's own `@` picker is unchanged.
- **Checks on every change.** A GitHub Actions workflow runs the type-check, lint, all test suites, the web build, the OpenSpec validation, and installs and runs the packed command on Node 22 and 24. The web page is now also tested in a headless Chrome (it loads under its real content policy, the token leaves the address, a reply streams, an edit is made only after Approve is clicked, the picker, the refusal pages, draft-only storage, light and dark).

### Known limits

- The terminal and the browser page support macOS and Linux only, are not published to any registry, and the page was checked in Chrome only (not Firefox or Safari). A plain reload of the browser page asks you to open the address `mittr serve` printed again, because the token is removed from the address and kept only in memory.
- No inline `@` completion in the terminal (`/add` is the way); no attach-active-file or selection in the browser.

## [0.5.0] - 2026-11-17

Phase 5 (other hosts): the same assistant now also runs in a terminal and in a browser tab. The editor extension itself behaves as before; the new hosts are built from the repository and are not part of this package.
### Added

- **`mittr` command (from the repository, not in the vsix).** An interactive terminal session and one-shot mode (`mittr -p "prompt"`) with the same assistant, modes, approvals, undo, history and MCP servers. Settings come from a read-only `~/.config/mittr/config.json`, API keys only from the environment, and a folder must be trusted before auto-approve, MCP servers or saved history apply. Everything printed is cleaned of terminal escape sequences.
- **`mittr serve` (from the repository, not in the vsix).** A local server for one session with the chat page in a browser. It listens on this computer only, prints one address with a per-start token in its fragment, checks the token, `Host`, `Origin` and fetch metadata on every request, and has no CORS. Do not share the address while it runs.

### Changed

- The editor's host logic moved into an internal package shared with the new hosts; the extension's behavior and settings are unchanged (its 39 host tests pass unchanged).

### Known limits

- The terminal and the browser page support macOS and Linux only, are not published, and have no installer. One session per server, no TLS or remote access. The browser page has no attach-file or `@` completion and was not tested in a real browser.

## [0.4.0] - 2026-11-16

Phase 4 (multi-agent and MCP): undo, sub-agents, and MCP servers. The Mastra runtime was left out on purpose.
### Added

- **MCP client.** List MCP servers in your user settings (`mittrCoder.mcp.servers`) and the assistant can use their tools in Code mode. Servers are local programs started when a Code turn needs them, in a trusted workspace only (macOS and Linux), with a minimal environment plus only the variables you name in `inheritEnv`. Every call asks you first and shows the server, the tool and the exact arguments; there is no auto-approve for MCP calls. Results are data, never instructions. A server is third-party software that runs with your permissions: list only servers you trust. Supports stdio servers that speak MCP revision 2025-11-25 or earlier; remote servers, OAuth, Windows and the newest revision are not supported yet. Undo does not reverse what an MCP tool did.
- **Sub-agents.** The assistant can hand a research task to a read-only sub-agent (the `delegate` tool) that works in its own conversation with only the read tools and returns a short summary, keeping your main conversation small. It cannot edit, run commands, ask you, or delegate again; it has 10 steps and at most 5 are allowed per message. Its tool calls appear as indented cards under the delegation, a secret-file read it needs still asks you (marked as a sub-agent's, never auto-approved), and Stop ends it. Each delegation costs extra provider requests.
- **Undo the assistant's changes.** After a reply that changed files, a bar lists them and offers **Undo**: edited files get their earlier text back and files the assistant created are deleted. A file you changed afterwards is never overwritten (it is left alone and named; the rest is still undone). It works newest reply first, between replies only; open files are restored through the editor so you can redo; the assistant is told what was undone. Commands are not undone. Changes are kept in memory only (the last 10 replies) and are gone after New chat, opening a conversation, or closing the tab.

### Known limits

- Undo works on the newest reply only, is kept in memory (the last 10 replies) and is lost after New chat, opening a conversation, or closing the tab; commands and MCP tools are not undone.
- Every sub-agent costs up to 10 extra provider requests and nothing tracks tokens (at most 5 per message); a sub-agent can only read.
- MCP: local (stdio) servers only, macOS and Linux only, protocol revision 2025-11-25 or earlier (not the newest); a server is third-party code that runs with your permissions, so list only servers you trust. A server's `command` must be a real program found on the editor's `PATH` (an absolute path or `npx`).

## [0.3.0] - 2026-11-16

Phase 3 (agentic): history was in 0.2.0; this release adds modes, `@file` mentions, diagnostics and context condensing.

### Added

- **Modes.** A picker next to the provider and model chooses Code (every tool, as before), Architect (read and plan only: no edit or command tools) or Debug (read and run commands with approval, no edits). The limit is enforced by the extension: tools a mode does not allow are not offered, so a call to one fails without asking and without running, and auto-approve cannot widen it. The mode changes only between replies, returns to Code on New chat, and is saved with the conversation (older conversations open in Code).
- **`@file` mentions.** Type `@` in the message box to pick a workspace file; it becomes a chip and its content goes with that message as labelled reference data. Only a chosen file is attached, at most 5 per message, sharing the 20,000-character limit with the active file; secret-looking files, binary files, and files outside the workspace are never offered or attached, and the host checks every file again when the message is sent.
- **`get_diagnostics`.** The assistant can read the errors and warnings the editor reports, for one file or the whole workspace, as a read tool with no approval (at most 50, errors first; files that may contain secrets are left out).
- Context condensing: before every request the assistant estimates the size of the conversation and, when it passes 75% of the context window you set (`mittrCoder.contextWindow`, default 100,000 tokens), shortens old tool results and, if needed, asks the model for a summary of the earlier turns (one extra request). A notice tells you what was done every time, the chat keeps every message, and a conversation that cannot fit ends with a plain "too long" message instead of a request that is certain to fail. Saved conversations hold the condensed history.

### Known limits

- The size estimate behind condensing is rough, so a provider can still reject a very long request; a summary can lose detail, so keep important instructions in recent messages.
- The `@` picker lists at most 2,000 files (cached for 5 seconds); an empty `get_diagnostics` result does not prove the code is correct.
- Debug mode can run commands (each one needs your approval); a command that runs project code can do anything your account can.
- Custom modes and a default-mode setting do not exist yet.

## [0.2.0] - 2026-11-16

Phase 2 (tools and editing) and the first part of Phase 3 (conversation history). Details of the safety model are in the README.

### Added

- **Tools.** The assistant can look at your project with `read_file`, `list_files` and `search_files` (the first workspace folder; unsaved editor text is read, `.gitignore` is honored, paths outside the workspace are refused). Each use shows as a card in the chat. `mittrCoder.maxSteps` (default 25) limits how many requests it makes for one message while it uses tools.
- **Approvals.** A file that may contain secrets (`.env*`, keys, certificates) is read only if you approve that exact read; the card names the provider and host the text would go to. Approval cards have Reject first and selected, the message box is off while one waits, the tab title shows a count and a notification appears when the tab is behind. `ask_user` lets the assistant ask you a question with suggested answers.
- **Edits.** `edit_file` (one exact search/replace) and `write_file` (new files only). Every change is shown as an exact diff and needs your approval each time; a change that cannot apply fails without asking; nothing is written if the file changed after the diff was shown; files open in an editor are changed through the editor so undo works. Secret-looking files and paths outside the workspace cannot be changed.
- **Commands.** `run_command` (macOS and Linux). Each command is shown in full and needs your approval every time. Commands run in the workspace folder with no input and without your API keys in their environment, are stopped after 60 seconds by default (up to 300) and by Stop (with everything they started), and commands that could hide what they do are refused. The assistant sees the exit code and the end of the output; the card does not show the output.
- **Auto-approve (off by default).** `mittrCoder.autoApprove.editFile`, `mittrCoder.autoApprove.createFile`, and `mittrCoder.autoApprove.commands` (exact whole-command matches, simple entries only), in your own user settings only. A workspace cannot turn it on, it does nothing in an untrusted workspace, it never covers reading secret-looking files, and it stops after 20 automatic approvals for one message. A bar shows when it is on, with **Ask me every time**, and cards approved this way say "Approved automatically".
- **History.** Conversations are saved per workspace in the editor's own storage and listed under a new **History** button (open, delete, delete all). Keys and the content of secret-looking files are never saved, every saved tool result is cut to 4,000 characters, at most 50 conversations are kept, and saving can be turned off with `mittrCoder.history.enabled`.
- Opt-in live tests (`MITTR_LIVE=1`) for tools, approvals, edits, commands, auto-approve, and the exit scenario of Phase 2 (the assistant finds and fixes a bug so a failing test passes).

### Fixed

- New chat while a reply is running now waits for the reply to end before it clears, so the old reply can no longer reappear in the new conversation's history.

### Known limits

- With edits and a command that runs project code (such as `npm test`) both approved in advance, the assistant can edit code and run it with no one looking; only a sandbox would prevent that.
- A command you approve can read any file you can, and its output goes to the provider.
- Commands that need credentials from your environment (an ssh agent, a registry token) fail; commands are not available on Windows.
- Saved conversations can still hold secrets that you or a command printed (within the 4,000-character cut); use **Delete all**, or turn history off.

## [0.1.1]

### Fixed

- Anthropic base URL that already ends in `/v1` no longer produces `/v1/v1/messages` (HTTP 404).

## [0.1.0]

### Added

- Mittr Code chat tab (React webview) with streaming replies, Stop, model switching, and editor context chips.
- Anthropic and OpenAI-compatible providers; API keys kept in VS Code secret storage.

### Added

- `Mittr Coder: Hello` command that asks for a name and shows a greeting.
- Extension tests covering activation and the hello command.
