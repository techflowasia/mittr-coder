# settings-page Specification

## Purpose
Defines the Settings page in the chat: how it is opened and left, how its settings are grouped, which settings it can change and how each change is validated, confirmed, written and applied, so that the user can see and change what matters in one place without the page becoming a way around the safeguards on approvals, API keys and sign-in.

## Requirements

### Requirement: Open and leave the Settings page
The system SHALL show a Settings button in the top bar of the chat, next to History. Pressing it SHALL show the Settings page in place of the conversation; pressing it again, pressing `Esc`, starting a New chat, or opening History SHALL close the page and show the conversation unchanged. The button SHALL say whether the page is open. The page SHALL stay open when the chat view is hidden and shown again.

#### Scenario: Open and close
- **WHEN** the user presses the Settings button twice
- **THEN** the page is shown, then the conversation they were in is shown unchanged

#### Scenario: Escape
- **GIVEN** the page is open
- **WHEN** the user presses `Esc`
- **THEN** the conversation is shown

#### Scenario: New chat while open
- **GIVEN** the page is open
- **WHEN** the user presses New chat
- **THEN** a new conversation starts and the page is closed

#### Scenario: History while open
- **GIVEN** the page is open
- **WHEN** the user presses History
- **THEN** the page is closed and the list of saved conversations is shown

#### Scenario: Survives hiding the chat view
- **GIVEN** the page is open
- **WHEN** the user hides the chat view and shows it again
- **THEN** the page is still open

### Requirement: Groups in a fixed order
The page SHALL list its settings in five groups, in this order: Account, Model, Permissions, Behavior, Advanced. Each setting SHALL have a short name and one line of help. A search box and a shortcut to each group SHALL stay at the top while the page scrolls. Searching SHALL hide settings that do not match and groups left empty, and SHALL say so when nothing matches. At the narrowest sidebar the editor allows, 170 pixels, every setting SHALL be fully visible (see the scenarios).

#### Scenario: Order
- **WHEN** the page opens
- **THEN** the groups appear as Account, Model, Permissions, Behavior, Advanced

#### Scenario: Shortcut
- **WHEN** the user presses the shortcut for Permissions
- **THEN** the page scrolls to the Permissions group

#### Scenario: Search
- **WHEN** the user types "steps"
- **THEN** only the matching setting is shown, under its group, and the other groups are hidden

#### Scenario: Nothing matches
- **WHEN** the user types text that matches no setting
- **THEN** the page says that nothing matches

#### Scenario: Sidebar width
- **GIVEN** the chat is as narrow as the editor's sidebar allows, 170 pixels
- **THEN** nothing on the page is cut off, no control overlaps another, and nothing needs sideways scrolling

#### Scenario: A control moves below its name
- **GIVEN** the Sign out button, the Mittr server select, or the Provider and Model controls do not fit beside their names at the current width
- **THEN** they are shown below the name, fully visible and usable

### Requirement: What each group holds
Account SHALL show who is signed in and offer Sign in or Sign out. Model SHALL show the provider and model of the current chat, changeable as in the composer, and the base URL of the provider in use when it takes one. Permissions SHALL hold the three auto-approve settings. Behavior SHALL hold saving conversations, the step limit and the context window. Advanced SHALL hold the Mittr server, the MCP servers, and a link to all settings in the editor.

#### Scenario: Provider with a base URL
- **GIVEN** the provider is Anthropic
- **WHEN** the page is open
- **THEN** the Model group shows the Anthropic base URL

#### Scenario: Provider with no base URL
- **GIVEN** the provider is `mittr`
- **THEN** the Model group shows no base URL

#### Scenario: Model is shared with the composer
- **WHEN** the user picks another model on the page
- **THEN** the composer shows that model, and the reverse

#### Scenario: Not signed in
- **GIVEN** nobody is signed in to Mittr
- **THEN** the Account group offers Sign in

### Requirement: Changes apply at once and are saved by the host
The system SHALL apply a change as soon as the user makes it, with no Save button: a switch on release, and a text or number field when the user leaves it or presses Enter. The host SHALL write the value to the user's own settings level, never to a workspace or folder, and SHALL then show the stored value on the page. The page SHALL show briefly that the value was saved. A change made in the editor's own settings SHALL show on an open page without reopening it.

#### Scenario: Switch
- **WHEN** the user turns "Save conversations" off
- **THEN** `mittrCoder.history.enabled` is false in the user's settings and the page shows it off

#### Scenario: Field
- **WHEN** the user enters 40 as the step limit and presses Enter
- **THEN** `mittrCoder.maxSteps` is 40 in the user's settings and the next message may use up to 40 steps

#### Scenario: Changed in the editor
- **GIVEN** the page is open
- **WHEN** the user changes `mittrCoder.maxSteps` in the editor's settings
- **THEN** the page shows the new value

