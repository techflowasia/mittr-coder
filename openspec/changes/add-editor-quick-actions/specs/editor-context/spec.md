## MODIFIED Requirements

### Requirement: Offer the active file and selection as context
The system SHALL show the active editor's file and, when text is selected, the selection as removable context chips in the message box area, updating as the user changes editors or selection. While a pinned selection from an editor quick action is present, the system SHALL show the pinned chips instead, and SHALL NOT offer the active file or selection chips. Nothing SHALL be sent to the model unless a chip is present at send time.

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

#### Scenario: Pinned selection replaces the live chips
- **GIVEN** a quick action pinned lines 10 to 20 of "src/app.ts"
- **WHEN** the user opens "src/other.ts" and selects lines 1 to 5
- **THEN** only the pinned "src/app.ts" lines 10-20 chip is shown, and no chip for "src/other.ts" is offered

## ADDED Requirements

### Requirement: Pinned selection from a quick action
The system SHALL hold the text, path and line range captured by an editor quick action as a pinned selection, shown as a removable chip with the problems chip (if any) beside it. It SHALL send that captured text, not the editor's current text, and SHALL keep it when the file is edited or the editor changes. The sent message SHALL show the pinned chips.

#### Scenario: Captured text is sent
- **GIVEN** a quick action pinned lines 10 to 20 of "src/app.ts"
- **WHEN** the user edits line 15 in the editor and then sends
- **THEN** the text captured when the action ran is sent, with "src/app.ts" lines 10-20

#### Scenario: Mentions still work
- **GIVEN** a pinned selection is shown
- **WHEN** the user mentions "@src/util.ts" and sends
- **THEN** both the pinned selection and the mentioned file are sent, within the shared limit

### Requirement: When pinned context is cleared
The system SHALL clear the pinned selection and its problems when the message is sent, when the user removes the selection chip, on New chat, and when a saved conversation is opened. Removing only the problems chip SHALL keep the selection. A new quick action SHALL replace the pinned context only when the message box is empty.

#### Scenario: Cleared after sending
- **GIVEN** a pinned selection was sent with a message
- **WHEN** the reply finishes
- **THEN** no pinned chip remains, and the active file and selection chips are offered again

#### Scenario: Removed by the user
- **GIVEN** a pinned selection and a problems chip are shown
- **WHEN** the user removes the selection chip
- **THEN** both pinned chips are gone, the active file and selection chips are offered again, and the prompt text stays in the message box

#### Scenario: Problems chip removed alone
- **GIVEN** a pinned selection and a problems chip are shown
- **WHEN** the user removes the problems chip and sends
- **THEN** the selection is sent and the problems are not

#### Scenario: New chat
- **GIVEN** a pinned selection is shown
- **WHEN** the user starts a new chat
- **THEN** the pinned chips are gone
