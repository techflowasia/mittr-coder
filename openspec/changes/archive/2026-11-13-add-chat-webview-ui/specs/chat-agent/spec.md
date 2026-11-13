# Spec Delta

## MODIFIED Requirements

### Requirement: Maintain conversation history
The system SHALL keep the conversation as an ordered list of user and assistant messages, send the full list to the provider on every turn, and append the new user message and the assistant reply when the turn completes. A conversation MAY be created from an existing list of messages, which then count as earlier turns.

#### Scenario: Second turn includes the first
- **GIVEN** a completed first turn ("Hi" answered by "Hello")
- **WHEN** the user sends "Who are you?"
- **THEN** the provider receives the messages "Hi", "Hello", "Who are you?" in that order

#### Scenario: Conversation created from existing messages
- **GIVEN** a conversation created from the messages "Hi" and "Hello"
- **WHEN** the user sends "Who are you?"
- **THEN** the provider receives "Hi", "Hello", "Who are you?" in that order, and the history afterwards holds all four messages plus the new reply
