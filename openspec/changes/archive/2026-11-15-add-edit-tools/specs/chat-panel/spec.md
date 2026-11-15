# Spec Delta

## ADDED Requirements

### Requirement: Show the change in the approval card
The system SHALL show the diff of a requested change inside the approval card: removed lines and added lines marked in a way that does not depend on colour alone, with a few unchanged lines around them, the path, and whether the file is edited or created. A cut diff SHALL say how much was left out. The card SHALL follow the editor theme and SHALL keep Reject first and focused.

#### Scenario: Diff in the card
- **WHEN** an approval card for an edit appears
- **THEN** it shows the path, the removed lines marked as removed, the added lines marked as added, and the Approve and Reject buttons with Reject focused

#### Scenario: Marks without colour
- **WHEN** the card is shown in a high-contrast or single-colour theme
- **THEN** added and removed lines are still told apart by a mark at the start of each line

#### Scenario: Cut diff
- **WHEN** the diff was cut for length
- **THEN** the card says how many more lines the change has

#### Scenario: File text is not rendered as markup
- **WHEN** a changed line contains text that looks like HTML or markdown
- **THEN** it is shown as plain text

#### Scenario: Survives hiding the tab
- **GIVEN** an approval card with a diff is waiting
- **WHEN** the user hides the tab and shows it again
- **THEN** the same diff is shown and the request can still be answered
