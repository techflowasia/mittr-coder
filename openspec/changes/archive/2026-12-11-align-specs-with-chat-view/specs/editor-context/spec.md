# Spec Delta

## MODIFIED Requirements

### Requirement: Offer the active file and selection as context
The system SHALL show the active editor's file and, when text is selected, the selection as removable context chips in the message box area, updating as the user changes editors or selection. Nothing SHALL be sent to the model unless a chip is present at send time.

#### Scenario: Active file chip
- **GIVEN** a file "src/app.ts" is open and focused
- **WHEN** the chat is shown
- **THEN** a chip for "src/app.ts" is offered

#### Scenario: Selection chip
- **GIVEN** the user selected lines 10 to 20 of "src/app.ts"
- **WHEN** the chat is shown
- **THEN** a selection chip showing "src/app.ts" and lines 10-20 is offered

#### Scenario: Remove a chip
- **WHEN** the user removes the file chip and sends a message
- **THEN** the file content is not sent with that message

#### Scenario: No editor
- **GIVEN** no text editor is open
- **WHEN** the chat is shown
- **THEN** no context chips are offered

### Requirement: Excluded files
The system SHALL NOT attach files whose names indicate secrets (environment files such as `.env`, and key or certificate files), files outside the workspace, binary files, or non-file documents, and SHALL tell the user why no chip was offered.

#### Scenario: Environment file
- **GIVEN** the active editor shows ".env"
- **WHEN** the chat is shown
- **THEN** no chip is offered for it and the chat explains that the file is excluded

#### Scenario: Unsaved untitled document
- **GIVEN** the active editor is an untitled, unsaved document
- **WHEN** the chat is shown
- **THEN** no file chip is offered

#### Scenario: Selection in an excluded file
- **GIVEN** the active editor shows ".env" with text selected
- **WHEN** the chat is shown
- **THEN** no selection chip is offered either
