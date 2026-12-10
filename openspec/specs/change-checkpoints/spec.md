# change-checkpoints Specification

## Purpose
Defines how the changes the assistant makes to files in a reply are remembered and taken back: what is recorded, what undo does and refuses, what the assistant is told afterwards, and how long checkpoints are kept, so that the user can undo the newest reply's file changes without ever overwriting a change made by someone else.

## Requirements

### Requirement: Changes made in a reply are remembered
The system SHALL remember, for each reply in which the assistant changed or created files, what each file was before and what the assistant left it as. Only changes that really happened SHALL be remembered, whether the user approved them one by one or they were approved in advance. A reply that changed nothing SHALL leave nothing to undo, and a reply that was stopped or failed after changing files SHALL still leave its changes to undo.

#### Scenario: Approved edit
- **GIVEN** the user approved an edit to "src/app.ts"
- **WHEN** the reply ends
- **THEN** that reply's changes can be undone and name "src/app.ts"

#### Scenario: Rejected edit
- **GIVEN** the user rejected an edit
- **WHEN** the reply ends
- **THEN** there is nothing to undo

#### Scenario: Auto-approved change
- **GIVEN** the user's settings approve edits in advance
- **WHEN** the assistant edits a file
- **THEN** the change can be undone like any other

#### Scenario: Stopped after a change
- **GIVEN** the assistant changed a file and the user then pressed Stop
- **WHEN** the reply ends
- **THEN** the change can still be undone

#### Scenario: Same file twice
- **GIVEN** the assistant edited "src/app.ts" twice in one reply
- **WHEN** the reply ends
- **THEN** the file is listed once and undo restores its text from before the first edit

### Requirement: Undo puts the files back
The system SHALL let the user undo the changes of the newest reply that has any. Undo SHALL restore each edited file to its earlier text and delete each file the assistant created. Files held open in an editor SHALL be restored through the editor so the user can redo. Only the newest reply SHALL be undone each time; after it is undone, the next older one becomes the newest.

#### Scenario: Edit undone
- **GIVEN** the assistant changed "src/app.ts"
- **WHEN** the user undoes the changes
- **THEN** the file has the text it had before the assistant's edit

#### Scenario: Created file undone
- **GIVEN** the assistant created "notes/plan.md"
- **WHEN** the user undoes the changes
- **THEN** the file no longer exists

#### Scenario: Open file
- **GIVEN** the changed file is open in an editor
- **WHEN** the user undoes the changes
- **THEN** the editor shows the earlier text and the user can undo the undo in the editor

#### Scenario: Newest first
- **GIVEN** two replies each changed files
- **WHEN** the user undoes once
- **THEN** only the newer reply's changes are undone and the older reply's changes can then be undone

### Requirement: Undo never overwrites someone else's change
The system SHALL leave a file alone when its content is no longer what the assistant left it as, because the user or something else changed it afterwards, or because it was deleted or replaced. Such a file SHALL be named to the user with the reason, and the other files SHALL still be undone. A file SHALL be deleted only if its content is still exactly what the assistant wrote.

#### Scenario: Edited since
- **GIVEN** the user changed a line in a file after the assistant's edit
- **WHEN** the user undoes the changes
- **THEN** that file is left as it is, the user is told why, and the other files are restored

#### Scenario: Created file edited since
- **GIVEN** the user added text to a file the assistant created
- **WHEN** the user undoes the changes
- **THEN** the file is not deleted and the user is told

#### Scenario: Deleted since
- **GIVEN** a changed file was deleted afterwards
- **WHEN** the user undoes the changes
- **THEN** nothing is written for that file and the user is told

### Requirement: Undo is limited to what the assistant wrote
The system SHALL touch only files the assistant changed in that reply and only inside the workspace. It SHALL NOT undo commands or the effects of MCP tools, and the assistant SHALL NOT gain any way to delete files. When a command or an MCP tool ran in the reply, the user SHALL be told that they are not undone.

#### Scenario: Command in the reply
- **GIVEN** the assistant edited a file and ran a command in the same reply
- **WHEN** undo is offered
- **THEN** it says that the command is not undone

#### Scenario: MCP tool in the reply
- **GIVEN** the assistant edited a file and called an MCP tool in the same reply
- **WHEN** undo is offered
- **THEN** it says that the MCP tool's effects are not undone

#### Scenario: No delete for the assistant
- **WHEN** the assistant lists its tools
- **THEN** none of them deletes a file

### Requirement: The assistant is told about an undo
The system SHALL tell the assistant, with the user's next message, which files were put back and which were not, in text written by the host, so that it does not rely on changes that no longer exist.

#### Scenario: Next message after an undo
- **GIVEN** the user undid changes to "src/app.ts"
- **WHEN** the user sends the next message
- **THEN** the assistant is told that "src/app.ts" was put back as it was before its change

#### Scenario: Told once
- **GIVEN** the assistant was told about an undo
- **WHEN** the user sends another message
- **THEN** the note is not repeated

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
