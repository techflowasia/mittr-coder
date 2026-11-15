# Spec Delta

## MODIFIED Requirements

### Requirement: The user sees what they are approving
The system SHALL show, for a request to read a secret-looking file, the full path of the file, the provider and the host name the text would be sent to, and what the user can choose. For a request to change a file, it SHALL show the path, whether the file is edited or created, and the exact change. For a request to run a command, it SHALL show the exact command, the folder it runs in, the time limit, and the provider and host its output would be sent to. The shown details SHALL come from the host's own knowledge of the call, not from text the assistant wrote, and SHALL NOT include the assistant's stated reason.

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

#### Scenario: Command request
- **WHEN** the assistant asks to run `npm test`
- **THEN** the request shows `npm test`, the workspace folder, the time limit, the provider and host the output would go to, and the choices to approve or reject

#### Scenario: The command is the one that runs
- **GIVEN** the assistant says in its message that it will only run a harmless check
- **WHEN** the command it asks for does something else
- **THEN** the request shows the command it asks for, exactly
