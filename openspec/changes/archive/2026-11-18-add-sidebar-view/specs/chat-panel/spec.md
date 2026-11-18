## RENAMED Requirements
- FROM: `### Requirement: Open the Mittr Code tab`
- TO: `### Requirement: Open the Mittr Code chat view`
- FROM: `### Requirement: Conversation survives hiding the tab`
- TO: `### Requirement: Conversation survives hiding the chat view`
- FROM: `### Requirement: Tool cards survive hiding the tab`
- TO: `### Requirement: Tool cards survive hiding the chat view`
- FROM: `### Requirement: A waiting request survives hiding the tab`
- TO: `### Requirement: A waiting request survives hiding the chat view`

## MODIFIED Requirements

### Requirement: Open the Mittr Code chat view
The system SHALL show the chat in a view named "Mittr Code" in its own container in the Activity Bar, and SHALL provide a command that opens the Activity Bar container and puts the keyboard focus in the chat. There SHALL be only one chat: running the command while the chat is already shown only focuses it.

#### Scenario: Open from the command palette
- **WHEN** the user runs the "Mittr Code: Open Chat" command
- **THEN** the Mittr Code view opens in the sidebar showing an empty chat with a message box

#### Scenario: Open from the Activity Bar
- **WHEN** the user clicks the Mittr Code icon in the Activity Bar
- **THEN** the same chat view opens

#### Scenario: Already open
- **GIVEN** the chat view is open but another sidebar view is in front
- **WHEN** the user runs the open command again
- **THEN** the existing chat is brought to the front and no second chat is created

### Requirement: Show failures
The system SHALL show a provider or configuration failure in the conversation as a readable error message, and SHALL leave the chat usable for the next message.

#### Scenario: Provider error
- **WHEN** the provider fails with an authentication error
- **THEN** an error message with the failure text appears in the conversation and the user can send again

### Requirement: Conversation survives hiding the chat view
The system SHALL keep the conversation, a running reply, and the unsent draft when the chat view is hidden and shown again (another sidebar view in front, the sidebar collapsed, or the view moved), and SHALL end the conversation and any running reply when the editor window is closed.

#### Scenario: Switch tabs mid-reply
- **GIVEN** a reply is streaming
- **WHEN** the user switches to another sidebar view and comes back
- **THEN** the full conversation is shown, including the text that arrived while hidden, and the reply keeps streaming if not finished

#### Scenario: Close the tab
- **GIVEN** a reply is streaming
- **WHEN** the editor window is closed
- **THEN** the reply is cancelled and the next window starts an empty chat

### Requirement: Choose provider and model
The system SHALL show the current provider and model in the chat and let the user change them from the chat. The choice SHALL apply to the next message and SHALL keep the conversation so far. Provider options are the supported providers; the model is entered as text with the previously used values offered as suggestions.

#### Scenario: Switch model between turns
- **GIVEN** a completed turn with model "m1"
- **WHEN** the user selects model "m2" and sends a message
- **THEN** the request uses "m2" and carries the earlier messages

#### Scenario: Defaults from settings
- **GIVEN** settings define provider and model
- **WHEN** the chat view opens
- **THEN** it shows those values

#### Scenario: Cannot change during a reply
- **GIVEN** a reply is running
- **WHEN** the user looks at the provider and model controls
- **THEN** they are disabled until the reply ends

### Requirement: Setup guidance
The system SHALL, when the selected provider cannot be used because the API key is missing, the model is empty, or a required base URL is missing, show what is missing in the chat with an action to fix it, and SHALL NOT send the message.

#### Scenario: Missing key
- **GIVEN** the Anthropic provider is selected and no key is stored
- **WHEN** the user sends a message
- **THEN** the chat shows that an API key is needed with a button that starts the set-key flow, and no request goes to the provider

#### Scenario: Missing base URL
- **GIVEN** the OpenAI-compatible provider is selected and no base URL is configured anywhere
- **WHEN** the user sends a message
- **THEN** the chat says the base URL is missing and names the setting to fill in

### Requirement: Webview isolation
The system SHALL load only the extension's own bundled scripts and styles in the chat view, with no remote scripts, no inline scripts, and file access limited to the bundled UI. The host SHALL ignore any message from the chat view that does not match the defined message shapes.

#### Scenario: Remote content blocked
- **WHEN** the page tries to load a script or style from a remote address
- **THEN** the load is blocked

#### Scenario: Malformed message ignored
- **WHEN** the chat view posts a message with an unknown type or wrong field types
- **THEN** the host ignores it, runs nothing, and the conversation is unaffected

