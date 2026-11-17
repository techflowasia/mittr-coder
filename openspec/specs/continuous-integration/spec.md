# continuous-integration Specification

## Purpose
Automatic checks that guard the repository: the type-check, lint, every test suite, the web build and the OpenSpec validation run from a clean checkout on every pull request and every push to develop, read-only and with fixed tool versions, so a broken change is visible before it is merged.

## Requirements

### Requirement: The checks run on every change
The repository SHALL run, automatically from a clean checkout, the type-check, the lint, every test suite (including the editor extension's tests), the build of the web page, and the validation of the OpenSpec specs and changes, on every pull request and on every push to `develop`.

#### Scenario: A pull request
- **WHEN** a pull request is opened or updated
- **THEN** all of those checks run on the changed code and the result is shown on the pull request

#### Scenario: A push to develop
- **WHEN** a commit is pushed to `develop`
- **THEN** the same checks run on it

### Requirement: A failing check fails the run
A run SHALL fail when any one check fails, and SHALL name which one, so that a broken change is visible before it is merged.

#### Scenario: A broken test
- **WHEN** a test fails, a type error exists, or a spec does not validate
- **THEN** the run is red and the failing step is the one for that check

### Requirement: The run is read-only and holds no secrets
A run SHALL have no write access to the repository and no access to secrets, SHALL NOT run the opt-in live tests, and SHALL NOT run code from a pull request with elevated trust.

#### Scenario: Permissions
- **WHEN** a run starts
- **THEN** its token can only read the repository, no provider key is present in its environment, and the live tests do not run

### Requirement: Runs are reproducible
A run SHALL install exactly what the lock file says (failing if it is out of date), and SHALL use fixed versions of Node, the package manager and the OpenSpec tool, so that the same commit gives the same result.

#### Scenario: Out-of-date lock file
- **WHEN** a dependency is added to a package without updating the lock file
- **THEN** the install step fails

### Requirement: A newer push replaces the older run
A run for a pull request SHALL be cancelled when a newer commit is pushed to the same pull request.

#### Scenario: Two quick pushes
- **WHEN** a second commit is pushed while the first one's run is still going
- **THEN** the first run is cancelled and the second completes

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
