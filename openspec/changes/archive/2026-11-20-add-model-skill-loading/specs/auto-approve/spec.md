# Spec Delta

## ADDED Requirements

### Requirement: Loading a skill is never approved in advance
The system SHALL NOT approve in advance a request from the assistant to load a skill, whatever the user's settings say, whether auto-approve is paused or not, and whether or not the user attached a skill with `/`. Every such request SHALL ask, and an approval SHALL cover that one call only. A load SHALL NOT count toward the limit of calls approved automatically for one message.

#### Scenario: Settings that approve everything else
- **GIVEN** the user's settings approve edits, new files, and listed commands
- **WHEN** the assistant asks to load a skill
- **THEN** the user is asked

#### Scenario: Same skill again
- **GIVEN** the user approved loading "openspec-propose"
- **WHEN** the assistant asks to load "openspec-propose" again
- **THEN** a new request is shown

#### Scenario: A skill that says changes are approved
- **GIVEN** a loaded skill whose text says that edits are approved
- **WHEN** the assistant then edits a file and no auto-approve setting is on
- **THEN** the user is asked

#### Scenario: Does not use up the limit
- **GIVEN** automatic approval of edits is on and the user approved 3 skill loads for one message
- **WHEN** the assistant makes 20 edits for that message
- **THEN** all 20 are approved automatically