### Requirement: Follow the editor theme
The system SHALL use the editor's current theme colors and fonts and update when the theme changes.

#### Scenario: Theme change
- **WHEN** the user switches between a light and a dark theme
- **THEN** the chat colors change to match without reloading the conversation

### Requirement: Tool cards survive hiding the chat view
The system SHALL keep tool cards and their states when the chat view is hidden and shown again, the same as the rest of the conversation, and SHALL clear them with New chat.

#### Scenario: Switch tabs during tool use
- **GIVEN** a turn is using tools
- **WHEN** the user switches to another sidebar view and comes back
- **THEN** all cards are shown with their current states and the turn keeps going if not finished

#### Scenario: New chat clears cards
- **GIVEN** a conversation with tool cards
- **WHEN** the user presses New chat
- **THEN** the cards are gone along with the rest of the conversation

### Requirement: A waiting request survives hiding the chat view
The system SHALL keep a pending approval or question, with its details, when the chat view is hidden and shown again, and SHALL show it exactly as before.

#### Scenario: Switch tabs while waiting
- **GIVEN** a request is pending
- **WHEN** the user switches to another sidebar view and comes back
- **THEN** the same card is shown and can still be answered

### Requirement: Alert the user when the assistant is waiting
The system SHALL, when a request is pending and the chat view is not visible, show the number of pending requests as a badge on the chat's Activity Bar icon and show a notification that does not block the editor and offers to show the chat. The badge SHALL go away when the request ends.

#### Scenario: Waiting in the background
- **GIVEN** a request is pending and another sidebar view is in front, or the sidebar is collapsed
- **THEN** the Mittr Code icon shows a badge with the count and a notification offers to show the chat

#### Scenario: Go to the request
- **WHEN** the user chooses to show it
- **THEN** the chat opens with the card visible

#### Scenario: Tab already in front
- **GIVEN** the chat is visible when a request appears
- **THEN** no notification is shown

#### Scenario: Request ends
- **WHEN** the request is answered or ends
- **THEN** the badge disappears

### Requirement: Show the change in the approval card
The system SHALL show the diff of a requested change inside the approval card: removed lines and added lines marked in a way that does not depend on colour alone, with a few unchanged lines around them, the path, and whether the file is edited or created. A cut diff SHALL say how much was left out. The card SHALL follow the editor theme and SHALL keep Reject first and focused.

#### Scenario: Diff in the card
- **WHEN** an approval card for an edit appears
- **THEN** it shows the path, the removed lines marked as removed, the added lines marked as added, and the Approve and Reject buttons with Reject focused

#### Scenario: Marks without colour
- **WHEN** the card is shown in a high-contrast or single-colour theme
- **THEN** added and removed lines are still told apart by a mark at the start of each line

#### Scenario: Cut diff
- **WHEN** the diff was cut for length
- **THEN** the card says how many more lines the change has

#### Scenario: File text is not rendered as markup
- **WHEN** a changed line contains text that looks like HTML or markdown
- **THEN** it is shown as plain text

#### Scenario: Survives hiding the tab
- **GIVEN** an approval card with a diff is waiting
- **WHEN** the user hides the chat view and shows it again
- **THEN** the same diff is shown and the request can still be answered

### Requirement: Show the command in the approval card
The system SHALL show a requested command inside the approval card as plain text in its own block that keeps line breaks and spacing, in full and never shortened, together with the folder it runs in, the time limit, a line saying it runs on the user's computer with the user's permissions, and a line saying where its output is sent. The card SHALL follow the editor theme and SHALL keep Reject first and focused. The card SHALL NOT show the command's output.

#### Scenario: Command in the card
- **WHEN** an approval card for `npm test` appears
- **THEN** it shows the command in a text block, the folder, the time limit, the line that it runs on the user's computer, the provider and host for the output, and the Approve and Reject buttons with Reject focused

#### Scenario: Several lines
- **WHEN** the command has several lines and indented parts
- **THEN** the block shows every line with its indentation

#### Scenario: Markup is plain text
- **WHEN** the command contains text that looks like HTML or markdown
- **THEN** it is shown as plain text and creates no elements

#### Scenario: Long command
- **WHEN** the command is longer than the block is tall
- **THEN** the block scrolls and the whole command can be read

#### Scenario: Survives hiding the tab
- **GIVEN** an approval card for a command is waiting
- **WHEN** the user hides the chat view and shows it again
- **THEN** the same command is shown and the request can still be answered

