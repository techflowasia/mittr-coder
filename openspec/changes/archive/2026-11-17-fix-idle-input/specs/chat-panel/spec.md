## ADDED Requirements

### Requirement: Idle means ready
Once the panel has been told that no reply is running, the system SHALL accept the next message, mode change or undo without dropping it, even if the finished reply's conversation is still being saved. Saves SHALL complete in the order they were requested, so the newest conversation text is what ends up stored.

#### Scenario: A message right after idle
- **WHEN** the panel reports that no reply is running and a message arrives while the previous reply's save is still in progress
- **THEN** the message starts a reply, and both conversations' text is stored in order

#### Scenario: A mode change or undo right after idle
- **WHEN** a mode change or an undo arrives in that same moment
- **THEN** it is applied, not ignored

#### Scenario: A start already in progress
- **WHEN** a second message arrives while the first one is still being started
- **THEN** only one reply starts
