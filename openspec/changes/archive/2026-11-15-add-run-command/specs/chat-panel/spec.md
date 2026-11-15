# Spec Delta

## ADDED Requirements

### Requirement: Show the command in the approval card
The system SHALL show a requested command inside the approval card as plain text in its own block that keeps line breaks and spacing, in full and never shortened, together with the folder it runs in, the time limit, a line saying it runs on the user's computer with the user's permissions, and a line saying where its output is sent. The card SHALL follow the editor theme and SHALL keep Reject first and focused. The card SHALL NOT show the command's output.

#### Scenario: Command in the card
- **WHEN** an approval card for `npm test` appears
- **THEN** it shows the command in a text block, the folder, the time limit, the line that it runs on the user's computer, the provider and host for the output, and the Approve and Reject buttons with Reject focused

#### Scenario: Several lines
- **WHEN** the command has several lines and indented parts
- **THEN** the block shows every line with its indentation

#### Scenario: Markup is plain text
- **WHEN** the command contains text that looks like HTML or markdown
- **THEN** it is shown as plain text and creates no elements

#### Scenario: Long command
- **WHEN** the command is longer than the block is tall
- **THEN** the block scrolls and the whole command can be read

#### Scenario: Survives hiding the tab
- **GIVEN** an approval card for a command is waiting
- **WHEN** the user hides the tab and shows it again
- **THEN** the same command is shown and the request can still be answered

#### Scenario: Output is not shown
- **WHEN** an approved command has run
- **THEN** its tool card shows what ran and how it ended, not its output
