## ADDED Requirements

### Requirement: The Mittr provider has no API key
The system SHALL NOT ask for, store or use an API key for the `mittr` provider. Its credential is the session described in the `mittr-sign-in` capability, which is kept in secret storage under its own name and is not shared with any other provider.

#### Scenario: Set key does not offer mittr
- **WHEN** the user runs "Mittr Code: Set API Key" or "Mittr Code: Clear API Key"
- **THEN** the provider choice lists only providers that use a key

#### Scenario: Status for mittr
- **GIVEN** a signed-in session and no API keys
- **WHEN** the tab asks for provider status
- **THEN** it learns that a credential is present for `mittr` and the person's display name, and no key or token material
