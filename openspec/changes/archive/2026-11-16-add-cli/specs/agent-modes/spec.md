## ADDED Requirements

### Requirement: The prompt names only the tools that are offered
The system SHALL name in the assistant's prompt only tools that are offered in that turn, including when the host has no way to report the editor's problems. A host without diagnostics SHALL NOT offer that tool, and the prompt SHALL NOT mention it or advise using it.

#### Scenario: Host without diagnostics
- **GIVEN** a host that cannot report the editor's problems
- **WHEN** a turn starts in any mode
- **THEN** the prompt names the other read tools and not the diagnostics tool

#### Scenario: Host with diagnostics
- **GIVEN** the editor extension, which can report problems
- **WHEN** a turn starts
- **THEN** the prompt names the diagnostics tool as before
