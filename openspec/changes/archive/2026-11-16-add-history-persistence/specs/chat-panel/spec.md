# Spec Delta

## MODIFIED Requirements

### Requirement: New chat
The system SHALL provide a New chat button that clears the conversation and its attached context. If a reply is running it SHALL be cancelled first, and the conversation it leaves SHALL be saved when history is on.

#### Scenario: Start over
- **GIVEN** a conversation with two turns
- **WHEN** the user presses New chat
- **THEN** the conversation view is empty and the next message starts with no history

#### Scenario: The old one is kept
- **GIVEN** history is on and a conversation with two turns
- **WHEN** the user presses New chat
- **THEN** the conversation it left is in the list of saved conversations

## ADDED Requirements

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
- **WHEN** the user hides the tab and shows it again
- **THEN** the list is still open
