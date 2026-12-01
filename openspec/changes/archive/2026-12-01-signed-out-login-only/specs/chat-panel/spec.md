# Spec Delta

## MODIFIED Requirements

### Requirement: Setup guidance
The system SHALL, when the selected provider cannot be used because the API key is missing, the model is empty, or a required base URL is missing, show what is missing in the chat with an action to fix it, and SHALL NOT send the message. When the selected provider is `mittr`, the editor offers sign-in, and the person is not signed in, the system SHALL show only a Login button in place of the chat interface, and SHALL NOT send any message.

#### Scenario: Missing key
- **GIVEN** the Anthropic provider is selected and no key is stored
- **WHEN** the user sends a message
- **THEN** the chat shows that an API key is needed with a button that starts the set-key flow, and no request goes to the provider

#### Scenario: Missing base URL
- **GIVEN** the OpenAI-compatible provider is selected and no base URL is configured anywhere
- **WHEN** the user sends a message
- **THEN** the chat says the base URL is missing and names the setting to fill in

#### Scenario: Not signed in
- **GIVEN** the `mittr` provider is selected in the editor and there is no session
- **WHEN** the chat view is shown
- **THEN** it shows only a Login button that starts the sign-in flow, with no top bar, history, banner, account bar, composer, or mode and model controls, and no request goes to the gateway

#### Scenario: Signing in restores the chat
- **GIVEN** the Login-only view is shown
- **WHEN** the sign-in completes and the host reports the person as signed in
- **THEN** the normal chat interface is shown with the person's display name and a way to sign out

#### Scenario: Signed in
- **GIVEN** the `mittr` provider is selected and a session exists
- **THEN** the chat shows the person's display name and a way to sign out, and shows no token

#### Scenario: Other providers and browsers keep the full interface
- **GIVEN** a provider other than `mittr` is selected, or the chat is open in a browser through `mittr serve`
- **THEN** the full interface is shown whether or not a Mittr session exists
