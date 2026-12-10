# ask-user-tool Specification

## Purpose
Defines the `ask_user` tool, which lets the assistant put a question to the user in the middle of a turn and carry on with the answer, so it can clear up what it cannot safely guess instead of acting on an assumption.

## Requirements

### Requirement: Ask the user a question
The system SHALL provide an `ask_user` tool that shows the user a question, with optional suggested answers, and returns the user's answer to the assistant as the result of the call. The user SHALL be able to give an answer of their own as well as pick a suggestion. The tool SHALL be offered to the assistant only when the host can ask the user.

#### Scenario: Free-text answer
- **WHEN** the assistant asks "Which environment should I check?" and the user types "staging"
- **THEN** the assistant receives a result saying the user answered "staging", and the turn continues

#### Scenario: Suggested answer
- **GIVEN** the assistant asked with the suggestions "staging" and "production"
- **WHEN** the user picks "production"
- **THEN** the assistant receives a result saying the user answered "production"

#### Scenario: Host that cannot ask
- **GIVEN** a host that provides no way to ask the user
- **WHEN** a turn starts
- **THEN** `ask_user` is not offered to the assistant

### Requirement: The user may decline to answer
The system SHALL let the user decline to answer a question. The assistant SHALL then receive a result saying the user chose not to answer, and the turn SHALL continue.

#### Scenario: Decline
- **GIVEN** a question is waiting for an answer
- **WHEN** the user declines to answer
- **THEN** the assistant receives a result saying the user chose not to answer and gets another chance to respond

### Requirement: Questions and answers have limits
The system SHALL limit a question to 500 characters, the suggestions to 5 entries of at most 80 characters each, and the user's answer to 2,000 characters. Anything over a limit SHALL be cut, the cut SHALL be marked on what the user sees, and the assistant SHALL be told in the result that its question was shortened or that the answer was cut.

#### Scenario: Long question
- **WHEN** the assistant asks a question longer than 500 characters
- **THEN** the user sees it cut at 500 characters with a mark that it was shortened, and the result tells the assistant its question was shortened

#### Scenario: Many suggestions
- **WHEN** the assistant offers 8 suggested answers
- **THEN** the user sees the first 5

#### Scenario: Long answer
- **WHEN** the user submits an answer longer than 2,000 characters
- **THEN** the assistant receives the first 2,000 characters and is told the answer was cut

#### Scenario: Empty question
- **WHEN** the assistant asks with an empty question
- **THEN** the call returns a failed result saying a question is required, and the user is not asked

### Requirement: Stop ends a waiting question
The system SHALL end a question that is waiting for an answer when the user stops the turn, starts a new chat, or the chat session ends (for example, the editor window is closed), in the same way as any other pending request.

#### Scenario: Stop while a question waits
- **GIVEN** a question is waiting for an answer
- **WHEN** the user presses Stop
- **THEN** the question closes, the call is recorded as cancelled, and the turn ends without an error

### Requirement: The assistant is told not to ask for secrets
The system SHALL include in the instructions it gives the assistant a rule that it must never ask the user for passwords, tokens, API keys, or other secrets, and that it should use `ask_user` only for questions it needs answered to do the task.

#### Scenario: Instructions
- **WHEN** a turn starts with `ask_user` available
- **THEN** the instructions given to the assistant say it must never ask the user for secrets
