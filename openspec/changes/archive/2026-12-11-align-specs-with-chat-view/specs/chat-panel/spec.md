# Spec Delta

## MODIFIED Requirements

### Requirement: Open the Mittr Code chat view
The system SHALL show the chat in a view named "Chat" inside its own "Mittr Code" container in the Activity Bar, and SHALL provide a command that opens the Activity Bar container and puts the keyboard focus in the chat. There SHALL be only one chat: running the command while the chat is already shown only focuses it.

#### Scenario: Open from the command palette
- **WHEN** the user runs the "Mittr Code: Open Chat" command
- **THEN** the Chat view of the Mittr Code container opens in the sidebar showing the chat with a message box

#### Scenario: Open from the Activity Bar
- **WHEN** the user clicks the Mittr Code icon in the Activity Bar
- **THEN** the same chat view opens

#### Scenario: Already open
- **GIVEN** the chat view is open but another sidebar view is in front
- **WHEN** the user runs the open command again
- **THEN** the existing chat is brought to the front and no second chat is created

### Requirement: Conversation survives hiding the chat view
The system SHALL keep the conversation, a running reply, and the unsent draft when the chat view is hidden and shown again (another sidebar view in front, the sidebar collapsed, or the view moved), and SHALL end any running reply when the editor window is closed, after which the conversation is available only as a saved conversation.

#### Scenario: Switch views mid-reply
- **GIVEN** a reply is streaming
- **WHEN** the user switches to another sidebar view and comes back
- **THEN** the full conversation is shown, including the text that arrived while hidden, and the reply keeps streaming if not finished

#### Scenario: Close the window
- **GIVEN** a reply is streaming
- **WHEN** the editor window is closed
- **THEN** the reply is cancelled, and the next window shows the latest saved conversation when saved conversations are enabled and available, as described in "Restore the latest conversation after reload or sign-in", and starts an empty chat otherwise
