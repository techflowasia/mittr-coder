## ADDED Requirements

### Requirement: The web page is loaded in a real browser
The checks SHALL open the web page in a real browser engine against a running `mittr serve` with a fake provider, and SHALL verify that it loads without content-policy violations, console errors or any request to another origin, and that the token is removed from the address and the history entry while the page still connects.

#### Scenario: A broken policy or a leftover token
- **WHEN** a change makes the page violate its content policy or leave the token in the address
- **THEN** the browser checks fail and name which behavior broke

### Requirement: The conversation and the file picker are used in the browser
The browser checks SHALL send a message and see the reply stream, SHALL verify that an edit waits for approval in the page and is made only after Approve is clicked, and SHALL verify that the file picker offers files (never an ignored or secret-looking one) and that a chosen file is attached to the next message.

#### Scenario: The approval stops working
- **WHEN** a change makes the approval card disappear or lets an edit happen without a click
- **THEN** the browser checks fail

### Requirement: Failure, storage and color are checked in the browser
The browser checks SHALL verify that a wrong token and a replaced server are explained and not retried, that only the unsent draft is kept in the browser, and that the colors follow the browser's light or dark setting.

#### Scenario: A server replaced under the page
- **WHEN** the server stops and another one with a new token starts on the same port
- **THEN** the page shows the reconnecting notice and then the refusal page, and stops retrying

### Requirement: A missing browser is never skipped silently
When no browser can be found, the browser checks SHALL fail with a message that says how to install one, unless skipping was asked for explicitly; an explicit skip SHALL print a notice and SHALL be refused when running in continuous integration.

#### Scenario: No browser on a developer's machine
- **WHEN** no Chrome is installed and nothing says to skip
- **THEN** the suite fails and tells the developer what to install or which setting skips it

#### Scenario: Skipping in continuous integration
- **WHEN** the skip setting is present in continuous integration
- **THEN** the run fails instead of skipping
