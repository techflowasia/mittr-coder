# Spec Delta

## MODIFIED Requirements

### Requirement: Checkpoints are kept in memory and bounded
The system SHALL keep checkpoints in memory only, for at most the last 10 replies with changes and within a size limit, dropping the oldest first. File text SHALL NOT be written to saved conversations or logs or sent to the chat UI. Checkpoints SHALL be dropped on New chat, on opening a saved conversation, and when the chat session ends (for example, the editor window is closed). The system SHALL say when a reply's changes are too large to undo.

#### Scenario: New chat
- **GIVEN** a reply changed files
- **WHEN** the user starts a new chat
- **THEN** there is nothing to undo

#### Scenario: Opening a saved conversation
- **GIVEN** a reply changed files
- **WHEN** the user opens a saved conversation
- **THEN** there is nothing to undo

#### Scenario: Too many
- **GIVEN** 11 replies each changed files
- **THEN** the oldest can no longer be undone

#### Scenario: Text stays out of the UI
- **WHEN** undo is offered
- **THEN** the chat UI receives only file paths and what undo will do for each, never file text
