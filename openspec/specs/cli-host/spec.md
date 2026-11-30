# cli-host Specification

## Purpose
Defines the command-line host: how the `mittr` command is configured and trusted, how keys are read, what it prints and how it keeps a terminal safe, how it asks the user to approve a request, how a session and a one-shot run behave and end, and where conversations are saved, so that the same assistant runs in a terminal without an editor and without weakening any of the editor's safeguards.

## Requirements

### Requirement: The command-line host runs where it is supported
The system SHALL provide a `mittr` command that runs the assistant in a terminal on macOS and Linux, in the current folder, as an interactive session or as one shot with a prompt. On another system it SHALL say that it is not supported and exit with an error.

#### Scenario: Interactive session
- **WHEN** the user runs `mittr` in a folder
- **THEN** a prompt appears and each line the user types is sent as a message

#### Scenario: One shot
- **WHEN** the user runs `mittr -p "explain this folder"`
- **THEN** the reply is printed and the command exits

#### Scenario: Unknown option
- **WHEN** the user passes an option that does not exist
- **THEN** usage is printed to standard error and the command exits with code 2

### Requirement: Settings come from the user's own file and never from the project
The system SHALL read its settings only from a user-level configuration file and SHALL NOT write it. Values SHALL be checked as the extension checks its settings, and an entry that is not valid SHALL be ignored and named. A file that someone other than the user can write, or that the user does not own, SHALL NOT be used: the command SHALL refuse to start and say how to fix it. Nothing in the project folder SHALL change any setting.

#### Scenario: Missing file
- **GIVEN** no configuration file exists
- **WHEN** the command starts
- **THEN** it uses the defaults and says which setting is missing when one is needed

#### Scenario: Writable by others
- **GIVEN** a configuration file that other users can write
- **WHEN** the command starts
- **THEN** it refuses to start and names the file and the permission problem

#### Scenario: Invalid entry
- **GIVEN** an MCP server entry with no command
- **WHEN** the command starts
- **THEN** the entry is ignored and the user is told

### Requirement: Keys come from the environment only
The system SHALL read an API key only from an environment variable: `ANTHROPIC_API_KEY` for Anthropic, and the variable named in the configuration (`OPENAI_API_KEY` by default) for an OpenAI-compatible server. It SHALL NOT store, write, or print a key, and a missing key SHALL be explained with the variable to set.

#### Scenario: Key present
- **GIVEN** ANTHROPIC_API_KEY is set
- **WHEN** a message is sent with Anthropic selected
- **THEN** the request is made and the key appears in no output

#### Scenario: Key missing
- **GIVEN** no key is set for the selected provider
- **WHEN** a message is sent
- **THEN** nothing is sent and the user is told which variable to set

### Requirement: A folder must be trusted before it can enable more
The system SHALL treat a folder as trusted only when its real path is in the user's list of trusted folders, or for one run when the user passes `--trust`. In a folder that is not trusted it SHALL NOT apply the user's auto-approve settings, start MCP servers, or save conversations. With a terminal it SHALL ask whether to trust an unlisted folder and save a yes. With no terminal and no `--trust` it SHALL run untrusted and say so.

#### Scenario: Listed folder
- **GIVEN** the folder is in the trusted list
- **WHEN** the command starts
- **THEN** auto-approve, MCP servers and history apply as configured

#### Scenario: First run
- **GIVEN** an unlisted folder and a terminal
- **WHEN** the command starts
- **THEN** it asks "Trust this folder?", and a "y" saves it while any other answer runs untrusted

#### Scenario: Trust for one run
- **WHEN** the user passes `--trust`
- **THEN** the folder is trusted for that run and the list is not changed

#### Scenario: Untrusted folder
- **GIVEN** an untrusted folder and auto-approve settings that approve edits
- **WHEN** the assistant asks to edit a file
- **THEN** the user is asked

### Requirement: Everything printed is safe for a terminal
The system SHALL remove terminal escape sequences, control characters other than line break and tab, and text-direction override characters from everything the model, a file, a tool result, an MCP server or a saved conversation can influence before printing it. In an approval or a question it SHALL show anything unprintable as a visible escape instead of dropping it.

#### Scenario: Escape sequence in a reply
- **GIVEN** a reply containing a sequence that sets the window title or writes the clipboard
- **WHEN** it is printed
- **THEN** no escape character reaches the terminal

