## MODIFIED Requirements

### Requirement: Undo is limited to what the assistant wrote
The system SHALL touch only files the assistant changed in that reply and only inside the workspace. It SHALL NOT undo commands or the effects of MCP tools, and the assistant SHALL NOT gain any way to delete files. When a command or an MCP tool ran in the reply, the user SHALL be told that they are not undone.

#### Scenario: Command in the reply
- **GIVEN** the assistant edited a file and ran a command in the same reply
- **WHEN** undo is offered
- **THEN** it says that the command is not undone

#### Scenario: MCP tool in the reply
- **GIVEN** the assistant edited a file and called an MCP tool in the same reply
- **WHEN** undo is offered
- **THEN** it says that the MCP tool's effects are not undone

#### Scenario: No delete for the assistant
- **WHEN** the assistant lists its tools
- **THEN** none of them deletes a file
