## ADDED Requirements

### Requirement: The server serves the web page
`mittr serve` SHALL serve the web page of the web UI when it has been built, and otherwise SHALL say on standard error that the page is not built while the server still runs.

#### Scenario: Built
- **WHEN** the user runs `mittr serve` and opens the printed address in a browser
- **THEN** the chat page loads from the server and connects with the token in the address

#### Scenario: Not built
- **WHEN** the web page has not been built
- **THEN** a line on standard error says so, and the address still serves the built-in notice page
