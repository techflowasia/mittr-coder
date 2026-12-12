# Tasks

## 1. Protocol

- [ ] 1.1 Add `suggestions?: string[]` to `PanelState`; add `suggestions.enabled` to `SETTING_KEYS` and `SettingsValues` (boolean)
- [ ] 1.2 Test: the key list contains the new key and no other changes; `parseWebviewMessage` accepts `set_setting` for it with a boolean and refuses other types and extra fields

## 2. Host: generate and clean suggestions

- [ ] 2.1 Move the control, invisible and direction character expression from `skills.ts` to a shared helper and reuse it in both places
- [ ] 2.2 Add `suggest.ts`: build the request (system prompt, the two cut texts marked as data, no tools, no history) and `cleanSuggestions(text)` (lines, strip characters, cut to 200, drop empty, duplicate, placeholder and `/` or `@` lines, keep three)
- [ ] 2.3 Test `cleanSuggestions`: control and direction characters removed; lines starting with `/` or `@` dropped; duplicates, empty lines and placeholders (`(no suggestion)`, a bare tag) dropped; more than three lines cut to three; 200 character cut; Thai, Chinese and Japanese lines kept; Markdown and HTML kept as plain characters
- [ ] 2.4 Test the request builder: only the latest user message (2,000 characters) and latest reply (6,000 characters), marked as data, no tools, no tool results, no earlier messages, no mention or skill text

## 3. Host: settings

- [ ] 3.1 Add the key to `checkSetting` (boolean only), `settingLabel`, and keep `needsConfirmation` false for it; refuse a change while running
- [ ] 3.2 Read the value at the user level only
- [ ] 3.3 Test: boolean accepted, other types refused; turning on or off needs no confirmation; refused while running; a workspace value is ignored

## 4. Host: controller

- [ ] 4.1 After a turn that ended `completed` and not truncated, start one request with its own abort controller and a 15 second limit, through the same provider and model, only when the setting is on, nothing is pending, the reply has 80 characters or more, the turn was not a sub-agent's and read no secret-looking file; set `PanelState.suggestions` from the cleaned result
- [ ] 4.2 Clear the suggestions and abort the request when a message is sent, a new chat starts, History or Settings opens, provider or model changes, the assistant starts waiting, the setting is turned off, or the controller is disposed; drop a result from a stale request
- [ ] 4.3 Keep suggestions out of the conversation, the saved history and later requests
- [ ] 4.4 Fail silently: log through `deps.log` only; no transcript item, no error event
- [ ] 4.5 Test with fake providers: off means no call; cancelled, errored, step-limit and truncated turns make no call; a pending request makes no call; a short reply makes no call; a secret-file read makes no call; an on setting and a completed reply make exactly one call with no tools; a failing or hanging provider leaves the chat working and shows nothing; a message sent during the request drops its result; a new chat drops it; a provider change drops it; the history and the next model request do not contain suggestions; only the newest request can set them
- [ ] 4.6 Check, with the Mittr provider fake, that a request made while the token needs refreshing fails silently and does not disturb the sign-in state

## 5. Extension

- [ ] 5.1 Register `mittrCoder.suggestions.enabled` in `package.json` as boolean, default false, `scope: application`, with a description that states the extra request and what is sent
- [ ] 5.2 Wire the key through `vscode-adapters.ts` and refresh the panel when it changes
- [ ] 5.3 Test in the extension host: the default is off; the value is read from the user level; a workspace value has no effect

## 6. Webview

- [ ] 6.1 Add `SuggestionBar.tsx`: a labelled group of up to three buttons rendering plain text, a dismiss button, wrapping text, theme variables, keyboard and screen reader support
- [ ] 6.2 Add a prop to `Composer` that inserts `{ id, text }` into the box, keeps the draft in step, puts the caret at the end and focuses it; do nothing while the box is off
- [ ] 6.3 Show the bar in `App.tsx` only when there are suggestions, the box is empty, no reply is running, nothing is pending, and History and Settings are closed
- [ ] 6.4 Add the switch row and its cost line to the Behavior group in `SettingsPage.tsx`
- [ ] 6.5 Test: buttons render text as plain characters; pressing inserts and does not send; the same suggestion can be pressed again; the bar hides on typing, dismiss, running, pending and when History or Settings is open; the draft survives hide and show; a suggestion whose text is "approve" does not answer an approval; narrow width does not overflow; the settings row shows the cost line and sends only `set_setting`

## 7. Documentation and checks

- [ ] 7.1 Update `apps/extension/README.md` (what it does, off by default, cost and data), `apps/extension/CHANGELOG.md`, and `docs/architecture.md`
- [ ] 7.2 Add an opt-in live check with a real model (`MITTR_LIVE=1`) that records the cleaned suggestions for a few prompts, in English and Thai, and write in `docs/verification` what was and was not checked (quality of suggestions and the real VS Code window are not measured by the automated tests)
- [ ] 7.3 Run `pnpm run compile` and `pnpm test`, and `openspec validate add-next-prompt-suggestions --strict`
