# api-key-storage Specification

## Purpose

Defines where provider API keys are kept and what the chat UI may know about them, so keys never end up in settings, logs, the webview, or conversation text.

## Requirements

### Requirement: Keys live in secret storage only
The system SHALL store each provider's API key only in the editor's secret storage, keyed per provider, and SHALL NOT write a key to settings, workspace files, logs, or the conversation.

#### Scenario: Save a key
- **WHEN** the user completes the set-key flow for the Anthropic provider with a key
- **THEN** the key is kept in secret storage and appears in no setting or file

#### Scenario: Keys are per provider
- **GIVEN** a key saved for Anthropic
- **WHEN** the OpenAI-compatible provider is selected
- **THEN** it does not use the Anthropic key

### Requirement: Set and clear commands
The system SHALL provide commands to set and to clear the key for a provider. Entering a key SHALL use a masked input. Cancelling or submitting an empty value SHALL change nothing.

#### Scenario: Set with masked input
- **WHEN** the user runs "Mittr Code: Set API Key" and picks a provider
- **THEN** an input box with masked characters asks for the key

#### Scenario: Cancelled input
- **WHEN** the user dismisses the input box without entering a value
- **THEN** any existing key is unchanged

#### Scenario: Clear a key
- **GIVEN** a key saved for a provider
- **WHEN** the user runs "Mittr Code: Clear API Key" for that provider
- **THEN** the key is removed and the chat shows that a key is needed

### Requirement: The UI never sees a key
The system SHALL give the webview only whether a key is stored for each provider and SHALL NOT send a key, any part of it, or a hash of it to the webview.

#### Scenario: Key status
- **GIVEN** a key saved for Anthropic and none for the OpenAI-compatible provider
- **WHEN** the chat asks for provider status
- **THEN** it learns "key present" for Anthropic and "key missing" for the other, and no key material

#### Scenario: Key typed in the chat box
- **WHEN** the user pastes something that looks like an API key into the message box and sends it
- **THEN** it is treated as an ordinary message and is not stored as a key

### Requirement: Keys do not leak through errors or logs
The system SHALL NOT include a key in any error shown in the chat or written to the extension's output or console, including provider failures that echo the key.

#### Scenario: Provider echoes the key
- **WHEN** a provider failure message contains the stored key
- **THEN** the message shown in the chat and in any log has the key removed

### Requirement: Optional key for local servers
The system SHALL allow the OpenAI-compatible provider to be used with no key when its base URL is a local address, and SHALL NOT report a missing key in that case.

#### Scenario: Local server without a key
- **GIVEN** the OpenAI-compatible provider with base URL "http://localhost:11434/v1" and no stored key
- **WHEN** the user sends a message
- **THEN** the message is sent without an authorization header and no key warning is shown

### Requirement: The Mittr provider has no API key
The system SHALL NOT ask for, store or use an API key for the `mittr` provider. Its credential is the session described in the `mittr-sign-in` capability, which is kept in secret storage under its own name and is not shared with any other provider.

#### Scenario: Set key does not offer mittr
- **WHEN** the user runs "Mittr Code: Set API Key" or "Mittr Code: Clear API Key"
- **THEN** the provider choice lists only providers that use a key

#### Scenario: Status for mittr
- **GIVEN** a signed-in session and no API keys
- **WHEN** the chat asks for provider status
- **THEN** it learns that a credential is present for `mittr` and the person's display name, and no key or token material
