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
