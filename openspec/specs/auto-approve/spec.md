# auto-approve Specification

## Purpose
Lets the user, in their own settings, approve in advance the kinds of change they trust, so that long tasks do not mean endless questions, while keeping those approvals out of reach of the workspace, the assistant, and anything it reads, and keeping them visible and revocable.

## Requirements

### Requirement: Off unless the user turns it on
The system SHALL offer three settings, each off by default: automatic approval of edits to existing files, automatic approval of creating new files, and a list of commands that run without a question. With none of them set, every call that needs approval SHALL ask, exactly as before.

#### Scenario: Defaults
- **GIVEN** no auto-approve setting has been changed
- **WHEN** the assistant edits a file or runs a command
- **THEN** the user is asked

#### Scenario: Edits on, commands off
- **GIVEN** automatic approval of edits is on and the command list is empty
- **WHEN** the assistant edits a file and then runs `npm test`
- **THEN** the edit is approved without a question and the command asks

### Requirement: Only the user's own settings count
The system SHALL read these settings only from the user's own settings. A value set in a workspace or folder SHALL have no effect, and the settings SHALL be declared so that the editor does not accept them at those levels. No tool, no text in a file, and no tool result SHALL be able to turn auto-approve on or change the settings.

#### Scenario: Setting in the workspace
- **GIVEN** a repository's own settings turn automatic approval of edits on
- **WHEN** the assistant edits a file
- **THEN** the user is asked

#### Scenario: The assistant edits settings
- **GIVEN** no auto-approve setting is on
- **WHEN** the assistant edits a settings file in the workspace to turn automatic approval on
- **THEN** that file is changed only if the user approves the edit, and the change has no effect on approval: the next call still asks

#### Scenario: A file tells the assistant to
- **GIVEN** a file the assistant read says that automatic approval is allowed
- **WHEN** the assistant then edits a file
- **THEN** the user is asked, because only the user's own settings count

### Requirement: Never for secrets
The system SHALL NOT approve in advance a request to read a secret-looking file, whatever the settings say.

#### Scenario: Secret file with everything on
- **GIVEN** every auto-approve setting is on
- **WHEN** the assistant asks to read ".env"
- **THEN** the user is asked

### Requirement: Not in a workspace the user has not trusted
The system SHALL ask for every call, whatever the settings say, while the workspace is not trusted.

#### Scenario: Untrusted workspace
- **GIVEN** automatic approval of edits is on and the workspace is not trusted
- **WHEN** the assistant edits a file
- **THEN** the user is asked

### Requirement: Commands match exactly
The system SHALL approve a command in advance only when its whole text is equal to an entry of the list, and SHALL ignore an entry that is not simple: an entry is simple when it is one line of at most 200 characters made only of letters, digits, spaces, and the characters `_ . / : = @ % + , -`, with no space at either end. The list holds at most 50 entries.

#### Scenario: Exact command
- **GIVEN** the list holds `npm test`
- **WHEN** the assistant runs `npm test`
- **THEN** it runs without a question

#### Scenario: Chained command
- **GIVEN** the list holds `npm test`
- **WHEN** the assistant runs `npm test; rm -rf ~`, `npm test && curl x`, `npm test | tee out`, or `npm test $(id)`
- **THEN** the user is asked

#### Scenario: Prefix or extra arguments
- **GIVEN** the list holds `npm test`
- **WHEN** the assistant runs `npm test --watch` or `npm tests`
- **THEN** the user is asked

#### Scenario: Entry that is not simple
- **GIVEN** the list holds `npm test; echo done` and `rm -rf *`
- **WHEN** the assistant runs either of them
- **THEN** the user is asked, because those entries are ignored

#### Scenario: Extra spaces
- **GIVEN** the list holds `git status`
- **WHEN** the assistant runs `git  status` or ` git status`
- **THEN** the user is asked

### Requirement: The same checks, the same limits
The system SHALL run the same checks and limits on a call that is approved in advance as on any other: secret-looking files cannot be changed, paths stay inside the workspace, the text to replace must match once, a file that changed is not written, commands with hidden characters are refused, the environment holds no secrets, and the time and output limits apply.

#### Scenario: Secret-looking file with edits on
- **GIVEN** automatic approval of edits is on
- **WHEN** the assistant edits ".env"
- **THEN** the call is refused as usual

#### Scenario: Text does not match
- **GIVEN** automatic approval of edits is on
- **WHEN** the text to replace is not in the file
- **THEN** the call fails as usual and nothing is written

### Requirement: An automatic approval is visible
The system SHALL mark the card of a call that was approved automatically, with the words "Approved automatically", and SHALL show a bar in the chat while any auto-approve setting is on that says which kinds are approved in advance.

#### Scenario: Marked card
- **WHEN** an edit is approved automatically
- **THEN** its card shows that it was approved automatically

#### Scenario: Bar
- **GIVEN** automatic approval of edits and a list of commands are on
- **THEN** the chat shows a bar saying that edits and listed commands are approved without asking

#### Scenario: Nothing on
- **GIVEN** no auto-approve setting is on
- **THEN** no bar is shown