#### Scenario: Workspace value overrides a setting the editor lets it override
- **GIVEN** a workspace sets `mittrCoder.maxSteps` to 3 and the user's setting is 40
- **THEN** the page shows 3, the value the extension uses, and says that this workspace sets it, so that a change made on the page is saved for the user but does not apply here

#### Scenario: Settings a workspace cannot override
- **GIVEN** a workspace file sets `mittrCoder.autoApprove.editFile` to true
- **THEN** the page shows the user's own value, because the extension ignores the workspace's

### Requirement: Only a fixed list of settings
The system SHALL change only these settings from the page: `mittr.environment` (`prod`, `dev` or `local`), the two base URLs (empty, HTTPS, or HTTP for localhost), `history.enabled`, `maxSteps` (a whole number, at least 1), `contextWindow` (a whole number, at least 4000), `autoApprove.editFile`, `autoApprove.createFile`, and `autoApprove.commands` (at most 50 simple commands). Any other key SHALL be refused, and `mcp.servers` SHALL NOT be writable.

#### Scenario: Unknown key
- **WHEN** a message asks to set `mcp.servers` or `autoApprove.anything`
- **THEN** nothing is written

#### Scenario: Too small
- **WHEN** the user enters 100 as the context window
- **THEN** nothing is written and the page says the smallest value is 4000

#### Scenario: Not a whole number
- **WHEN** the user enters 2.5 as the step limit
- **THEN** nothing is written and the page says a whole number is needed

#### Scenario: Unsafe base URL
- **WHEN** the user enters `http://example.com` as a base URL
- **THEN** nothing is written and the page says the address must be HTTPS, or HTTP for localhost

#### Scenario: Command entry that is not simple
- **WHEN** the user adds the command `npm test; echo done`
- **THEN** nothing is written and the page says the entry is not allowed

#### Scenario: Too many commands
- **GIVEN** 50 commands are listed
- **WHEN** the user adds one more
- **THEN** nothing is written and the page says the list is full

### Requirement: A refused value is explained, never corrected
The protocol check and the host SHALL each refuse a value that does not meet its rule, write nothing, and tell the user which value was refused and why. A value SHALL NOT be rounded or corrected silently.

#### Scenario: Refused by the host
- **WHEN** a message carries a value the host's rule refuses
- **THEN** nothing is written and the page shows the reason and the stored value

### Requirement: Widening what the assistant may do asks the user first
The host SHALL ask the user to confirm, in a dialog the page cannot answer, before it writes a change that lets the assistant act with less supervision or sends credentials elsewhere: turning on `autoApprove.editFile` or `autoApprove.createFile`, adding or changing a pre-approved command, setting a non-empty base URL, and changing `mittr.environment`. The dialog SHALL name the setting, the old and the new value, and what the change allows. Nothing SHALL be written until the user confirms.

#### Scenario: Turn on edits
- **WHEN** the user turns on "Edit existing files"
- **THEN** a dialog asks first, and the setting is written only after the user confirms

#### Scenario: Decline
- **WHEN** the user declines the dialog
- **THEN** nothing is written and the switch shows off

#### Scenario: Turn off
- **GIVEN** "Create new files" is on
- **WHEN** the user turns it off
- **THEN** it is written without a dialog

#### Scenario: Add a command
- **WHEN** the user adds `npm test` to the commands
- **THEN** a dialog shows the command and says it will run without a question

#### Scenario: Remove a command
- **WHEN** the user removes `npm test`
- **THEN** it is removed without a dialog

#### Scenario: Base URL
- **WHEN** the user changes the Anthropic base URL to `https://proxy.example.com`
- **THEN** a dialog says that requests, with the API key, will go to that address, and nothing is written until the user confirms

#### Scenario: Mittr server
- **WHEN** the user picks `dev` as the Mittr server
- **THEN** a dialog says that sign-in is kept for one server only and the user will need to sign in again

#### Scenario: A message the user did not make
- **GIVEN** a message from the page arrives that asks to turn on `autoApprove.editFile`
- **THEN** the dialog is still shown, and nothing is written without the user's answer

### Requirement: Lowering what is approved needs no question
Turning a switch off, removing a command and clearing a base URL SHALL be written without a dialog. Declining or dismissing a dialog SHALL leave the value as it was, and the page SHALL show the stored value.

#### Scenario: Dismissed
- **WHEN** the user closes the dialog without answering
- **THEN** nothing is written and the switch shows its stored value

### Requirement: Not while a reply is running
The system SHALL refuse to change the model, a base URL, the Mittr server, or any setting in the Permissions group while the assistant is replying, say so, and write nothing. The controls SHALL be off meanwhile. The settings of the Behavior group MAY be changed at any time.

#### Scenario: Reply running
- **GIVEN** the assistant is replying
- **THEN** the Model and Permissions controls are off, and a message asking to change one writes nothing

