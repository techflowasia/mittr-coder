# Spec Delta

## MODIFIED Requirements

### Requirement: A pending request ends cleanly
The system SHALL close a pending request when the user stops the turn, starts a new chat, or the chat session ends (for example, the editor window is closed). The waiting call SHALL then end with a cancelled result, the turn SHALL end with done reason `cancelled`, and no error SHALL be shown.

#### Scenario: Stop while waiting
- **GIVEN** a request is pending
- **WHEN** the user presses Stop
- **THEN** the request closes, the call is recorded as cancelled, and the turn ends without an error

#### Scenario: New chat while waiting
- **GIVEN** a request is pending
- **WHEN** the user starts a new chat
- **THEN** the request closes and the conversation is empty

#### Scenario: Tab closed while waiting
- **GIVEN** a request is pending
- **WHEN** the editor window is closed
- **THEN** the request closes and the turn is cancelled
