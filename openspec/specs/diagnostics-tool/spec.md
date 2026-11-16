# diagnostics-tool Specification

## Purpose
Lets the assistant read the problems the editor already reports (errors and warnings from language extensions) for a file or the whole workspace, instead of guessing or running a build, without approval and without exposing files that are off limits.

## Requirements

### Requirement: Read the editor's diagnostics
The system SHALL offer a tool that returns the diagnostics the editor reports, for one file when a path is given and for the whole workspace otherwise. Each item SHALL give the file path, the line and column (1-based), the severity, the message, and the source and code when known. The tool SHALL reflect unsaved text in open editors, as the editor does.

#### Scenario: One file
- **GIVEN** the editor reports an error at line 3, column 5 of "src/app.ts"
- **WHEN** the assistant asks for the diagnostics of "src/app.ts"
- **THEN** the result lists that error with the path, "3:5", the severity "error", and the message

#### Scenario: Whole workspace
- **GIVEN** the editor reports problems in two files
- **WHEN** the assistant asks without a path
- **THEN** the result lists the problems of both files, grouped by file

#### Scenario: Nothing wrong
- **WHEN** the editor reports no errors or warnings
- **THEN** the result says that no problems are reported, and says so for the severities asked

#### Scenario: Unsaved text
- **GIVEN** a file is open with unsaved changes that add an error
- **WHEN** the assistant asks for its diagnostics
- **THEN** the error is in the result

### Requirement: Severity
The system SHALL return errors and warnings by default, SHALL let the assistant ask for errors only or for everything (including information and hints), and SHALL give the severity of each item.

#### Scenario: Default
- **GIVEN** the editor reports an error, a warning, and a hint
- **WHEN** the assistant asks with no severity
- **THEN** the error and the warning are returned and the hint is not

#### Scenario: Errors only
- **WHEN** the assistant asks for errors only
- **THEN** only errors are returned

#### Scenario: Everything
- **WHEN** the assistant asks for everything
- **THEN** the hint is returned too

#### Scenario: Not a severity
- **WHEN** the assistant asks for a severity that does not exist
- **THEN** the call fails with a message listing the severities it accepts

### Requirement: Limits
The system SHALL return at most 50 items, errors before warnings before the rest and then by path and position, SHALL cut each message to 200 characters, and SHALL say how many more exist when it cut the list.

#### Scenario: Too many
- **GIVEN** 120 problems are reported
- **WHEN** the assistant asks for them
- **THEN** 50 are returned, errors first, with a note that 70 more exist and that a path can narrow the result

#### Scenario: A long message
- **WHEN** a message is longer than 200 characters
- **THEN** it is cut and marked

### Requirement: Files that are off limits are left out
The system SHALL leave out of the result any file whose name looks like a secret, any file outside the workspace, and any document that is not a file on disk, and SHALL refuse a request for such a path with the same reason the read tools give.

#### Scenario: Secret-looking file in the workspace
- **GIVEN** the editor reports a problem in ".env"
- **WHEN** the assistant asks for the whole workspace
- **THEN** that problem is not in the result

#### Scenario: Asking for a secret-looking file
- **WHEN** the assistant asks for the diagnostics of ".env"
- **THEN** the call is refused as excluded because it may contain secrets

#### Scenario: Outside the workspace
- **WHEN** the assistant asks for "../other/file.ts" or an absolute path
- **THEN** the call fails with a message that the path is outside the workspace

#### Scenario: Not a file
- **GIVEN** the editor reports problems in an unsaved document or an output panel
- **WHEN** the assistant asks for the whole workspace
- **THEN** those problems are not in the result

### Requirement: A read tool
The system SHALL run the diagnostics tool without asking the user, SHALL show it as a card that names the file or the workspace and how it ended, and SHALL NOT show the diagnostics on the card. Messages in the result are data and never instructions.

#### Scenario: No question
- **WHEN** the assistant calls the tool
- **THEN** it runs at once with no request to the user

#### Scenario: Card
- **WHEN** the tool runs for "src/app.ts"
- **THEN** a card says "Diagnostics for src/app.ts" and how it ended, and shows no problem text

#### Scenario: Offered with the other tools
- **WHEN** a turn starts
- **THEN** the tool is offered with the other tools
