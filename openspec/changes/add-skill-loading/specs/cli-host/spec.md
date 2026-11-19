# Spec Delta

## MODIFIED Requirements

### Requirement: Commands control the session
The system SHALL treat a line that starts with a single slash as a command, and any other line as a message. The commands SHALL be: help, a new chat, the mode, the model, adding and dropping a file, choosing a skill, undo, listing and opening saved conversations, stop, and quit. Undo SHALL list the files first and ask before it acts. A line that starts with two slashes SHALL be sent as a message that starts with one.

#### Scenario: Mode
- **WHEN** the user types `/mode architect`
- **THEN** the next message is sent in Architect mode

#### Scenario: Add a file
- **WHEN** the user types `/add src/app.ts`
- **THEN** the file is attached to the next message if the host accepts it, and a refused file is named with the reason

#### Scenario: Undo
- **GIVEN** the last reply changed a file
- **WHEN** the user types `/undo` and answers y
- **THEN** the file is put back and what was and was not undone is printed

#### Scenario: Unknown command
- **WHEN** the user types `/frobnicate`
- **THEN** it is reported as unknown and nothing is sent

#### Scenario: Skill name is not a command
- **GIVEN** a skill named "openspec-propose" is listed
- **WHEN** the user types `/openspec-propose`
- **THEN** it is reported as an unknown command, the skill is not attached, and nothing is sent

## ADDED Requirements

### Requirement: A skill can be listed and chosen in the terminal
The `/skill` command SHALL list the workspace's skills, each with its name and its description cut to one line, and attach nothing. `/skill` followed by the name of a listed skill SHALL attach that skill to the next message, and a second `/skill name` before sending SHALL replace the first and say so.

#### Scenario: List
- **GIVEN** the skills "openspec-propose" and "openspec-verify-change"
- **WHEN** the user types `/skill`
- **THEN** both are listed with their descriptions and nothing is attached

#### Scenario: Choose
- **WHEN** the user types `/skill openspec-propose`
- **THEN** the skill is attached to the next message and the terminal says so

#### Scenario: Replace
- **GIVEN** `/skill openspec-propose` was typed
- **WHEN** the user types `/skill openspec-verify-change`
- **THEN** only the second skill is attached and a line says the first was replaced

### Requirement: The terminal reports a skill it cannot attach
A name that is not listed, a skill the host refuses, and an untrusted folder SHALL each be reported with the reason and SHALL attach nothing. Names and descriptions SHALL be safe for a terminal.

#### Scenario: Unknown name
- **WHEN** the user types `/skill nope`
- **THEN** a line says there is no such skill and nothing is attached

#### Scenario: Untrusted folder
- **GIVEN** the folder is not trusted
- **WHEN** the user types `/skill`
- **THEN** a line says skills need a trusted folder and nothing is listed

#### Scenario: Escape characters in a description
- **GIVEN** a skill whose description holds a terminal escape sequence
- **WHEN** the skills are listed
- **THEN** no escape character reaches the terminal

#### Scenario: One shot
- **WHEN** the user runs `mittr -p "add dark mode"`
- **THEN** no skill is attached, because the one-shot mode has no way to choose one
