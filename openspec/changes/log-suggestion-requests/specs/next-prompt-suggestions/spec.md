## ADDED Requirements

### Requirement: Suggestion request starts are logged without conversation data
When a suggestion request starts, the system SHALL emit a fixed diagnostic to the host log if available. In VS Code the diagnostic SHALL reach the Mittr Code Output channel. The diagnostic SHALL NOT contain conversation text, provider responses, credentials, or model identifiers. No start diagnostic SHALL be emitted when no suggestion request starts.

#### Scenario: Eligible request starts
- **WHEN** an eligible reply triggers a suggestion request
- **THEN** one request-start diagnostic is emitted without conversation text or credentials

#### Scenario: Request suppressed
- **WHEN** suggestions are disabled or a reply is ineligible and no suggestion request starts
- **THEN** no request-start diagnostic is emitted

#### Scenario: Editor output
- **WHEN** a suggestion request starts in the VS Code extension
- **THEN** the request-start diagnostic is written to the Mittr Code Output channel
