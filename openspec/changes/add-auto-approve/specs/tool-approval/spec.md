# Spec Delta

## MODIFIED Requirements

### Requirement: An approval covers one call only
The system SHALL treat every call that needs approval as a new request. There SHALL be no "remember this answer" choice on a request, and approving one call SHALL NOT allow any later call, including a repeat of the same call or a call for another file. The only way a call is approved without a request is a setting that the user made in their own settings, for edits, new files, or listed commands.

#### Scenario: Same file again
- **GIVEN** the user approved reading ".env"
- **WHEN** the assistant asks to read ".env" again
- **THEN** a new request is shown

#### Scenario: Another file
- **GIVEN** the user approved reading ".env"
- **WHEN** the assistant asks to read "deploy/server.pem"
- **THEN** a new request is shown for that file

#### Scenario: Approving a change does not approve the next one
- **GIVEN** the user approved an edit to "src/app.ts" and no auto-approve setting is on
- **WHEN** the assistant edits "src/app.ts" again
- **THEN** a new request is shown
