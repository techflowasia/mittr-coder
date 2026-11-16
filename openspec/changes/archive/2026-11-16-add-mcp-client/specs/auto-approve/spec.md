## ADDED Requirements

### Requirement: Calls to MCP servers are never approved in advance
The system SHALL NOT approve a call to a tool of an MCP server without a request to the user, whatever the user's settings say. Every such call SHALL ask, and an approval SHALL cover that one call only.

#### Scenario: Settings that approve everything else
- **GIVEN** the user's settings approve edits, new files, and listed commands
- **WHEN** the assistant calls a tool of an MCP server
- **THEN** the user is asked

#### Scenario: Same call again
- **GIVEN** the user approved a call to a tool
- **WHEN** the assistant makes the same call again
- **THEN** a new request is shown
