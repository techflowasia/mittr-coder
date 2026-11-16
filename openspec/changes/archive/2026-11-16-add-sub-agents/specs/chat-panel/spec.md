## ADDED Requirements

### Requirement: Sub-agent work is shown under its delegation
The system SHALL show the tool cards a sub-agent produces indented under the card of the delegation they belong to, in the order they happen, and SHALL make clear to assistive technology that they are steps of a sub-agent. The delegation card SHALL show the task on one line. Messages from the sub-agent SHALL NOT appear in the chat.

#### Scenario: Nested cards
- **GIVEN** a sub-agent reads "src/a.ts" and "src/b.ts"
- **WHEN** the chat shows the delegation
- **THEN** two read cards appear indented below the delegation card, each ending as done

#### Scenario: Request from a sub-agent
- **GIVEN** a sub-agent waits for approval to read ".env"
- **WHEN** the request card is shown
- **THEN** it says a sub-agent is asking
