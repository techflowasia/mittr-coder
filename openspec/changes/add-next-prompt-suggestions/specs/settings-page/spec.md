# Spec Delta

## Purpose

Adds one setting to the Settings page: the switch for suggested next prompts.

## ADDED Requirements

### Requirement: Suggested prompts have a switch on the page
The system SHALL show, in the Behavior group, a switch for `suggestions.enabled`, off by default, with a line saying that each completed reply uses one extra request and that the latest message and reply are sent to the same provider as the chat. Changing it SHALL NOT need the host's confirmation, because it sends text only where the chat already sends it.

#### Scenario: Turn on
- **GIVEN** the switch is off
- **WHEN** the user turns it on
- **THEN** the value is on and no dialog is shown

#### Scenario: Turn off
- **WHEN** the user turns it off
- **THEN** it is off at once, shown suggestions disappear, and no dialog is shown

#### Scenario: Statement of cost
- **WHEN** the user looks at the switch
- **THEN** the line next to it names the extra request and what is sent

### Requirement: Only the user's own value counts for suggestions
The system SHALL write `suggestions.enabled` to the user's own level only and SHALL ignore any value a workspace sets for it, so a workspace cannot turn suggestions on.

#### Scenario: Written at the user level
- **WHEN** the user changes the switch
- **THEN** only the user's own value is written

#### Scenario: Not from the workspace
- **GIVEN** a workspace file sets the key to on
- **WHEN** a reply completes
- **THEN** no request for suggestions is made, because only the user's own value counts

### Requirement: The suggestions switch is not changed while a reply runs
The system SHALL refuse a change to `suggestions.enabled` while a reply is running, with a reason, and SHALL write nothing.

#### Scenario: Refused while running
- **GIVEN** a reply is running
- **WHEN** a change is sent for this key
- **THEN** it is refused with a reason and nothing is written
