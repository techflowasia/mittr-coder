# Spec Delta

## ADDED Requirements

### Requirement: Show when calls are approved without asking
The system SHALL show, while any auto-approve setting is on, a bar above the message box that says which kinds of call are approved without asking, with a button "Ask me every time" that makes every call ask and, while paused, says so with a button to turn auto-approve back on. The card of a call approved automatically SHALL say "Approved automatically". The bar SHALL follow the editor theme and SHALL be reachable by keyboard.

#### Scenario: Bar with a pause button
- **GIVEN** automatic approval of edits is on
- **THEN** the bar says that edits are approved without asking, and has the button "Ask me every time"

#### Scenario: Paused
- **WHEN** the user presses "Ask me every time"
- **THEN** the bar says that every call will ask, and has a button to resume

#### Scenario: No bar when nothing is on
- **GIVEN** no auto-approve setting is on
- **THEN** no bar is shown

#### Scenario: Marked card
- **WHEN** a command is approved automatically
- **THEN** its card shows "Approved automatically" next to its state

#### Scenario: Survives hiding the tab
- **GIVEN** auto-approve is paused
- **WHEN** the user hides the tab and shows it again
- **THEN** the bar still says it is paused
