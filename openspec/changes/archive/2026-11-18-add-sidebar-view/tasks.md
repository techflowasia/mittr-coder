## 1. The icons and the manifest

- [x] 1.1 Draw `media/mittr.svg` (24x24, `currentColor` only, no script) and make `media/icon.png` (128x128) from the same mark with headless Chrome; tests that both exist, the SVG has no hard-coded color or script, the PNG is 128x128, and the `.vsix` contains both (check by packaging and listing it)
- [x] 1.2 Manifest: the Activity Bar container with the icon, the `webview` view, the `icon` field, and removal of the editor-title menu; manifest tests for each (the container, the view type and name, the command still contributed with the same id and title, no editor-title entry)

## 2. The view

- [x] 2.1 Replace `ChatPanel` with `ChatViewProvider` as designed: one controller created at first use behind a forwarding port, views attached and detached, the page retained while hidden, the same HTML and message handling, refresh on visibility and on the editor events; the command focuses the view; unit tests of the forwarding port (messages go to the attached view, are dropped with none, and a new view gets the current state on `ready`)
- [x] 2.2 The waiting signal: the badge helper (count, tooltip, cleared at zero) and the notification rule (only when waiting starts and the view is not visible, with a Show action that focuses the chat) in place of the title helper; update `attention.test.ts` accordingly
- [x] 2.3 Extension-host tests: running the command shows the view and resolves it once; running it twice creates no second chat; hiding the sidebar and showing it again keeps the same controller (a test hook counts controllers created); the extension still activates and the other commands still work; every existing extension test that does not concern the tab passes unchanged

## 3. The narrow layout

- [x] 3.1 Browser tests at 320 px and 400 px (and the wide width still passing): no sideways scrolling in the empty chat, with a long streamed reply and a long unbroken word, with an approval card holding a wide diff, with the picker open, and with the history list; run them first to see what overflows
- [x] 3.2 Fix the layout CSS for what 3.1 finds (the top bar, the footer controls, cards, diffs, lists, the centered maximum width) and verify 3.1 passes at both widths; `apps/webview-ui` component and style tests pass unchanged; mutation check: a deliberately wide element makes the narrow test fail (what 3.1 found: at 320px the model-name input in the footer stuck out by 28px; fixed with `min-width: 0` on the input and `flex-wrap` on the row. 400px already fit. Below the required 320px, at 240px the Send button still sticks out; that was tried briefly and left out of scope. The mutation check, a forced 420px minimum width on `.app`, made all six narrow tests fail.)

## 4. Docs and checks

- [x] 4.1 Update the README (Quick start: click the Mittr Code icon or run Open Chat; the view can be dragged to the Secondary Side Bar) and `apps/extension/README.md`, `docs/architecture.md` (the view, the forwarding port, the badge, the icons, the narrow layout) and `docs/phase-1-chat-agent-core.md` where it speaks of the tab; the changelog entry is written at release time
- [x] 4.2 Run `pnpm run check-types`, `pnpm run lint` and `pnpm test` from the repo root in a fresh clone with every generated folder removed and verify all pass; `openspec validate add-sidebar-view --strict` and `openspec validate --strict --all`; verify the CI run on the pull request is green (fresh clone with no generated folders: all five suites pass; CI run 44214822364 green: https://github.com/techflowasia/mittr-coder/actions/runs/44214822364)
- [x] 4.3 Package the `.vsix` and check its contents and size; install it in the local VS Code and verify with the `code` command that the extension lists with the new version, and state in the pull request what only the owner can see in the editor (the icon, the badge, restore after reload, dragging to the Secondary Side Bar)
