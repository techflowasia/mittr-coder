# Spec Delta

## MODIFIED Requirements

### Requirement: The chat has an icon and is usable at sidebar width
The extension SHALL have an icon in the Activity Bar for the chat and an icon for the Extensions list, and the chat SHALL be usable at the width of a sidebar, about 320 pixels and up: no horizontal scrolling of the page, every control reachable, and long text, paths and code wrapped or scrolled inside their own blocks. The Extensions-list icon SHALL be the Mittr logo (the mark with the "mittr" wordmark) as a 128 by 128 PNG. The Activity Bar icon SHALL be the mark of the same logo, without the wordmark, as one single-color SVG that takes the theme's icon color.

#### Scenario: The Activity Bar icon
- **WHEN** the extension is installed
- **THEN** the Mittr Code icon in the Activity Bar is the Mittr logo mark, and it follows the theme's icon colors

#### Scenario: The Extensions-list icon
- **WHEN** the extension is shown in the Extensions list or on its details page
- **THEN** its icon is the Mittr logo, a 128 by 128 PNG included in the installed package

#### Scenario: A narrow sidebar
- **WHEN** the chat is shown at a width of 320 pixels
- **THEN** the page does not scroll sideways and the top bar, the message box, the mode and model controls, an approval card with a diff, and the history list are all fully usable