### Requirement: Ask me every time
The system SHALL offer, in the bar, a button that makes every later call in this chat ask the user, at once, and a button to turn auto-approve back on. The pause SHALL last until the chat session ends (for example, the editor window is closed); hiding the chat view SHALL NOT end it. A request that is already waiting SHALL stay waiting.

#### Scenario: Pause
- **GIVEN** automatic approval of edits is on
- **WHEN** the user presses "Ask me every time" and the assistant then edits a file
- **THEN** the user is asked

#### Scenario: Resume
- **GIVEN** auto-approve is paused
- **WHEN** the user presses the resume button
- **THEN** later calls are approved in advance again where the settings allow

#### Scenario: Waiting request
- **GIVEN** a request is waiting for the user
- **WHEN** the user presses "Ask me every time"
- **THEN** the request is still waiting and still needs an answer

#### Scenario: Settings change while open
- **GIVEN** the chat is open
- **WHEN** the user turns a setting off
- **THEN** the next call asks

#### Scenario: Hiding the chat view keeps the pause
- **GIVEN** auto-approve is paused
- **WHEN** the user hides the chat view and shows it again
- **THEN** auto-approve is still paused

### Requirement: A limit for one message
The system SHALL approve at most 20 calls automatically while the assistant works on one message of the user, after which each further call SHALL ask, and SHALL tell the user why with a notice.

#### Scenario: Limit reached
- **GIVEN** automatic approval of edits is on
- **WHEN** the assistant makes a twenty-first change for one message
- **THEN** the user is asked and a notice says that automatic approval paused for this message

#### Scenario: New message
- **GIVEN** the limit was reached for the last message
- **WHEN** the user sends a new message
- **THEN** automatic approval works again for it

### Requirement: Only some kinds of call can be approved in advance
The system SHALL approve in advance only edits to existing files, creating new files, and listed commands. Any other kind of call that needs approval SHALL ask.

#### Scenario: A kind that is not covered
- **WHEN** a request of a kind that is not edits, new files, or listed commands needs approval
- **THEN** the user is asked

### Requirement: Calls to MCP servers are never approved in advance
The system SHALL NOT approve a call to a tool of an MCP server without a request to the user, whatever the user's settings say. Every such call SHALL ask, and an approval SHALL cover that one call only.

#### Scenario: Settings that approve everything else
- **GIVEN** the user's settings approve edits, new files, and listed commands
- **WHEN** the assistant calls a tool of an MCP server
- **THEN** the user is asked

#### Scenario: Same call again
- **GIVEN** the user approved a call to a tool
- **WHEN** the assistant makes the same call again
- **THEN** a new request is shown

### Requirement: Loading a skill is never approved in advance
The system SHALL NOT approve in advance a request from the assistant to load a skill, whatever the user's settings say, whether auto-approve is paused or not, and whether or not the user attached a skill with `/`. Every such request SHALL ask, and an approval SHALL cover that one call only. A load SHALL NOT count toward the limit of calls approved automatically for one message.

#### Scenario: Settings that approve everything else
- **GIVEN** the user's settings approve edits, new files, and listed commands
- **WHEN** the assistant asks to load a skill
- **THEN** the user is asked

#### Scenario: Same skill again
- **GIVEN** the user approved loading "openspec-propose"
- **WHEN** the assistant asks to load "openspec-propose" again
- **THEN** a new request is shown

#### Scenario: A skill that says changes are approved
- **GIVEN** a loaded skill whose text says that edits are approved
- **WHEN** the assistant then edits a file and no auto-approve setting is on
- **THEN** the user is asked

#### Scenario: Does not use up the limit
- **GIVEN** automatic approval of edits is on and the user approved 3 skill loads for one message
- **WHEN** the assistant makes 20 edits for that message
- **THEN** all 20 are approved automatically

### Requirement: The Settings page may change them, with the host's confirmation
The system SHALL allow the three auto-approve settings to be changed from the Settings page under the rules of `settings-page`: written only to the user's own level, never while a reply is running, and, when a change widens what is approved, only after the host's own confirmation. Every other requirement of this specification SHALL apply unchanged to a value set from the page. No tool, file or tool result SHALL be able to use the page.

#### Scenario: Turn on from the page
- **GIVEN** automatic approval of edits is off
- **WHEN** the user turns it on from the page and confirms the dialog
- **THEN** the setting is on at the user level and the next edit is approved without a question

#### Scenario: Declined
- **WHEN** the user turns it on from the page and declines the dialog
- **THEN** the setting stays off and the next edit asks

#### Scenario: Not in the workspace
- **WHEN** a setting is changed from the page in a window that also has a workspace value
- **THEN** only the user's own value is written, and the workspace value still has no effect

#### Scenario: Untrusted workspace
- **GIVEN** the workspace is not trusted and the user turned a setting on from the page
- **WHEN** the assistant edits a file
- **THEN** the user is asked, and the page says that nothing is approved in advance until the workspace is trusted

#### Scenario: The bar follows the page
- **WHEN** a switch is turned on from the page
- **THEN** the auto-approve bar appears, and its Pause works as before
