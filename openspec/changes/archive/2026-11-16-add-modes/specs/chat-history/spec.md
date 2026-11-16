## ADDED Requirements

### Requirement: A saved conversation keeps its mode
The system SHALL save the mode with a conversation and SHALL restore it when the conversation is opened from the list. A saved conversation with no mode, or a mode the system does not know, SHALL open in Code and SHALL still open.

#### Scenario: Mode restored
- **GIVEN** a conversation saved in Debug
- **WHEN** the user opens it from the list
- **THEN** the mode is Debug

#### Scenario: Older conversation
- **GIVEN** a conversation saved before modes existed
- **WHEN** the user opens it
- **THEN** it opens in Code

#### Scenario: Unknown mode in a file
- **GIVEN** a saved file whose mode is not one of the known modes
- **WHEN** the user opens it
- **THEN** it opens in Code
