# Spec Delta

## ADDED Requirements

### Requirement: Provider selection persists after restart with active session
When a user has an active Mittr session and restarts or reloads the editor, the provider selection SHALL default to `mittr` if no explicit provider is configured in user or workspace settings.

#### Scenario: Restart with active session and no explicit provider
- **GIVEN** a user has signed in to Mittr and has an active session
- **AND** no provider is explicitly configured in user or workspace settings
- **WHEN** the editor restarts or reloads
- **THEN** the provider defaults to `mittr`
- **AND** the model is restored from the user's last selection or the catalog default

#### Scenario: Restart with active session and explicit provider
- **GIVEN** a user has signed in to Mittr and has an active session
- **AND** the user has explicitly configured `provider: anthropic` in their settings
- **WHEN** the editor restarts or reloads
- **THEN** the provider remains `anthropic` as explicitly configured

#### Scenario: Restart without active session
- **GIVEN** no user has signed in to Mittr or the session has expired
- **AND** no provider is explicitly configured in user or workspace settings
- **WHEN** the editor restarts or reloads
- **THEN** the provider defaults to `anthropic`