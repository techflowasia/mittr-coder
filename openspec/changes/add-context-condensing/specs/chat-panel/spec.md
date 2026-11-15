# Spec Delta

## ADDED Requirements

### Requirement: Tell the user when the conversation was condensed
The system SHALL show a neutral notice in the conversation, not an error, each time the conversation sent to the model was condensed. The notice SHALL say what was done (results shortened, earlier messages summarized), the size estimate before and after against the context window, and that a summary used one extra request when one was made. The messages and cards already on screen SHALL stay as they are.

#### Scenario: Notice
- **WHEN** a turn condenses the conversation
- **THEN** a notice appears with what was done and the estimate before and after, styled differently from an error

#### Scenario: The screen keeps its messages
- **WHEN** a conversation is condensed
- **THEN** every message and card shown before is still shown

### Requirement: Tell the user when the conversation is too long
The system SHALL, when a turn ends because the conversation cannot fit the context window, show a plain message saying so, with the estimate and the window, and that the user can start a new chat or raise `mittrCoder.contextWindow`.

#### Scenario: Too long
- **WHEN** a turn ends because the conversation cannot fit the window
- **THEN** a message says it is too long and offers a new chat or a larger `mittrCoder.contextWindow`
