# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Mentions survive hiding the tab`
- TO: `### Requirement: Mentions survive hiding the chat view`

## MODIFIED Requirements

### Requirement: Mentions survive hiding the chat view
The system SHALL keep the mention chips when the chat view is hidden and shown again, and SHALL clear them with New chat.

#### Scenario: Switch tabs
- **GIVEN** a mention chip
- **WHEN** the user hides the chat view and shows it again
- **THEN** the chip is still there

#### Scenario: New chat
- **GIVEN** a mention chip
- **WHEN** the user presses New chat
- **THEN** the chip is gone
