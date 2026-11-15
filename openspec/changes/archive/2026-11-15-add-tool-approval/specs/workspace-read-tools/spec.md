# Spec Delta

## MODIFIED Requirements

### Requirement: Secret-looking files are never read by a tool
The system SHALL NOT read a file whose name indicates secrets (environment files such as `.env`, key and certificate files, using the same rule as the editor context) unless the user approves that specific call. It SHALL ask the user before reading such a file, and SHALL tell the assistant when the user does not allow it. When the host has no way to ask the user, the file SHALL be refused and the assistant told it is excluded because it may contain secrets. This applies regardless of what the assistant says it needs the file for. Searching and listing SHALL still never return the content of such files.

#### Scenario: Environment file
- **WHEN** the assistant reads ".env" or "config/.env.production"
- **THEN** the user is asked first; if the user approves, the call returns the file's text, and if the user rejects, it returns a result saying the user did not allow reading it and the file is not read

#### Scenario: Key file
- **WHEN** the assistant reads "deploy/server.pem" and the user rejects the request
- **THEN** the call returns a result saying the user did not allow it, and the file is not read

#### Scenario: Another secret file needs its own approval
- **GIVEN** the user approved reading ".env"
- **WHEN** the assistant reads "deploy/server.pem"
- **THEN** the user is asked again for that file

#### Scenario: The user is asked before the file is touched
- **WHEN** the assistant reads ".env"
- **THEN** the file is not read until the user has answered

#### Scenario: Secret file open in the editor
- **GIVEN** ".env" is open in an editor with unsaved changes
- **WHEN** the assistant reads ".env" and the user approves
- **THEN** the call returns the text as it appears in the editor; if the user rejects, neither the saved nor the unsaved text is returned

#### Scenario: No way to ask
- **GIVEN** a host that cannot ask the user
- **WHEN** the assistant reads ".env"
- **THEN** the call returns a failed result saying the file is excluded because it may contain secrets, and the file is not read

#### Scenario: Search does not reveal secret text
- **GIVEN** ".env" contains the searched text and the user would approve a read of it
- **WHEN** the assistant searches for the text
- **THEN** no hit from ".env" is returned
