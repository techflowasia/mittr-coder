# Spec Delta

## MODIFIED Requirements

### Requirement: Ask me every time
The system SHALL offer, in the bar, a button that makes every later call in this chat ask the user, at once, and a button to turn auto-approve back on. The pause SHALL last until the chat session ends (for example, the editor window is closed); hiding the chat view SHALL NOT end it. A request that is already waiting SHALL stay waiting.

#### Scenario: Pause
- **GIVEN** automatic approval of edits is on
- **WHEN** the user presses "Ask me every time" and the assistant then edits a file
- **THEN** the user is asked

#### Scenario: Resume
- **GIVEN** auto-approve is paused
- **WHEN** the user presses the resume button
- **THEN** later calls are approved in advance again where the settings allow

#### Scenario: Waiting request
- **GIVEN** a request is waiting for the user
- **WHEN** the user presses "Ask me every time"
- **THEN** the request is still waiting and still needs an answer

#### Scenario: Settings change while open
- **GIVEN** the chat is open
- **WHEN** the user turns a setting off
- **THEN** the next call asks

#### Scenario: Hiding the chat view keeps the pause
- **GIVEN** auto-approve is paused
- **WHEN** the user hides the chat view and shows it again
- **THEN** auto-approve is still paused
