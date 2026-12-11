# Spec Delta

## Purpose

Defines how the chat panel is laid out and how it behaves in the editor. This delta moves the Settings button next to History and makes the top bar and the message box controls usable at the narrowest sidebar the editor allows.

## RENAMED Requirements

- FROM: `### Requirement: Settings button at the far left of the top bar`
- TO: `### Requirement: Settings button next to History in the top bar`

## MODIFIED Requirements

### Requirement: Settings button next to History in the top bar
Where the host offers settings, the top bar SHALL show a gear button in the group of buttons at its right, directly before History, so that the group reads Settings, History, New chat and the title is the first thing in the bar. The button SHALL have the accessible name "Settings", a hover title, and a pressed state that shows whether the page is open. Where the host does not offer settings the button SHALL NOT be shown.

#### Scenario: Position
- **WHEN** the chat opens in the editor
- **THEN** the top bar shows the title first, then Settings, History and New chat together at the right, in that order

#### Scenario: Open state
- **GIVEN** the Settings page is open
- **THEN** the button is shown as pressed and its title says it closes the page

#### Scenario: No settings in this host
- **GIVEN** the host does not offer settings
- **THEN** the top bar shows no Settings button

#### Scenario: Keyboard
- **WHEN** the user tabs through the top bar
- **THEN** the Settings button is reached before History and New chat and can be pressed with Enter or Space

### Requirement: The chat has an icon and is usable at sidebar width
The extension SHALL have an icon in the Activity Bar for the chat and an icon for the Extensions list, and the chat SHALL be usable at the width of a sidebar, about 320 pixels and up: no horizontal scrolling of the page, every control reachable, and long text, paths and code wrapped or scrolled inside their own blocks. At the narrowest width the editor allows for a sidebar, 170 pixels, the top bar, the message box with its Mode, Provider, Model and Send controls, and the Settings page SHALL not overlap, be cut off or need sideways scrolling; controls that do not fit on one line SHALL move to the next line. The Extensions-list icon SHALL be the Mittr logo as a 128 by 128 PNG, and the Activity Bar icon SHALL be its mark as one single-color SVG.

#### Scenario: The Activity Bar icon
- **WHEN** the extension is installed
- **THEN** the Mittr Code icon in the Activity Bar is the Mittr logo mark without the wordmark, and it follows the theme's icon colors

#### Scenario: The Extensions-list icon
- **WHEN** the extension is shown in the Extensions list or on its details page
- **THEN** its icon is the Mittr logo (the mark with the "mittr" wordmark), a 128 by 128 PNG included in the installed package

#### Scenario: A narrow sidebar
- **WHEN** the chat is shown at a width of 320 pixels
- **THEN** the page does not scroll sideways and the top bar, the message box, the mode and model controls, an approval card with a diff, and the history list are all fully usable

#### Scenario: The narrowest sidebar
- **WHEN** the chat is shown at a width of 170 pixels
- **THEN** the top bar buttons, the message box, and its Mode, Provider, Model and Send controls do not overlap each other, nothing is cut off at the right edge, and the page does not scroll sideways

#### Scenario: Send does not sit on the Model field
- **GIVEN** Mode, Provider, Model and Send do not fit on one line
- **THEN** Send is shown on a line of its own below the other controls, and every control can still be reached and used
