## Context

See proposal.md - Why. Facts checked when this was written: `apps/extension/src/chat-panel.ts` creates one `WebviewPanel` (beside the editor) and builds a `ChatController` around it when it opens; closing the tab disposes the controller; there is no panel serializer, so the tab is not restored after a reload; the manifest contributes three commands plus a test command and an editor-title button, and no `viewsContainers` or `views`; `activationEvents` is empty (VS Code derives them from the contributions); the controller talks to its panel through a `PanelPort` (`post`, `waiting`); the tab title is set to "Mittr Code (n)" when something waits and the notification is shown only when the tab is not active; the app's layout is built for a wide tab (a 900 px maximum, centered); the extension-host tests assert the tab opens once and closes, and manifest tests assert the contributions; the browser test suite can open the same app at any viewport width.

## Goals / Non-Goals

**Goals**
- One chat, in a sidebar view, discoverable from the Activity Bar.
- The same controller and the same UI code; only the host's frame changes.
- A layout that works at sidebar width, verified at 320 px.

**Non-Goals**
- Anything in the proposal's out-of-scope list.

## Decisions

### D1. A webview view in its own Activity Bar container
The manifest contributes `viewsContainers.activitybar` (id `mittr`, title "Mittr Code", icon `media/mittr.svg`) and `views.mittr` with one `webview` view, `mittrCoder.chat`, named "Chat". The extension registers a `WebviewViewProvider` for it. Activation needs no event beyond what VS Code derives from the view and the commands. Alternatives: put the view in the Explorer container (the chat would be buried under file lists), or a panel-area view (a bottom panel is awkward for chat). Chosen: its own container.

### D2. One controller for the window, behind a forwarding port
The controller is created once, the first time the view is resolved (or the command runs), and lives until the extension is deactivated. Its `PanelPort` forwards to whatever view is currently attached and drops messages when none is; resolving a view attaches it, disposing it detaches it. The UI already treats a snapshot as the whole truth and posts `ready` when it loads, so a view that is recreated shows the current conversation. This makes "hiding keeps everything" independent of how VS Code recreates the page. Alternative: create the controller per view resolution (a recreated view would start an empty chat). The cost of the chosen design: closing the sidebar does not cancel a running reply, since nothing is disposed; Stop and New chat remain, and the waiting badge shows when it needs the user.

### D3. Keep the page alive while hidden
`webviewOptions.retainContextWhenHidden` is true. A sidebar is collapsed or switched far more often than a tab, and rebuilding the page each time would reset the scroll position and any open list; the page is a small bundle (about 350 KB), so the memory cost is small. The controller still re-pushes its state when the view becomes visible, so nothing depends on the page being retained. Alternative: not retaining (the tab's behavior): simpler and lighter, but the chat would jump to the top on every switch.

### D4. The command focuses the view
"Mittr Code: Open Chat" (`mittr-coder.openChat`, name and id unchanged so existing key bindings keep working) runs the view's focus command, which opens the container and focuses the chat. The editor-title button is removed because it opened the tab. Running it again only focuses.

### D5. The waiting signal
When the number of waiting requests changes the provider sets `view.badge` to the count with the tooltip "Mittr Code is waiting for you" (or clears it at zero), and the notification, offering to show the chat, appears when a request starts waiting and the view is not visible (`view.visible` false, which covers a collapsed sidebar and another view in front). The tab-title helper becomes a badge helper and the notification rule keeps its shape (only when waiting starts, only when not visible). Alternative: title only (a view's title is not shown in the Activity Bar, so it would be invisible).

### D6. Narrow layout, measured in Chrome
The app's top-level layout drops its centered maximum width at small widths and lets the top bar, the footer controls, cards, diffs and the history list wrap or scroll inside themselves. The check is automatic: the browser suite opens the page at 320 px and at 400 px and asserts the document does not scroll sideways (`scrollWidth <= clientWidth`) in the empty chat, with a long streamed reply and a long unbroken word, with an approval card holding a wide diff, with the picker open, and with the history list. Fixes follow what that check finds. Alternative: eyeball in VS Code only (not repeatable). The final look in the real editor is for the owner, since the assistant does not drive the editor's window.

### D7. Icons
`media/mittr.svg` is a 24x24 monochrome speech bubble with an M, using only `currentColor` so VS Code recolors it for every theme; `media/icon.png` is a 128x128 PNG of the same mark on a solid background, made from an SVG by headless Chrome and referenced by `"icon"`. A test checks the files exist, the SVG has no hard-coded colors and no script, the PNG is 128x128, and the packaged `.vsix` contains both (the packaging ignore list must not exclude `media/`). The drawing is the assistant's first version and the owner may replace the files later without any code change.

### D8. What happens to the tab code and its tests
`ChatPanel` is replaced by a `ChatViewProvider`; the tab tests in `extension.test.ts` become view tests (running the command shows the view and resolves the provider once; running it twice creates no second chat; hiding the sidebar and showing it keeps the same controller, observed through a small test hook that counts controllers created). The attention helper tests change from title to badge. Alternative: keep both the tab and the view (rejected in the exploration: a fan-out panel and approvals answerable from two places).

### D8a. Scenario titles keep their old names
OpenSpec matches the scenarios of a modified requirement by title, so the titles that contain the word "tab" (for example "Survives hiding the tab", "Close the tab") are kept exactly, while their steps are rewritten for the view. The words in those titles are historical; the requirement texts and steps say "chat view".

### D9. Migration
Nothing stored depends on the tab: saved conversations are keyed by workspace storage and API keys by the secret store, both unchanged. The changelog says the chat moved from a tab to the sidebar and how to drag it to the right-hand side.

## Risks / Trade-offs

- [The sidebar's real behavior (restore after reload, drag to the Secondary Side Bar, the badge, the icon) is only fully visible in VS Code's window] -> extension-host tests cover the registration, the command, hide and show, and the manifest; the owner confirms the look and the drag in the real editor, and the release notes say what was and was not seen.
- [A running reply continues while the sidebar is closed] -> deliberate (D2); Stop, New chat and the badge remain, and the spec states it.
- [Narrow layout fixes could change the wide browser page] -> the same browser suite checks the wide width still passes, and the app's component tests run unchanged.
- [A `retainContextWhenHidden` webview uses memory while hidden] -> small bundle; one chat only.
- [Existing users lose the tab habit] -> stated in the changelog; the command and its name are unchanged.

## Open Questions

- None that change the specs or the tasks. A better-looking icon is a file swap later.
