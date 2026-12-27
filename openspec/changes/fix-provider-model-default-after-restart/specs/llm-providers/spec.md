# Spec Delta

## ADDED Requirements

### Requirement: Provider default respects active Mittr session
When no provider is explicitly configured in user or workspace settings, the system SHALL default to `mittr` if the user has an active Mittr session, otherwise `anthropic`.

#### Scenario: Default provider after restart with active Mittr session
- **GIVEN** a user has signed in to Mittr and has an active session
- **AND** no provider is explicitly configured in user or workspace settings
- **WHEN** the editor restarts or reloads
- **THEN** the provider defaults to `mittr`
- **AND** the model is restored from the user's last selection

#### Scenario: Default provider without explicit configuration and no session
- **GIVEN** no provider is explicitly configured in user or workspace settings
- **AND** no user has signed in to Mittr or the session has expired
- **WHEN** the controller initializes
- **THEN** the provider defaults to `anthropic`

#### Scenario: Explicit provider configuration overrides default
- **GIVEN** the user has explicitly configured `provider: anthropic` in their settings
- **WHEN** the controller initializes
- **THEN** the provider is `anthropic` regardless of Mittr session status

#### Scenario: Provider change persists across restart
- **GIVEN** a user changes the provider to `openai-compatible` in the chat
- **WHEN** the editor restarts
- **THEN** the provider remains `openai-compatible` as configured by the user