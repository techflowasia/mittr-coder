# Spec Delta

## MODIFIED Requirements

### Requirement: Choose provider and model
The system SHALL show the current provider and model in the chat and let the user change them. Changes apply to the next message without clearing the conversation. Mittr models are chosen by catalog label; other models accept text with prior-value suggestions. In VS Code, `mittr` is the default only when no provider is explicitly configured. After a successful catalog load, retain a configured Mittr model if its alias matches; otherwise select the first available catalog model if one exists. If the catalog is empty, leave the model unselected. When signed out, the Mittr model selector SHALL contain no catalog models. If no Mittr model is selected when the catalog has loaded successfully, VS Code SHALL select the first available catalog model. An existing valid selection SHALL be preserved. If the catalog is empty, the model SHALL remain unselected. When signed out, the Mittr model selector SHALL contain no catalog models; after a subsequent successful sign-in and catalog load, if no model is selected, VS Code SHALL select the first available model.

#### Scenario: Switch model between turns
- **GIVEN** a completed turn with model "m1"
- **WHEN** the user selects model "m2" and sends a message
- **THEN** the request uses "m2" and carries the earlier messages

#### Scenario: Defaults from settings
- **GIVEN** settings explicitly define a non-Mittr provider and model
- **WHEN** the chat view opens
- **THEN** it shows those values

#### Scenario: Default provider in VS Code
- **GIVEN** no provider is explicitly configured
- **WHEN** the VS Code chat view opens
- **THEN** the provider is `mittr`

#### Scenario: Configured Mittr model is available
- **GIVEN** `mittr` is selected and the configured model matches an alias in the account catalog
- **WHEN** the catalog loads during initialization or after sign-in
- **THEN** the matching model remains selected

#### Scenario: Configured model belongs to another provider
- **GIVEN** `mittr` is selected and the configured model does not match an alias in the account catalog
- **WHEN** the catalog loads successfully during initialization or after sign-in
- **THEN** the first catalog model is selected

#### Scenario: No model is selected after view reload
- **GIVEN** `mittr` is selected and the chat view reloads with no model selected
- **WHEN** the account catalog loads successfully and contains at least one model
- **THEN** the first catalog model is selected and the user can send a prompt

#### Scenario: Catalog loading fails
- **GIVEN** a configured model has not yet been reconciled with the Mittr catalog
- **WHEN** loading the catalog fails
- **THEN** the model is not cleared solely because of the failure and no fallback is selected

#### Scenario: Empty catalog
- **GIVEN** `mittr` is selected and no model is selected
- **WHEN** the catalog loads successfully with no available models
- **THEN** the model remains unselected and existing setup guidance is shown

#### Scenario: Model list is empty after sign-out
- **GIVEN** the user signs out while `mittr` is selected
- **WHEN** the model selector is displayed
- **THEN** it contains no catalog model options

#### Scenario: Default model is restored after signing in again
- **GIVEN** the user signed out with `mittr` selected and no model selected
- **WHEN** the user signs in again and the catalog loads successfully with available models
- **THEN** the first catalog model is selected

#### Scenario: Explicitly selected model is withdrawn
- **GIVEN** the user explicitly selected a Mittr model in the current session
- **WHEN** that model is no longer in the catalog
- **THEN** the selection remains visible as unavailable rather than being silently replaced

#### Scenario: Cannot change during a reply
- **GIVEN** a reply is running
- **WHEN** the user looks at the provider and model controls
- **THEN** they are disabled until the reply ends

#### Scenario: Catalog models for mittr
- **GIVEN** the `mittr` provider is selected and the catalog lists "MITTR Fast"
- **WHEN** the user opens the model control
- **THEN** it lists "MITTR Fast" by label, and choosing it sends the catalog's alias as the model

#### Scenario: Text box for other providers
- **GIVEN** the OpenAI-compatible provider is selected
- **WHEN** the user views the model control
- **THEN** the model is a text box with the previously used values as suggestions
