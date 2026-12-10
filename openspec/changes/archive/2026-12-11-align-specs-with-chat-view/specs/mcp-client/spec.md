# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Servers stop when the tab closes`
- TO: `### Requirement: Servers stop when the chat session ends`

## MODIFIED Requirements

### Requirement: Servers stop when the chat session ends
The system SHALL stop every server when the chat session ends (for example, the editor window is closed), and when its entry is removed or changed: first by closing its input, then, if it has not ended in 2 seconds, by asking it to end, and finally by killing its process group.

#### Scenario: Tab closed
- **GIVEN** a server is running
- **WHEN** the editor window is closed
- **THEN** the server and everything it started are stopped

#### Scenario: Entry removed
- **GIVEN** a running server whose entry the user removes
- **WHEN** the next turn starts
- **THEN** the server is stopped and its tools are no longer offered
