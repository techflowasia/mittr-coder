# Spec Delta

## ADDED Requirements

### Requirement: Restore the latest conversation after reload or sign-in
When a VS Code chat view is initialized after a reload or a successful Mittr sign-in, the system SHALL restore the saved conversation most recently updated for the current workspace as the current chat, when history is enabled and available. It SHALL NOT replace an active current conversation during an ordinary session update.

#### Scenario: Restore latest after view reload
- **GIVEN** history is enabled and at least one valid conversation is saved for the trusted current workspace
- **WHEN** the chat view is initialized after a reload
- **THEN** the conversation most recently updated is shown as the current chat

#### Scenario: Restore latest after successful sign-in
- **GIVEN** history is enabled, the workspace is trusted, and saved conversations are available
- **WHEN** the user successfully signs in to Mittr and the chat is initialized for that signed-in session
- **THEN** the most recently updated saved conversation is shown as the current chat

#### Scenario: Do not replace an active conversation
- **GIVEN** the chat has an active current conversation in the current editor session
- **WHEN** the Mittr session is refreshed or its status changes without a new sign-in initialization
- **THEN** the current conversation remains open and is not replaced by a saved conversation

#### Scenario: No saved conversations
- **GIVEN** history is enabled for a trusted workspace but no valid saved conversations exist
- **WHEN** the chat is initialized after a reload or successful sign-in
- **THEN** the chat starts empty

#### Scenario: History unavailable or disallowed
- **GIVEN** history is disabled, no workspace folder is open, or the workspace is untrusted
- **WHEN** the chat is initialized after a reload or successful sign-in
- **THEN** no saved conversation is read or restored and the chat starts empty

#### Scenario: Latest saved conversation cannot be read
- **GIVEN** the most recently updated saved conversation is invalid or cannot be opened
- **WHEN** the chat is initialized after a reload or successful sign-in
- **THEN** the system skips it and restores the next most recently updated valid conversation, or starts empty if none can be restored
