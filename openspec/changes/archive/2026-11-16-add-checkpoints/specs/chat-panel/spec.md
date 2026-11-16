## ADDED Requirements

### Requirement: The chat offers to undo the last changes
The system SHALL show, between replies, a bar naming the files the assistant changed in its newest reply with changes and what undo will do for each (restore, or delete a new file), with an Undo button. The bar SHALL be absent while a reply runs, when there is nothing to undo, and after the changes were undone. After an undo the chat SHALL tell the user which files were restored and which were left alone and why. The bar SHALL be usable with the keyboard and SHALL have an accessible name.

#### Scenario: Bar after a change
- **GIVEN** the assistant changed "src/app.ts" and created "notes/plan.md"
- **WHEN** the reply ends
- **THEN** the bar names both files, says one is restored and one is deleted, and offers Undo

#### Scenario: No bar while running
- **GIVEN** a reply is running
- **THEN** the bar is not shown

#### Scenario: Result shown
- **GIVEN** one of two files was changed by the user after the assistant's edit
- **WHEN** the user presses Undo
- **THEN** the chat says one file was restored and names the other as left alone, with the reason

#### Scenario: Command note
- **GIVEN** a command also ran in the reply
- **THEN** the bar says that commands are not undone
