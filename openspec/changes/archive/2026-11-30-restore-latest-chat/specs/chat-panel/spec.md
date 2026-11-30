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
- **WHEN** the user successfully signs in to Mittr
- **THEN** the current conversation is saved when eligible, then the most recently updated saved conversation is shown as the current chat; if no saved conversation can be restored, the current conversation remains open

#### Scenario: Do not replace an active conversation
- **GIVEN** the chat has an active current conversation in the current editor session
- **WHEN** the Mittr session is refreshed or its status changes without a new sign-in initialization
- **THEN** the current conversation remains open and is not replaced by a saved conversation

#### Scenario: No saved conversations
- **GIVEN** history is enabled for a trusted workspace but no valid saved conversations exist
- **WHEN** the chat is initialized after a reload
- **THEN** the chat starts empty

#### Scenario: No prior saved conversation at sign-in
- **GIVEN** history is enabled for a trusted workspace but no conversation was saved before the current chat
- **WHEN** the user successfully signs in to Mittr
- **THEN** the current chat is saved when eligible and remains open

#### Scenario: Current conversation cannot be saved at sign-in
- **GIVEN** history is enabled for a trusted workspace and the current conversation has messages that could not be saved
- **WHEN** the user successfully signs in to Mittr
- **THEN** the current conversation remains open and is not replaced by a saved conversation

#### Scenario: History unavailable or disallowed
- **GIVEN** history is disabled, no workspace folder is open, or the workspace is untrusted
- **WHEN** the chat is initialized after a reload or a successful sign-in
- **THEN** no saved conversation is read or restored; after a reload the chat starts empty, and after a sign-in the current conversation remains open

#### Scenario: Empty history does not create storage
- **GIVEN** history is enabled and allowed but no saved conversations exist
- **WHEN** the chat is initialized after a reload
- **THEN** the chat starts empty without creating or rewriting the history index

#### Scenario: Latest saved conversation cannot be read
- **GIVEN** the most recently updated saved conversation is invalid or cannot be opened
- **WHEN** the chat is initialized after a reload or successful sign-in
- **THEN** the system skips it and restores the next most recently updated valid conversation; if none can be restored, the chat starts empty after a reload and the current conversation remains open after a sign-in
