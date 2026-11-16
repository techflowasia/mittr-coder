## ADDED Requirements

### Requirement: A saved conversation keeps sub-agent cards under their delegation
The system SHALL save which tool cards belong to which delegation, and SHALL show them nested again when the conversation is opened. A saved conversation made before sub-agents existed SHALL still open, and a card that names a delegation that is not in the file SHALL be shown as an ordinary card.

#### Scenario: Reopened
- **GIVEN** a saved conversation with a delegation and two cards belonging to it
- **WHEN** the user opens it
- **THEN** the two cards are nested under the delegation

#### Scenario: Older conversation
- **GIVEN** a conversation saved before sub-agents existed
- **WHEN** the user opens it
- **THEN** it opens as it was saved

#### Scenario: Unknown delegation
- **GIVEN** a saved card names a delegation that is not in the file
- **WHEN** the conversation is opened
- **THEN** the card is shown as an ordinary card