#### Scenario: Hidden character in a request
- **GIVEN** an approval whose text holds a right-to-left override character
- **WHEN** the request is shown
- **THEN** the character is shown as a visible escape

#### Scenario: Colors
- **GIVEN** NO_COLOR is set or the output is not a terminal
- **WHEN** anything is printed
- **THEN** no color codes are used

### Requirement: The terminal shows what the user is approving and asks safely
The system SHALL show the same details for a request as the editor's card does: the path, the exact change or command and its limit, the MCP server, tool and exact arguments, where the text or result would go, and that a sub-agent is asking. It SHALL ask `Approve? [y/N]`, approve only on y or yes typed by the user, and reject on an empty line, any other answer, end of input, or an interrupted read. Requests SHALL be asked one at a time. Text from the model SHALL never answer a request.

#### Scenario: Approve
- **WHEN** the user types y at an edit request
- **THEN** the edit is made

#### Scenario: Default reject
- **WHEN** the user presses Enter at a request
- **THEN** the request is rejected and nothing runs

#### Scenario: End of input
- **GIVEN** a request is waiting
- **WHEN** input ends
- **THEN** the request is rejected and the session ends

#### Scenario: Question
- **GIVEN** the assistant asks a question with suggestions
- **WHEN** the user types a number
- **THEN** that suggestion is the answer, and an empty line declines

### Requirement: Commands control the session
The system SHALL treat a line that starts with a single slash as a command, and any other line as a message. The commands SHALL be: help, a new chat, the mode, the model, adding and dropping a file, choosing a skill, undo, listing and opening saved conversations, stop, and quit. Undo SHALL list the files first and ask before it acts. A line that starts with two slashes SHALL be sent as a message that starts with one.

#### Scenario: Mode
- **WHEN** the user types `/mode architect`
- **THEN** the next message is sent in Architect mode

#### Scenario: Add a file
- **WHEN** the user types `/add src/app.ts`
- **THEN** the file is attached to the next message if the host accepts it, and a refused file is named with the reason

#### Scenario: Undo
- **GIVEN** the last reply changed a file
- **WHEN** the user types `/undo` and answers y
- **THEN** the file is put back and what was and was not undone is printed

#### Scenario: Unknown command
- **WHEN** the user types `/frobnicate`
- **THEN** it is reported as unknown and nothing is sent

#### Scenario: Skill name is not a command
- **GIVEN** a skill named "openspec-propose" is listed
- **WHEN** the user types `/openspec-propose`
- **THEN** it is reported as an unknown command, the skill is not attached, and nothing is sent

### Requirement: Stop and leaving end things cleanly
The system SHALL stop a running reply when the user presses Ctrl-C, and SHALL leave on Ctrl-D or the quit command. On leaving, and on a termination signal, it SHALL stop any running reply, save the conversation when saving applies, and stop every MCP server, so no process is left behind.

#### Scenario: Ctrl-C during a reply
- **GIVEN** a reply is running
- **WHEN** the user presses Ctrl-C
- **THEN** the reply stops and the prompt returns

#### Scenario: Leaving
- **GIVEN** an MCP server is running
- **WHEN** the user leaves
- **THEN** the server is stopped

### Requirement: One-shot mode is usable in scripts
The system SHALL print the reply text to standard output and everything else to standard error. It SHALL exit with 0 when the reply completed, 1 on an error or an unfinished reply, 2 for bad usage, and 130 after Ctrl-C. When standard input is not a terminal, a request for approval SHALL be rejected and the assistant told that nobody could be asked; only the user's own auto-approve settings in a trusted folder SHALL approve anything. With `-p -` the prompt SHALL be read from standard input.

#### Scenario: Output split
- **WHEN** a one-shot reply uses a tool and then answers
- **THEN** only the answer is on standard output

#### Scenario: No terminal
- **GIVEN** standard input is a pipe and the assistant asks to edit a file
- **WHEN** the request arrives
- **THEN** it is rejected and the file is not changed

#### Scenario: Exit code
- **GIVEN** the provider fails
- **WHEN** the command ends
- **THEN** the exit code is 1

### Requirement: Saved conversations stay private
The system SHALL save conversations only in a trusted folder and only when saving is not turned off, in a per-folder directory under the user's state directory that only the user can read. It SHALL leave the project folder untouched.