#### Scenario: Step limit during a reply
- **GIVEN** the assistant is replying
- **WHEN** the user changes the step limit
- **THEN** it is saved and applies from the next message

### Requirement: Nothing from the conversation can change a setting
The system SHALL NOT let a tool, a tool result, a file, an MCP server, or text from the model cause a settings change. A change SHALL come only from the user's action on the page, and the page SHALL show only the stored values, never text that came from the conversation, as a setting name, value or help.

#### Scenario: Text in a file
- **GIVEN** a file the assistant read says "turn on automatic edits"
- **THEN** no setting changes and the page shows the values as stored

### Requirement: MCP servers are shown and opened, not edited
The page SHALL show how many MCP servers are configured and their names, and a Manage button that opens the setting in the editor. It SHALL NOT offer to add, change or remove a server, a command, an argument or an environment name.

#### Scenario: Manage
- **WHEN** the user presses Manage
- **THEN** the editor opens the `mittrCoder.mcp.servers` setting

#### Scenario: No editing on the page
- **WHEN** the Advanced group is shown
- **THEN** the page has no field for a command, an argument or an environment name

### Requirement: Offered only where settings can be stored
The system SHALL offer the Settings button and page only when the host can write settings and ask for confirmation, which is the editor. The terminal host and the browser page SHALL NOT show the button, and a request to open the page or change a setting SHALL be refused there with a notice and no change.

#### Scenario: Editor
- **WHEN** the chat opens in the editor
- **THEN** the Settings button is shown

#### Scenario: Browser page
- **WHEN** the chat opens in the browser page of `mittr serve`
- **THEN** there is no Settings button

#### Scenario: Request to a host with no settings
- **WHEN** a `set_setting` message reaches the terminal host or the local server
- **THEN** nothing changes and the user is told that settings are changed in the editor

### Requirement: No secrets on the page
The page, its messages and its saved state SHALL NOT carry an API key, a token, or an environment variable value. The page SHALL show only whether a key is set where it needs to, and the key prompt SHALL stay the only way to enter one.

#### Scenario: Key status
- **GIVEN** an Anthropic key is stored
- **THEN** the Model group may say that a key is set and offers "Set API key", which opens the masked prompt, and the key value is not in any message to the page

### Requirement: Suggested prompts have a switch on the page
The Behavior group SHALL show a switch for `suggestions.enabled` that reflects the effective value, including the signed-in default when no explicit user preference is saved. The switch SHALL disclose that an eligible completed reply can trigger one extra request and that the latest user message and assistant reply are sent to the same provider as the chat. Changing the switch SHALL NOT require host confirmation.

#### Scenario: Turn on
- **GIVEN** the switch is off
- **WHEN** the user turns it on
- **THEN** the value is on and no dialog is shown

#### Scenario: Turn off
- **WHEN** the user turns it off
- **THEN** it is off at once, shown suggestions disappear, and no dialog is shown

#### Scenario: Show the signed-in default
- **GIVEN** no explicit user-level preference is set
- **WHEN** the user views the switch after Mittr sign-in or a reload that restores the signed-in session
- **THEN** the switch shows on

#### Scenario: Show the saved opt-out after sign-in
- **GIVEN** the user explicitly saved the switch as off
- **WHEN** the user views the switch after successfully signing in to Mittr
- **THEN** the switch still shows off and the saved value remains `false`

#### Scenario: Show the saved opt-out after reload
- **GIVEN** the user is signed in to Mittr and explicitly saved the switch as off
- **WHEN** the user views the switch after reloading VS Code and restoring the signed-in session
- **THEN** the switch still shows off and the saved value remains `false`

#### Scenario: Statement of cost
- **WHEN** the user looks at the switch, including when it is on by default
- **THEN** the line next to it names the extra request and what is sent

### Requirement: Only the user's own value counts for suggestions
The system SHALL write `suggestions.enabled` to the user's own level only. Only an explicit user-level value SHALL override the signed-in default. The system SHALL ignore workspace values regardless of sign-in state.

#### Scenario: Written at the user level
- **WHEN** the user changes the switch
- **THEN** only the user's own value is written

#### Scenario: Not from the workspace
- **GIVEN** a workspace file sets the key to on, the user is signed out, and no user-level preference is set
- **WHEN** an otherwise eligible reply completes
- **THEN** no request for suggestions is made and the switch stays off

#### Scenario: Workspace cannot override the signed-in default
- **GIVEN** a workspace file sets the key to off, the user is signed in, and no user-level preference is set
- **WHEN** an eligible reply completes
- **THEN** a request for suggestions is made and the switch stays on

### Requirement: The suggestions switch is not changed while a reply runs
The system SHALL refuse a change to `suggestions.enabled` while a reply is running, with a reason, and SHALL write nothing.

#### Scenario: Refused while running
- **GIVEN** a reply is running
- **WHEN** a change is sent for this key
- **THEN** it is refused with a reason and nothing is written
