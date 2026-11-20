# Spec Delta

## MODIFIED Requirements

### Requirement: A mode limits the tools the assistant has
The system SHALL offer the assistant only the tools its mode allows, and SHALL NOT run a call to any other tool. Code allows every tool. Architect allows the tools that only read, the diagnostics tool, the question tool, handing a research task to a sub-agent, and loading a skill. Debug allows what Architect allows and running a command. A call to a tool the mode does not allow SHALL fail as an unknown tool without asking the user and without running anything, and the turn SHALL continue.

#### Scenario: Architect cannot edit
- **GIVEN** the mode is Architect
- **WHEN** the assistant asks to edit a file
- **THEN** the user is not asked, nothing changes, and the assistant receives a failed result saying the tool does not exist

#### Scenario: Architect cannot run commands
- **GIVEN** the mode is Architect
- **WHEN** the assistant asks to run a command
- **THEN** nothing runs and the user is not asked

#### Scenario: Debug can run a command with approval
- **GIVEN** the mode is Debug
- **WHEN** the assistant asks to run a command
- **THEN** the user is asked as in Code, and the command runs only if approved or covered by the user's own auto-approve entry

#### Scenario: Debug cannot edit
- **GIVEN** the mode is Debug
- **WHEN** the assistant asks to edit or create a file
- **THEN** the call fails as an unknown tool and no file changes

#### Scenario: Code has every tool
- **GIVEN** the mode is Code
- **WHEN** a turn starts
- **THEN** the provider request offers every tool the host has

#### Scenario: Auto-approve does not widen a mode
- **GIVEN** the user's settings approve edits automatically and the mode is Architect
- **WHEN** the assistant asks to edit a file
- **THEN** the call still fails as an unknown tool

#### Scenario: Every mode can delegate
- **GIVEN** the mode is Architect, Debug, or Code
- **WHEN** a turn starts
- **THEN** the provider request offers the tool that hands a task to a sub-agent

## ADDED Requirements

### Requirement: Every mode can load a skill
The system SHALL offer the tool that loads a skill in Code, Architect and Debug mode, where it is offered at all. Loading a skill only reads one file and changes nothing, so no mode removes it. A mode SHALL NOT widen what a loaded skill can lead to: a skill loaded in Architect SHALL NOT make an edit or a command available that the mode does not offer.

#### Scenario: Architect
- **GIVEN** the mode is Architect and a skill is listed
- **WHEN** a turn starts
- **THEN** the provider request offers the tool to load a skill, and the prompt names it

#### Scenario: Debug
- **GIVEN** the mode is Debug and a skill is listed
- **WHEN** a turn starts
- **THEN** the provider request offers the tool to load a skill

#### Scenario: A skill that says to edit, in Architect
- **GIVEN** the mode is Architect and a loaded skill says to edit a file
- **WHEN** the assistant asks to edit a file
- **THEN** the call fails as an unknown tool and the user is not asked