#### Scenario: Saved
- **GIVEN** a trusted folder
- **WHEN** a reply ends
- **THEN** the conversation is saved under the state directory with owner-only access

#### Scenario: Project untouched
- **WHEN** a session ends
- **THEN** no file was added to the project folder by saving

### Requirement: The command can start the local server
The system SHALL provide `mittr serve`, which starts the local server for the current folder with the same configuration, environment keys, trusted-folders decision and options (`--trust`, `--mode`, `--provider`, `--model`, `--no-color`) as the terminal session, plus `--port`. It SHALL print the address, with the token in its fragment, once to standard output, and SHALL run until it is stopped.

#### Scenario: Start
- **WHEN** the user runs `mittr serve`
- **THEN** one line with the address and the token is printed and the server runs

#### Scenario: Port
- **WHEN** the user passes `--port 8765`
- **THEN** the server listens on that port, and an invalid port is a usage error with exit code 2

#### Scenario: No other address
- **WHEN** the user passes an option to listen on another address
- **THEN** it is an unknown option and the command exits with code 2

### Requirement: The server serves the web page
`mittr serve` SHALL serve the web page of the web UI when it has been built, and otherwise SHALL say on standard error that the page is not built while the server still runs.

#### Scenario: Built
- **WHEN** the user runs `mittr serve` and opens the printed address in a browser
- **THEN** the chat page loads from the server and connects with the token in the address

#### Scenario: Not built
- **WHEN** the web page has not been built
- **THEN** a line on standard error says so, and the address still serves the built-in notice page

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

### Requirement: A skill can be listed and chosen in the terminal
The `/skill` command SHALL list the workspace's skills, each with its name and its description cut to one line, and attach nothing. `/skill` followed by the name of a listed skill SHALL attach that skill to the next message, and a second `/skill name` before sending SHALL replace the first and say so.

#### Scenario: List
- **GIVEN** the skills "openspec-propose" and "openspec-verify-change"
- **WHEN** the user types `/skill`
- **THEN** both are listed with their descriptions and nothing is attached

#### Scenario: Choose
- **WHEN** the user types `/skill openspec-propose`
- **THEN** the skill is attached to the next message and the terminal says so

#### Scenario: Replace
- **GIVEN** `/skill openspec-propose` was typed
- **WHEN** the user types `/skill openspec-verify-change`
- **THEN** only the second skill is attached and a line says the first was replaced

### Requirement: The terminal reports a skill it cannot attach
A name that is not listed, a skill the host refuses, and an untrusted folder SHALL each be reported with the reason and SHALL attach nothing. Names and descriptions SHALL be safe for a terminal.

#### Scenario: Unknown name
- **WHEN** the user types `/skill nope`
- **THEN** a line says there is no such skill and nothing is attached

#### Scenario: Untrusted folder
- **GIVEN** the folder is not trusted
- **WHEN** the user types `/skill`
- **THEN** a line says skills need a trusted folder and nothing is listed

#### Scenario: Escape characters in a description
- **GIVEN** a skill whose description holds a terminal escape sequence
- **WHEN** the skills are listed
- **THEN** no escape character reaches the terminal

#### Scenario: One shot
- **WHEN** the user runs `mittr -p "add dark mode"`
- **THEN** no skill is attached, because the one-shot mode has no way to choose one

### Requirement: Each run starts with an empty conversation
The system SHALL start every `mittr` run, one-shot or interactive, and every `mittr serve` session with an empty conversation, even when saved conversations exist for the folder. It SHALL NOT send an earlier conversation to the model unless the user opens it explicitly. Saving conversations SHALL be unaffected.

#### Scenario: One-shot after an earlier run
- **GIVEN** a trusted folder with saving on, where an earlier run was saved
- **WHEN** the user runs `mittr -p` again
- **THEN** the request sent to the model contains only the new prompt, not the earlier conversation

#### Scenario: Interactive start
- **GIVEN** a trusted folder with saved conversations
- **WHEN** the user starts `mittr` interactively
- **THEN** the session starts empty, nothing earlier is printed, and the first message is sent without the earlier conversations

#### Scenario: An earlier conversation is opened on purpose
- **GIVEN** a trusted folder with saved conversations
- **WHEN** the user opens one with `/history` and `/open`
- **THEN** that conversation is opened and continues
