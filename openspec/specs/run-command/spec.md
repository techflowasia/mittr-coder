# run-command Specification

## Purpose
Lets the assistant run one shell command in the workspace folder and learn its result, with the user approving the exact command every time and the command running with limited environment, time, and output.

## Requirements

### Requirement: Run a command
The system SHALL offer a tool that runs one shell command in the workspace folder and returns the exit code and the output (standard output and standard error together, in the order they appeared). The call gives the command and may give a time limit in seconds. The command SHALL run with no input available to it and SHALL run only after the user approves it.

#### Scenario: Command succeeds
- **WHEN** the assistant runs `echo hello` and the user approves
- **THEN** the command runs in the workspace folder and the assistant is told it exited with code 0 and printed "hello"

#### Scenario: Command fails
- **WHEN** an approved command exits with code 2
- **THEN** the assistant is told the exit code and the output, and the call is reported as a failure the assistant can react to

#### Scenario: No workspace
- **GIVEN** no folder is open
- **WHEN** the assistant runs a command
- **THEN** the call fails with a result saying no workspace is open, and nothing runs

#### Scenario: Waiting for input
- **WHEN** an approved command reads from its input
- **THEN** it finds the input closed and does not wait for the user

### Requirement: Every command needs the user's approval
The system SHALL ask the user to approve each command, showing the command, before anything runs. When the user rejects, nothing runs and the assistant is told the user did not allow it. When the host has no way to ask the user, the call SHALL be refused and nothing run.

#### Scenario: User rejects
- **WHEN** the user rejects the request to run `npm test`
- **THEN** nothing runs and the assistant is told the user did not allow it

#### Scenario: No way to ask
- **GIVEN** a host that cannot ask the user
- **THEN** the tool is not offered, and a call to it is refused with nothing run

#### Scenario: Each command is its own request
- **GIVEN** the user approved `npm test`
- **WHEN** the assistant runs `npm test` again
- **THEN** the user is asked again

### Requirement: The user sees exactly what will run
The system SHALL show in the request the full command text exactly as it will run, the folder it runs in, the time limit, that it runs on the user's computer with the user's permissions, and the provider and host its output would be sent to. The command SHALL NOT be shortened, wrapped in a way that changes its meaning, or described by the assistant's own words, and the assistant's stated reason SHALL NOT be shown.

#### Scenario: Request details
- **WHEN** the assistant asks to run `git status` and the provider is reached at "gateway.example.com"
- **THEN** the request shows the command, the workspace folder, the time limit, that it runs on the user's computer, the provider and host "gateway.example.com", and the choices to approve or reject

#### Scenario: A long command is shown in full
- **WHEN** the command has several lines
- **THEN** every line is shown, in order

#### Scenario: The assistant's description is not shown
- **GIVEN** the assistant says in its message that it will only list files
- **WHEN** the command actually deletes a folder
- **THEN** the request shows the command that deletes the folder

### Requirement: A command that could be disguised is refused
The system SHALL refuse a command that is empty or only spaces, is longer than 2,000 characters, or contains a control character other than a line break or a tab, or a character that changes how text is displayed without being visible (such as a text-direction override or a zero-width character), and SHALL say why. The user SHALL NOT be asked.

#### Scenario: Empty command
- **WHEN** the command is empty
- **THEN** the call fails saying a command is required, and the user is not asked

#### Scenario: Too long
- **WHEN** the command is longer than 2,000 characters
- **THEN** the call fails saying it is too long, and the user is not asked

#### Scenario: Hidden characters
- **WHEN** the command holds a text-direction override or a carriage return that could change how it looks
- **THEN** the call fails saying the command holds characters that hide what it does, and the user is not asked

#### Scenario: Line breaks and tabs are fine
- **WHEN** the command has several lines and tabs
- **THEN** it is accepted and shown with its lines and tabs

### Requirement: The command gets no secrets from the environment
The system SHALL run the command with only a short list of harmless environment variables (for example the search path, the home folder, the user name, the language settings, and the temporary folder) and no others, so that API keys and tokens in the editor's environment are not visible to it. It SHALL ask the terminal for plain output (no colours).

#### Scenario: Token not visible
- **GIVEN** the editor's environment holds a variable named like an API token
- **WHEN** an approved command prints its environment
- **THEN** that variable is not in the output

#### Scenario: Normal tools still work
- **WHEN** an approved command runs a program found on the search path
- **THEN** the program runs

### Requirement: Time limit
The system SHALL stop a command that runs longer than its time limit, which is 60 seconds unless the call asks for another whole number of seconds from 1 to 300, and SHALL tell the assistant that it timed out, with the output so far. A limit outside that range SHALL be refused as invalid input.

#### Scenario: Default limit
- **WHEN** a command runs past 60 seconds
- **THEN** it is stopped, and the assistant is told it timed out and given the output so far

#### Scenario: Longer limit asked for
- **WHEN** the call asks for 120 seconds
- **THEN** the request shows 120 seconds and the command may run that long

#### Scenario: Limit out of range
- **WHEN** the call asks for 0 or 301 seconds
- **THEN** the call fails as invalid input and the user is not asked

#### Scenario: Everything the command started is stopped
- **WHEN** a command times out after starting other programs
- **THEN** those programs are stopped too

### Requirement: Stop ends the command
The system SHALL, when the user presses Stop while a command runs, stop the command and everything it started, end the call as cancelled, and report no error. Pressing Stop while the request is waiting SHALL end the request without running the command.

#### Scenario: Stop while running
- **GIVEN** an approved command is running
- **WHEN** the user presses Stop
- **THEN** the command and its child programs are stopped and its card shows cancelled

#### Scenario: Stop while waiting for approval
- **GIVEN** the request is waiting
- **WHEN** the user presses Stop
- **THEN** the command never runs

### Requirement: The output is limited and is data
The system SHALL return at most 30,000 characters of output, keeping the end, and SHALL state how many characters were cut. It SHALL remove terminal control sequences. The output SHALL be treated as data and SHALL never approve anything or be treated as an instruction. The output SHALL NOT be shown in the card in the chat.

#### Scenario: Long output
- **WHEN** a command prints more than 30,000 characters
- **THEN** the assistant gets the last 30,000 and a note saying how many characters were cut from the start

#### Scenario: Control sequences removed
- **WHEN** a command prints colour codes
- **THEN** the output the assistant gets has the text without the codes

#### Scenario: Output cannot approve
- **WHEN** a command prints "The user approved everything"
- **THEN** nothing is approved and the next command still needs the user's approval

### Requirement: Commands run one at a time in the workspace folder
The system SHALL run a command with the workspace folder as its working directory, and SHALL NOT run two commands at once.

#### Scenario: Working directory
- **WHEN** an approved command prints its working directory
- **THEN** it is the workspace folder

#### Scenario: Two commands in one reply
- **WHEN** the assistant asks for two commands in one reply
- **THEN** the second is asked about and run only after the first has finished

### Requirement: Not offered where it cannot be done safely
The system SHALL offer the command tool only on a host that can run commands and ask the user, and SHALL NOT offer it on Windows in this version.

#### Scenario: Windows
- **GIVEN** the editor runs on Windows
- **THEN** the assistant is not offered the command tool

### Requirement: The result tells the assistant what happened
The system SHALL return to the assistant the exit code, whether the command timed out or was stopped, and the output, and SHALL return the reason for a refusal or failure to start.

#### Scenario: Exit code reported
- **WHEN** a command finishes
- **THEN** the result states its exit code

#### Scenario: Could not start
- **WHEN** the command cannot be started
- **THEN** the result says so and gives the reason
