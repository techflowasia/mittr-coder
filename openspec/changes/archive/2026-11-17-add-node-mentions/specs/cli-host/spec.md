## ADDED Requirements

### Requirement: A file can be found by part of its name
`/add` SHALL accept part of a file name. An exact workspace path SHALL be added as before. Otherwise the best matches (at most 8, the same search the editor uses) SHALL be listed with numbers, and `/add` followed by one of those numbers SHALL add that file; a single match SHALL be added at once; no match SHALL be said so and nothing added. Paths shown SHALL be safe for a terminal.

#### Scenario: Several matches
- **GIVEN** files "src/util/math.ts" and "src/math/index.ts"
- **WHEN** the user types `/add math`
- **THEN** both are listed with numbers, and `/add 2` attaches the second to the next message

#### Scenario: One match
- **WHEN** only one file matches
- **THEN** it is attached without a second command

#### Scenario: No match
- **WHEN** nothing matches
- **THEN** a line says so and nothing is attached

#### Scenario: A number with no list
- **WHEN** the user types `/add 3` and no list was shown
- **THEN** it is treated as a name, not a choice
