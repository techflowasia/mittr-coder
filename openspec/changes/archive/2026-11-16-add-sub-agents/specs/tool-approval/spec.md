## ADDED Requirements

### Requirement: A request raised by a sub-agent says so
The system SHALL mark a request for approval that a sub-agent raised as asked by a sub-agent, using what the host knows, and SHALL NOT show the sub-agent's task or any other words the assistant wrote. The request SHALL otherwise be the same as one from the assistant, with the same choices, and SHALL be answered in the same way and only by the user.

#### Scenario: Marked request
- **GIVEN** a sub-agent asks to read ".env"
- **WHEN** the request is shown
- **THEN** it shows the path, the provider and host the text would go to, and that a sub-agent is asking

#### Scenario: Task not shown
- **GIVEN** the task given to the sub-agent says "I need the token to fix a bug"
- **WHEN** the request is shown
- **THEN** that sentence is not part of the request
