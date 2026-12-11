# Spec Delta

## Purpose

Defines how the chat panel is laid out and how it behaves in the editor. This delta adds the Settings button to the top bar.

## ADDED Requirements

### Requirement: Settings button at the far left of the top bar
Where the host offers settings, the top bar SHALL show a gear button at its far left, before the title, while History and New chat stay at the right. The button SHALL have the accessible name "Settings", a hover title, and a pressed state that shows whether the page is open. Where the host does not offer settings the button SHALL NOT be shown.

#### Scenario: Position
- **WHEN** the chat opens in the editor
- **THEN** the gear is the first control of the top bar, before the title, and History and New chat are at the right

#### Scenario: Open state
- **GIVEN** the Settings page is open
- **THEN** the button is shown as pressed and its title says it closes the page

#### Scenario: No settings in this host
- **GIVEN** the host does not offer settings
- **THEN** the top bar shows no Settings button

#### Scenario: Keyboard
- **WHEN** the user tabs through the top bar
- **THEN** the Settings button is reached first and can be pressed with Enter or Space
