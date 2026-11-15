# Proposal

## Why

Every file change and every command now asks for approval each time. That is the right default, but a long task ("make the tests pass") can mean dozens of identical questions, and people stop reading them. Letting the user pre-approve the kinds of change they trust, in a place only they control, keeps the approvals that remain meaningful.

## What Changes

Roadmap phase: **Phase 2, Tools & editing** (`docs/architecture.md`), the last of five planned changes.

- Three **opt-in settings**, all off by default: auto-approve edits to existing files, auto-approve creating new files, and an **exact-match list of commands** that run without a question. Reading a secret-looking file is **never** auto-approved.
- The settings are read **only from the user's own settings** (and are declared so that VS Code itself refuses to take them from a workspace). A repository, a file the assistant read, or a tool result can never turn auto-approve on, and no tool can change these settings.
- Auto-approve is **off in a workspace the user has not trusted** (VS Code Workspace Trust).
- A command is auto-approved only when its **whole text equals an entry** in the list and both are simple: one line made only of letters, digits, spaces, and `_ . / : = @ % + , -`. No chaining, quoting, redirection, or substitution is possible, so `npm test; rm -rf ~` never matches `npm test`. An entry that is not simple is ignored.
- Everything else about a call is unchanged: the same checks run before anything happens (secret-looking names refused, workspace boundary, the text to replace must match once, the file must not have changed, hidden characters in commands refused, the environment without secrets, the time and output limits).
- It is never silent: a call that was approved automatically is **marked on its card** ("Approved automatically"), and while any auto-approve setting is on the chat shows a **bar** saying which, with an **"Ask me every time" button** that turns it off for this tab at once (and a "Resume" button to turn it back on). A request already waiting stays waiting.
- At most **20 automatic approvals for one message**; after that the next call asks, and a notice says why.
- The system prompt is unchanged: the assistant is not told whether auto-approve is on.

**Explicitly out of scope:**
- Any "remember this answer" button on a card, or an approval that outlives the settings.
- Auto-approving reads of secret-looking files, ask_user, or any future tool by default (a new kind of call is never auto-approved until it is added to this feature on purpose).
- Prefix, wildcard, or pattern matching of commands, and a "run any command" switch.
- A settings screen of our own: the settings are ordinary VS Code settings.
- Sandboxing what an approved command or an edited file does when it runs. See the risk below.

**Known risk, stated plainly:** an edit to a file that a trusted command then runs (a test, a build script) executes whatever the assistant wrote. Pre-approving both edits and a command that runs project code removes the human from that loop. This change does not and cannot prevent it; it keeps the choice with the user, off by default, user-level only, and visible. The README and the settings' descriptions say so.

## Capabilities

### New Capabilities
- `auto-approve`: the settings, where they are read from, what they cover, the command matching rule, the visible marks and the pause, the per-message limit, and the Workspace Trust rule.

### Modified Capabilities
- `tool-approval`: an approval still covers one call, except where the user's own settings approve a kind of call in advance.
- `chat-panel`: the bar, the pause and resume buttons, and the mark on an automatically approved card.

## Impact

- `packages/protocol`: a mark on tool cards, the auto-approve state in the panel state, and the pause message from the UI.
- `apps/extension`: a policy class and an approving port in front of the pending-request queue, the user-level settings reader, the settings in `package.json` (scope `application`), the controller (marks, count, notice, pause), and the README and changelog.
- `apps/webview-ui`: the bar, the buttons, and the mark on the card.
- `packages/core`: no change. The loop still asks the approval port; the port decides. A host without the port still refuses what needs approval.
- Security: this is the first way a call can run without the user seeing it first. It rests on off-by-default, user-level-only settings, Workspace Trust, exact matching, unchanged checks, a per-message limit, and a visible and revocable state.
