# Sign in with Mittr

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
- **For administrators.** The Mittr server must allow this extension's exact return address for each editor scheme in `DESKTOP_REDIRECT_URIS`, or sign-in fails with `400 desktop_redirect_not_allowed`. Examples are `vscode://techflowasia.mittr-coder/auth/callback` for VS Code and `antigravity-ide://techflowasia.mittr-coder/auth/callback` for the inspected Antigravity IDE 2.9.0 build. Confirm the actual URI in **Output → Mittr Code** for each build; do not assume the older `antigravity` scheme applies. This is separate from installation compatibility. See section 10 of [docs/architecture.md](../03-contributing/architecture.md) and [docs/handover/001-antigravity-infra-action-plan.html](../handover/001-antigravity-infra-action-plan.html) for backend context.
