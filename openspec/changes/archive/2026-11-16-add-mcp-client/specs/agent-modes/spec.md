## ADDED Requirements

### Requirement: MCP tools exist only in Code mode
The system SHALL offer the tools of MCP servers only in Code mode. In Architect and Debug mode, and to a sub-agent, they SHALL NOT be offered and a call to one SHALL fail as an unknown tool, and no server SHALL be started for those turns.

#### Scenario: Code mode
- **GIVEN** a server is connected and the mode is Code
- **WHEN** a turn starts
- **THEN** the provider request offers the server's tools

#### Scenario: Architect mode
- **GIVEN** a connected server and the mode is Architect
- **WHEN** the assistant asks to call one of its tools
- **THEN** the call fails as an unknown tool and the user is not asked

#### Scenario: Sub-agent
- **GIVEN** a connected server
- **WHEN** a sub-agent starts
- **THEN** it is not offered any MCP tool
