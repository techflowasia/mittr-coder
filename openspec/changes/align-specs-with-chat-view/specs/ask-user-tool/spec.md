# Spec Delta

## MODIFIED Requirements

### Requirement: Stop ends a waiting question
The system SHALL end a question that is waiting for an answer when the user stops the turn, starts a new chat, or the chat session ends (for example, the editor window is closed), in the same way as any other pending request.

#### Scenario: Stop while a question waits
- **GIVEN** a question is waiting for an answer
- **WHEN** the user presses Stop
- **THEN** the question closes, the call is recorded as cancelled, and the turn ends without an error
