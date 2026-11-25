# Spec Delta

## MODIFIED Requirements

### Requirement: Choose provider and model
The system SHALL show the current provider and model in the chat and let the user change them from the chat. The choice SHALL apply to the next message and SHALL keep the conversation so far. Provider options are the supported providers; for the `mittr` provider the model is chosen from the list the person's catalog offers, shown by label, and for the other providers the model is entered as text with the previously used values offered as suggestions. In VS Code, when no provider is explicitly configured, the provider SHALL default to `mittr`. An explicitly configured provider SHALL be preserved. A model initially read from settings for `mittr` SHALL be reconciled with a successfully loaded account catalog: a matching alias SHALL be retained and a non-matching value SHALL be cleared so the user can choose a model.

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
- **THEN** no model is selected and the user can choose one from the catalog

#### Scenario: Catalog loading fails
- **GIVEN** a configured model has not yet been reconciled with the Mittr catalog
- **WHEN** loading the catalog fails
- **THEN** the model is not cleared solely because of the failure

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
