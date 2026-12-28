# Next-prompt suggestions delta

## MODIFIED Requirements

### Requirement: Suggestions are enabled by default for signed-in Mittr users
In VS Code, the system SHALL honor an explicit user-level `suggestions.enabled` value. If unset, it SHALL enable suggestions only while the user is signed in to Mittr. Sign-in and reload SHALL NOT write, clear, or reset the stored preference or themselves trigger a suggestion request. While suggestions are off, the system SHALL NOT request or show suggestions.

#### Scenario: Default
- **GIVEN** no explicit user-level preference is set and the user is signed out
- **WHEN** an otherwise eligible reply completes
- **THEN** no suggestion request is made and no suggestion is shown

#### Scenario: Default after sign-in
- **GIVEN** no explicit user-level preference is set
- **WHEN** Mittr sign-in succeeds
- **THEN** suggestions are enabled without saving a preference or making a request at sign-in
- **AND** the next eligible reply triggers a suggestion request

#### Scenario: Default after signed-in reload
- **GIVEN** no explicit user-level preference is set and the user is signed in to Mittr
- **WHEN** VS Code reloads and restores the signed-in session
- **THEN** suggestions are enabled without saving a preference or making a request on reload
- **AND** the next eligible reply triggers a suggestion request

#### Scenario: Explicit opt-out survives sign-in
- **GIVEN** the user explicitly saved `suggestions.enabled` as `false` at the user level
- **WHEN** Mittr sign-in succeeds
- **THEN** the saved value remains `false` and suggestions stay off
- **AND** the next otherwise eligible reply makes no suggestion request and shows no suggestions

#### Scenario: Explicit opt-out survives signed-in reload
- **GIVEN** the user is signed in to Mittr and explicitly saved `suggestions.enabled` as `false` at the user level
- **WHEN** VS Code reloads and restores the signed-in session
- **THEN** the saved value remains `false` and suggestions stay off
- **AND** the next otherwise eligible reply makes no suggestion request and shows no suggestions

#### Scenario: Explicit opt-in still works while signed out
- **GIVEN** the user is signed out of Mittr, uses a configured chat provider, and explicitly saved `suggestions.enabled` as `true` at the user level
- **WHEN** an eligible reply completes
- **THEN** a suggestion request is made

#### Scenario: Turned off while shown
- **GIVEN** suggestions are shown
- **WHEN** the user turns the setting off
- **THEN** the suggestions disappear and any request still running is stopped

### Requirement: The cost and the data are stated
The system SHALL say, where the setting is shown, that each eligible completed reply can trigger one extra request to the model and that the latest user message and assistant reply are sent to the same provider as the chat.

#### Scenario: Setting text
- **WHEN** the user sees the setting, including when it is on by default
- **THEN** the cost and the data sent are stated next to it

## RENAMED Requirements

- FROM: `### Requirement: Suggestions are off unless the user turns them on`
- TO: `### Requirement: Suggestions are enabled by default for signed-in Mittr users`
