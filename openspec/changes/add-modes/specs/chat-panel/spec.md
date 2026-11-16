## ADDED Requirements

### Requirement: The user picks the mode in the chat
The system SHALL show the current mode in the chat panel and let the user choose Code, Architect or Debug. The choice SHALL be disabled while a reply is running, SHALL survive hiding and showing the tab, and SHALL return to Code on New chat. The control SHALL be usable with the keyboard and SHALL have an accessible name.

#### Scenario: Choose a mode
- **WHEN** the user chooses Architect
- **THEN** the panel shows Architect and the next message is sent in that mode

#### Scenario: Locked while running
- **GIVEN** a reply is running
- **THEN** the mode control is disabled

#### Scenario: Tab hidden and shown
- **GIVEN** the mode is Debug
- **WHEN** the tab is hidden and shown again
- **THEN** the mode is still Debug

#### Scenario: New chat
- **GIVEN** the mode is Architect
- **WHEN** the user starts a new chat
- **THEN** the mode is Code
