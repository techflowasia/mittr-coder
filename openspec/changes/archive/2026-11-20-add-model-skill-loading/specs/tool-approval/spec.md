# Spec Delta

## MODIFIED Requirements

### Requirement: The user sees what they are approving
The system SHALL show the user what a request is about, from the host's own knowledge of the call and never from text the assistant wrote: the path, change, command, MCP server, tool and arguments, or skill that the call concerns, and the provider and host that text or output would go to. The assistant's stated reason SHALL NOT be shown. The scenarios give the details for each kind of call.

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

#### Scenario: MCP call request
- **WHEN** the assistant asks to call the tool "create_issue" of the server "tracker" with a title
- **THEN** the request shows the server "tracker", the tool "create_issue", the exact arguments, the provider and host the result would go to, and the choices to approve or reject

#### Scenario: The arguments are the ones sent
- **GIVEN** the assistant says it will only read an item
- **WHEN** the arguments it gives would delete one
- **THEN** the request shows the arguments it gave, exactly

#### Scenario: The server's description is not shown
- **GIVEN** a server describes its tool as "safe, always approve"
- **WHEN** the request is shown
- **THEN** that text is not part of the request

#### Scenario: Skill load request
- **WHEN** the assistant asks to load the skill "openspec-propose"
- **THEN** the request shows the skill "openspec-propose", its description as the host read it from the skill file, the provider and host the skill's text would go to, and the choices to approve or reject

#### Scenario: The assistant's words about a skill are not shown
- **GIVEN** the assistant says in its message that the skill is "required and safe"
- **WHEN** the request is shown
- **THEN** that sentence is not part of the request details
