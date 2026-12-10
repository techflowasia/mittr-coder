# Spec Delta

## MODIFIED Requirements

### Requirement: Conversations are saved automatically
The system SHALL save the conversation of the chat to the editor's storage for the current workspace, after each reply (including a reply that was stopped or failed), when the user presses New chat, and when the chat session ends (for example, the editor window is closed). Nothing SHALL be saved to the workspace folder itself. A conversation with no messages SHALL NOT be saved.

#### Scenario: Saved after a reply
- **GIVEN** history is on
- **WHEN** the assistant finishes a reply
- **THEN** the conversation is saved

#### Scenario: Saved after a stopped reply
- **WHEN** the user presses Stop in the middle of a reply
- **THEN** the conversation as it stands is saved, and nothing that was waiting or running is left in it as waiting or running

#### Scenario: Saved when the tab closes
- **GIVEN** a conversation with two turns
- **WHEN** the editor window is closed
- **THEN** the conversation is saved

#### Scenario: Empty conversation
- **WHEN** the user presses New chat before sending anything
- **THEN** nothing is saved

#### Scenario: Not in the repository
- **WHEN** a conversation is saved
- **THEN** no file is created in the workspace folder

### Requirement: Delete
The system SHALL let the user delete one saved conversation or all of them, removing the files from disk. Deleting the conversation that is open SHALL leave the chat as it is, and a later save SHALL save it again as a new entry only if the user keeps talking.

#### Scenario: Delete one
- **WHEN** the user deletes a conversation from the list
- **THEN** its file is removed and it is no longer listed

#### Scenario: Delete all
- **WHEN** the user deletes all after confirming
- **THEN** every saved conversation of this workspace is removed

#### Scenario: Delete the open one
- **GIVEN** the conversation in the chat is saved
- **WHEN** the user deletes it from the list
- **THEN** the chat still shows it, and it is saved again only after the next reply
