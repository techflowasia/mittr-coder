## ADDED Requirements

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
