# Tasks

## 1. Protocol

- [ ] 1.1 In `packages/protocol/src/index.ts` add the UI messages `skill_search` (`id`, `query`), `skill_add` (`name`) and `skill_remove`, the host message `skill_results` (`id`, `skills` as `{ name, description }[]`, `reason?` when skills are off), `PanelState.skill?: { name: string; truncated?: boolean }`, and a `skill` kind of `SentAttachment`; add hand-written validators beside the mention ones; verify with tests in `packages/protocol/src/index.test.ts` that valid shapes pass and that a wrong type, an extra path field, a name that fails `^[a-z0-9]+(-[a-z0-9]+)*$`, a name over 64 characters, and an unknown message type are all rejected

## 2. Skills in the host

- [ ] 2.1 Create `packages/host/src/skills.ts` with `parseSkillFrontmatter`, which reads only the first 4,000 characters, the first `---` block, and single-line `name:` and `description:` (plain or quoted); verify with `packages/host/src/test/skills.test.ts` that every `SKILL.md` in `.agents/skills/` parses (a test reads the real folder), and that a missing block, a missing or empty description, a multi-line description and a name that differs from the folder are each rejected
- [ ] 2.2 Add `listSkills(fs)` over `FileSystemPort` for `.agents/skills/` only (no other folder), leaving out anything that does not qualify without an error; verify with the in-memory fake file system that a valid skill is listed, `.claude/skills/` alone gives an empty list, a missing folder gives an empty list, and a folder with no `SKILL.md` is left out
- [ ] 2.3 Add `attachSkill(name, fs)`: check the name against the pattern, look it up in a fresh `listSkills`, build the path itself, read through `FileSystemPort`, cut to 30,000 characters on a line boundary, and return a notice for every failure; verify that `../../etc/passwd`, `a/b`, an empty name and an unlisted name attach nothing and say there is no such skill, that a link leaving the workspace is refused with `outside_workspace` (real Node file system in a temporary folder), that a skill deleted after listing is reported, and that a 40,000-character skill is cut and marked
- [ ] 2.4 Add `composeSkill`: the labelled block from the design (who chose it, MAY follow, not the user's instruction, no permission) with the text inside `<skill name truncated>` and any closing `</skill>` in the text neutralized and the name attribute escaped; verify with tests that the block holds the name, the text and the wording, that a text containing `</skill>` cannot end the block, and that the message with no skill is unchanged byte for byte
- [ ] 2.5 Update `packages/host/src/index.ts` exports and check `packages/host/src/test/layering.test.ts` still passes (no `vscode`, no Node built-in outside `src/node/`)

## 3. The controller

- [ ] 3.1 Add the `skills?: { fs: FileSystemPort }` dep and the chosen-skill state to `ChatController`; handle `skill_search` (answer `skill_results`, latest id wins, `reason` when untrusted, empty with no dep), `skill_add` (the second replaces the first with a notice) and `skill_remove`; read trust from the existing `trusted()` dep; verify with `packages/host/src/test/controller-skills.test.ts` and the fake panel: results, narrowing by name, untrusted gives no list and a reason, replace notice, remove, and that an invalid message changes nothing
- [ ] 3.2 In `sendMessage` attach the chosen skill next to `attachMentions`, after the user's words and outside `CONTEXT_LIMIT`, show it as a chip on the sent message, and clear it after sending and on New chat (a send that is refused before it starts keeps the chip); verify with tests that the provider receives the words then the block, a large active file leaves the skill whole, the next message carries no skill, New chat clears the chip, and hiding and showing the view keeps it (snapshot)
- [ ] 3.3 Verify that a skill never approves anything: a test where the skill text says to run commands without asking and the fake provider then calls `run_command`, asserting the approval request is still raised; and one with auto-approve off where a skill-led `edit_file` waits for the user
- [ ] 3.4 Wire `skills` into `createNodeController` in `packages/host/src/node/node-controller.ts` over the same file system the read tools use; verify with `packages/host/src/test/node-controller.test.ts` that a real temporary workspace with `.agents/skills/` answers `skill_search` and that `skill_add` then a message sends the skill's text, and that the same workspace untrusted does neither

## 4. The editor and the browser

- [ ] 4.1 In `apps/webview-ui` add the `/` picker to `Composer.tsx` as an accessible combobox that opens only when `/` is the first character (not for paths, URLs or text in the middle), with arrow keys, Enter or Tab, Escape without losing text, "no skill matches", and the "needs a trusted workspace" line; add a skill chip with a remove button beside `MentionChips`; verify with `Composer.skills.test.tsx` and `SkillChip.test.tsx` for each scenario in the spec, plus the keyboard and accessible names
- [ ] 4.2 Handle `skill_results` in `state.ts` and `App.tsx` the way `mention_results` is handled, behind a `features.skills` flag that the extension host and the web host turn on; verify with `state.test.ts` and `App.test.tsx`, and that the 320 px and 400 px layout checks in the browser suite still show no sideways scrolling with the chip
- [ ] 4.3 Turn `features.skills` on in `apps/extension` and in the web host of `packages/server` and `packages/cli`; verify with a test per host that it reports the flag, and that `packages/server` passes the new messages through the same message validation as the others and rejects a malformed one

## 5. The terminal

- [ ] 5.1 In `packages/cli/src/repl.ts` add `/skill` and `/skill NAME` to the command table and the help text: list with name and one-line description (sanitized by `sanitize.ts`), choose, replace with a line saying so, no such skill, untrusted folder; keep `/openspec-propose` an unknown command and make `mittr -p` attach no skill; verify with `packages/cli/src/test/repl.test.ts` for each scenario in the cli-host delta, including an escape sequence in a description never reaching the output
- [ ] 5.2 Make the renderer in `packages/cli/src/render.ts` keep the latest `skill_results` and print the skill chip notice safely; verify with a renderer test; update the README line and `mittr --help` for `/skill` and verify the help output lists it

## 6. Docs and integration checks

- [ ] 6.1 Update `docs/architecture.md` (section 3.4 host logic, the layout comment for `host/`, and a line saying the work follows Phase 5) and the README, and say what is not built (the assistant choosing a skill, user-level folders, files next to `SKILL.md`, `allowed-tools`); verify by reading that no sentence says the opposite of the specs
- [ ] 6.2 End to end: spawn `mittr serve` in a temporary folder with `.agents/skills/`, send `skill_search`, `skill_add` and a message over the HTTP calls, and check the fake provider received the skill's text as the labelled block; also an unlisted name and an untrusted run attach nothing
- [ ] 6.3 Run `pnpm run check-types`, `pnpm run lint` and `pnpm test` from the repo root and verify all pass; run `openspec validate add-skill-loading --strict` and `openspec validate --strict --all`; verify the CI run on the pull request is green
- [ ] 6.4 Manual check in a real terminal session (pty, no window) in a temporary folder with the repository's own 12 skills: `/skill`, `/skill openspec-explore`, replace, unknown name, untrusted folder, then a message; record what was seen and say plainly that the picker was not seen in a real VS Code or browser window if that is the case

## Workflow follow-up

- Archive the change after the pull request is reviewed and merged (`openspec-archive-change`, syncing the specs into `openspec/specs/skill-invocation/` and `openspec/specs/cli-host/`).
- Run `openspec-verify-change` before archiving.