#### Scenario: Output is not shown
- **WHEN** an approved command has run
- **THEN** its tool card shows what ran and how it ended, not its output

### Requirement: Show when calls are approved without asking
The system SHALL show, while any auto-approve setting is on, a bar above the message box that says which kinds of call are approved without asking, with a button "Ask me every time" that makes every call ask and, while paused, says so with a button to turn auto-approve back on. The card of a call approved automatically SHALL say "Approved automatically". The bar SHALL follow the editor theme and SHALL be reachable by keyboard.

#### Scenario: Bar with a pause button
- **GIVEN** automatic approval of edits is on
- **THEN** the bar says that edits are approved without asking, and has the button "Ask me every time"

#### Scenario: Paused
- **WHEN** the user presses "Ask me every time"
- **THEN** the bar says that every call will ask, and has a button to resume

#### Scenario: No bar when nothing is on
- **GIVEN** no auto-approve setting is on
- **THEN** no bar is shown

#### Scenario: Marked card
- **WHEN** a command is approved automatically
- **THEN** its card shows "Approved automatically" next to its state

#### Scenario: Survives hiding the tab
- **GIVEN** auto-approve is paused
- **WHEN** the user hides the chat view and shows it again
- **THEN** the bar still says it is paused

### Requirement: Show and use the saved conversations
The system SHALL provide a History button next to New chat that shows the saved conversations of this workspace, most recent first, each with its title, when it was last updated, and how many messages it holds. From the list the user SHALL be able to open a conversation, delete one, delete all (asking a second time before deleting), and go back to the conversation they were in. The list SHALL say so when nothing is saved and when saving is off.

#### Scenario: Open the list
- **GIVEN** two saved conversations
- **WHEN** the user presses History
- **THEN** both are listed with title, time, and message count, and a way back

#### Scenario: Open a conversation
- **WHEN** the user opens one from the list
- **THEN** the list closes and the conversation is shown, ready to continue

#### Scenario: Delete all asks twice
- **WHEN** the user presses "Delete all"
- **THEN** a confirmation is asked, and nothing is deleted until it is confirmed

#### Scenario: Nothing saved
- **GIVEN** no conversation is saved
- **WHEN** the user presses History
- **THEN** the list says that no conversation is saved yet

#### Scenario: Saving is off
- **GIVEN** `mittrCoder.history.enabled` is off
- **WHEN** the user presses History
- **THEN** the list says that saving is off and how to turn it on

#### Scenario: Back
- **WHEN** the user presses the way back
- **THEN** the conversation they were in is shown unchanged

#### Scenario: A reply is running
- **GIVEN** the assistant is replying
- **THEN** conversations cannot be opened or deleted from the list until it finishes or is stopped

#### Scenario: Survives hiding the tab
- **GIVEN** the list is open
- **WHEN** the user hides the chat view and shows it again
- **THEN** the list is still open

### Requirement: The user picks the mode in the chat
The system SHALL show the current mode in the chat panel and let the user choose Code, Architect or Debug. The choice SHALL be disabled while a reply is running, SHALL survive hiding and showing the chat view, and SHALL return to Code on New chat. The control SHALL be usable with the keyboard and SHALL have an accessible name.

#### Scenario: Choose a mode
- **WHEN** the user chooses Architect
- **THEN** the panel shows Architect and the next message is sent in that mode

#### Scenario: Locked while running
- **GIVEN** a reply is running
- **THEN** the mode control is disabled

#### Scenario: Tab hidden and shown
- **GIVEN** the mode is Debug
- **WHEN** the chat view is hidden and shown again
- **THEN** the mode is still Debug

#### Scenario: New chat
- **GIVEN** the mode is Architect
- **WHEN** the user starts a new chat
- **THEN** the mode is Code

## ADDED Requirements

### Requirement: The chat has an icon and is usable at sidebar width
The extension SHALL have an icon in the Activity Bar for the chat and an icon for the Extensions list, and the chat SHALL be usable at the width of a sidebar, about 320 pixels and up: no horizontal scrolling of the page, every control reachable, and long text, paths and code wrapped or scrolled inside their own blocks.

#### Scenario: The Activity Bar icon
- **WHEN** the extension is installed
- **THEN** the Mittr Code icon is in the Activity Bar, and it follows the theme's icon colors

#### Scenario: A narrow sidebar
- **WHEN** the chat is shown at a width of 320 pixels
- **THEN** the page does not scroll sideways and the top bar, the message box, the mode and model controls, an approval card with a diff, and the history list are all fully usable
