# Spec Delta

## ADDED Requirements

### Requirement: Show tool activity
The system SHALL show each tool the assistant uses as a read-only card in the conversation, in the order it happened between the assistant's messages. A card SHALL show a short summary of what the tool does (for example which file is read or what text is searched) and its state: running, done, failed, refused, or cancelled. A failed or refused card SHALL show the reason. The card SHALL NOT show the content a tool returned.

#### Scenario: Tool in progress then done
- **WHEN** the assistant starts reading "src/app.ts" and the read finishes
- **THEN** a card showing "Read src/app.ts" appears as running and then changes to done, between the assistant's messages

#### Scenario: Failed tool
- **WHEN** a tool call fails because the file does not exist
- **THEN** its card shows the failed state with the reason

#### Scenario: Refused secret file
- **WHEN** the assistant asks to read ".env" and the system refuses
- **THEN** its card shows the refused state and says the file is excluded because it may contain secrets

#### Scenario: Cancelled tool
- **GIVEN** a tool is running
- **WHEN** the user presses Stop
- **THEN** its card shows the cancelled state

#### Scenario: Content is not shown
- **WHEN** a read tool returns the text of a file
- **THEN** the card shows no file text

### Requirement: Tool cards survive hiding the tab
The system SHALL keep tool cards and their states when the tab is hidden and shown again, the same as the rest of the conversation, and SHALL clear them with New chat.

#### Scenario: Switch tabs during tool use
- **GIVEN** a turn is using tools
- **WHEN** the user switches to another editor tab and comes back
- **THEN** all cards are shown with their current states and the turn keeps going if not finished

#### Scenario: New chat clears cards
- **GIVEN** a conversation with tool cards
- **WHEN** the user presses New chat
- **THEN** the cards are gone along with the rest of the conversation

### Requirement: Tell the user when a turn ends early
The system SHALL show a neutral notice in the conversation, not an error, when a turn stops because the step limit was reached, saying that the limit was reached and that the user can send a message to continue. A turn the user stopped SHALL end without an error message.

#### Scenario: Step limit notice
- **WHEN** a turn ends because the step limit was reached
- **THEN** a notice appears saying the step limit was reached and that sending a message continues, styled differently from an error

#### Scenario: Stopped by the user
- **WHEN** the user presses Stop during a turn that uses tools
- **THEN** the turn ends with no error message and the message box is ready for the next message
