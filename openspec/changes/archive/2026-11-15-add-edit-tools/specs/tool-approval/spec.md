# Spec Delta

## MODIFIED Requirements

### Requirement: A call can need the user's approval
The system SHALL let a tool call declare that it needs the user's approval, and SHALL then ask the user and wait before running it. A call MAY first be checked against the real state of the workspace; when the check fails, the call SHALL end with that failure and the user SHALL NOT be asked. The call runs only after the user approves. When the user rejects, the call SHALL NOT run, the assistant SHALL receive a result saying the user did not allow it, and the turn SHALL continue.

#### Scenario: User approves
- **GIVEN** a call that needs approval
- **WHEN** the user approves the request
- **THEN** the call runs and its result goes back to the assistant

#### Scenario: User rejects
- **GIVEN** a call that needs approval
- **WHEN** the user rejects the request
- **THEN** the call does not run, the assistant receives a result saying the user did not allow it, and the assistant gets another chance to respond

#### Scenario: Calls that need nothing are not held back
- **WHEN** the assistant asks for a tool call that does not need approval
- **THEN** it runs at once with no request to the user

#### Scenario: A check that fails ends the call without asking
- **GIVEN** a call whose check fails, such as an edit whose text is not in the file
- **WHEN** the assistant makes the call
- **THEN** the user is not asked, nothing runs, and the assistant receives the failure

#### Scenario: The check works from the real state
- **WHEN** a call is checked
- **THEN** the check uses the workspace as it is at that moment, so the request shows what would actually happen

### Requirement: The user sees what they are approving
The system SHALL show, for a request to read a secret-looking file, the full path of the file, the provider and the host name the text would be sent to, and what the user can choose. For a request to change a file, it SHALL show the path, whether the file is edited or created, and the exact change. The shown details SHALL come from the host's own knowledge of the call, not from text the assistant wrote, and SHALL NOT include the assistant's stated reason.

#### Scenario: Secret file request
- **GIVEN** the assistant asks to read "config/.env.production" and the provider is reached at "gateway.example.com"
- **WHEN** the request is shown
- **THEN** it shows the path "config/.env.production", the provider and the host "gateway.example.com", and the choices to approve or reject

#### Scenario: The assistant's reason is not shown
- **GIVEN** the assistant writes "I need this to fix a bug" in its message
- **WHEN** the request is shown
- **THEN** that sentence is not part of the request details

#### Scenario: Change request
- **WHEN** the assistant asks to edit "src/app.ts"
- **THEN** the request shows the path, that it is an edit, the lines removed and added, and the choices to approve or reject

#### Scenario: The diff is the host's
- **GIVEN** the assistant says in its message that it will only rename one variable
- **WHEN** the call actually replaces a whole function
- **THEN** the request shows the whole function being replaced
