# Spec Delta

## Purpose

Defines the Settings page in the chat. This delta changes where the button that opens the page sits and tightens the narrowest-width requirement from a statement to a checked width.

## MODIFIED Requirements

### Requirement: Open and leave the Settings page
The system SHALL show a Settings button in the top bar of the chat, next to History. Pressing it SHALL show the Settings page in place of the conversation; pressing it again, pressing `Esc`, starting a New chat, or opening History SHALL close the page and show the conversation unchanged. The button SHALL say whether the page is open. The page SHALL stay open when the chat view is hidden and shown again.

#### Scenario: Open and close
- **WHEN** the user presses the Settings button twice
- **THEN** the page is shown, then the conversation they were in is shown unchanged

#### Scenario: Escape
- **GIVEN** the page is open
- **WHEN** the user presses `Esc`
- **THEN** the conversation is shown

#### Scenario: New chat while open
- **GIVEN** the page is open
- **WHEN** the user presses New chat
- **THEN** a new conversation starts and the page is closed

#### Scenario: History while open
- **GIVEN** the page is open
- **WHEN** the user presses History
- **THEN** the page is closed and the list of saved conversations is shown

#### Scenario: Survives hiding the chat view
- **GIVEN** the page is open
- **WHEN** the user hides the chat view and shows it again
- **THEN** the page is still open

### Requirement: Groups in a fixed order
The page SHALL list its settings in five groups, in this order: Account, Model, Permissions, Behavior, Advanced. Each setting SHALL have a short name and one line of help. A search box and a shortcut to each group SHALL stay at the top while the page scrolls. Searching SHALL hide settings that do not match and groups left empty, and SHALL say so when nothing matches. At the narrowest width the editor allows for a sidebar, 170 pixels, every setting, its control and its help SHALL be fully visible: a control that does not fit beside its name SHALL move below it, and nothing SHALL be cut off or need sideways scrolling.

#### Scenario: Order
- **WHEN** the page opens
- **THEN** the groups appear as Account, Model, Permissions, Behavior, Advanced

#### Scenario: Shortcut
- **WHEN** the user presses the shortcut for Permissions
- **THEN** the page scrolls to the Permissions group

#### Scenario: Search
- **WHEN** the user types "steps"
- **THEN** only the matching setting is shown, under its group, and the other groups are hidden

#### Scenario: Nothing matches
- **WHEN** the user types text that matches no setting
- **THEN** the page says that nothing matches

#### Scenario: Sidebar width
- **GIVEN** the chat is as narrow as the editor's sidebar allows, 170 pixels
- **THEN** nothing on the page is cut off, no control overlaps another, and nothing needs sideways scrolling

#### Scenario: A control moves below its name
- **GIVEN** the Sign out button, the Mittr server select, or the Provider and Model controls do not fit beside their names at the current width
- **THEN** they are shown below the name, fully visible and usable
