## MODIFIED Requirements

### Requirement: Choose provider and model
The system SHALL show the current provider and model in the chat and let the user change them from the chat. The choice SHALL apply to the next message and SHALL keep the conversation so far. Provider options are the supported providers; for the `mittr` provider the model is chosen from the list the person's catalog offers, shown by label, and for the other providers the model is entered as text with the previously used values offered as suggestions.

#### Scenario: Switch model between turns
- **GIVEN** a completed turn with model "m1"
- **WHEN** the user selects model "m2" and sends a message
- **THEN** the request uses "m2" and carries the earlier messages

#### Scenario: Defaults from settings
- **GIVEN** settings define provider and model
- **WHEN** the chat view opens
- **THEN** it shows those values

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
- **THEN** the model is a text box with the previously used values as suggestions

### Requirement: Setup guidance
The system SHALL, when the selected provider cannot be used because the API key is missing, the person is not signed in, the model is empty, or a required base URL is missing, show what is missing in the chat with an action to fix it, and SHALL NOT send the message.

#### Scenario: Missing key
- **GIVEN** the Anthropic provider is selected and no key is stored
- **WHEN** the user sends a message
- **THEN** the chat shows that an API key is needed with a button that starts the set-key flow, and no request goes to the provider

#### Scenario: Missing base URL
- **GIVEN** the OpenAI-compatible provider is selected and no base URL is configured anywhere
- **WHEN** the user sends a message
- **THEN** the chat says the base URL is missing and names the setting to fill in

#### Scenario: Not signed in
- **GIVEN** the `mittr` provider is selected and there is no session
- **WHEN** the user sends a message
- **THEN** the chat shows that signing in is needed with a Sign in button that starts the sign-in flow, and no request goes to the gateway

#### Scenario: Signed in
- **GIVEN** the `mittr` provider is selected and a session exists
- **THEN** the chat shows the person's display name and a way to sign out, and shows no token

## ADDED Requirements

### Requirement: The chat tells the user when a reply was cut off
The system SHALL show a neutral notice in the conversation, not an error, when the model's reply ended at its output limit, saying that the reply was cut and that the user can ask it to continue.

#### Scenario: Cut-off notice
- **WHEN** a reply ends with the finish reason "length"
- **THEN** a notice appears after the reply saying it was cut and that the user can ask to continue, styled differently from an error
