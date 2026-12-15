## MODIFIED Requirements

### Requirement: A missing browser is never skipped silently
Both browser suites SHALL use headless full Chromium matching the project's pinned Playwright revision. Tests SHALL neither download a browser nor fall back to installed Chrome. Unless explicitly skipped locally, missing or unusable Chromium SHALL fail the run with setup instructions. A local skip SHALL print a notice and CI SHALL refuse it.

#### Scenario: Managed browser available
- **WHEN** the matching browser is provisioned without system Chrome
- **THEN** both suites run against the managed executable

#### Scenario: No browser on a developer's machine
- **WHEN** neither managed Chromium nor system Chrome is installed and the developer has not requested a skip
- **THEN** the suite fails and explains how to install the matching browser or explicitly skip locally

#### Scenario: Missing or stale browser cache
- **WHEN** the matching revision is absent even though system Chrome is present
- **THEN** checks fail with the managed browser installation command

#### Scenario: Launch or runtime failure
- **WHEN** the browser cannot start or disconnects before teardown
- **THEN** the run fails with the failure phase and diagnostic guidance without silently restarting the browser

#### Scenario: Disconnect after the last assertion
- **WHEN** the browser disconnects after the last page closes but before the suite requests browser shutdown
- **THEN** the suite SHALL fail even if every test assertion passed

#### Scenario: Normal teardown
- **WHEN** the suite requests browser shutdown and the browser closes normally
- **THEN** the expected disconnect SHALL NOT be reported as a failure

#### Scenario: Explicit developer skip
- **WHEN** a developer sets `MITTR_SKIP_BROWSER=1` for a direct test run outside CI
- **THEN** the run reports that browser coverage was skipped

#### Scenario: Skipping in continuous integration
- **WHEN** the skip setting is present in continuous integration
- **THEN** the run fails instead of skipping

#### Scenario: Local CI without a CI environment variable
- **WHEN** a contributor runs `pnpm run ci:local` with `MITTR_SKIP_BROWSER=1` and no `CI` variable
- **THEN** the command SHALL exit unsuccessfully and identify the forbidden browser skip
