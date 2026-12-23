# continuous-integration Specification

## Purpose
Local checks that guard the repository: the type-check, lint, every test suite, the web build and the OpenSpec validation run before merge, with results recorded for the tested source. CI runs locally only and does not use GitHub Actions.

## Requirements

### Requirement: The checks run on every change
Contributors SHALL run `pnpm run ci:local` locally before merge, covering the type-check, lint, every test suite (including the editor extension's tests), web build, OpenSpec validation, and CLI packaging and smoke checks. They SHALL record the tested source commit, environment, results and skipped checks on the pull request. CI SHALL NOT require, enable or dispatch GitHub Actions.

#### Scenario: A pull request
- **WHEN** a pull request is opened or updated
- **THEN** the contributor runs the checks locally on the changed code before merge and records the results on the pull request

#### Scenario: No remote checks
- **WHEN** GitHub reports no CI checks for a pull request
- **THEN** merge review uses the recorded local results, and absent results are not treated as passing

### Requirement: A failing check fails the run
A run SHALL fail when any one check fails, and SHALL name which one, so that a broken change is visible before it is merged.

#### Scenario: A broken test
- **WHEN** a test fails, a type error exists, or a spec does not validate
- **THEN** the local command exits unsuccessfully and identifies the failing check

### Requirement: The run is read-only and holds no secrets
A local run SHALL NOT require a GitHub token or provider keys, SHALL NOT run the opt-in live tests, and SHALL NOT run code from a pull request with elevated trust. Build and package outputs MAY be written locally.

#### Scenario: Permissions
- **WHEN** a run starts
- **THEN** no GitHub token or provider key is required, and the live tests do not run

### Requirement: Runs are reproducible
A run SHALL install exactly what the lock file says (failing if it is out of date), and SHALL use fixed versions of Node, the package manager and the OpenSpec tool, so that the same commit gives the same result.

#### Scenario: Out-of-date lock file
- **WHEN** a dependency is added to a package without updating the lock file
- **THEN** the install step fails

### Requirement: Results identify the tested source
Local results SHALL identify the tested source commit and any uncommitted changes. A newer change SHALL require fresh validation of the affected checks before merge.

#### Scenario: Two quick pushes
- **WHEN** a second commit changes the source while the first one's run is still going
- **THEN** the first result is attributed only to its tested source and affected checks are rerun for the newer source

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

### Requirement: The browser setup text states the sandbox limit
The browser setup text for contributors SHALL state that the browser suites run Chromium with Playwright's default of no sandbox, and that a launch with the sandbox enabled was observed to fail on Ubuntu 24.04 under its default AppArmor settings. It SHALL say that setting belongs to the machine's owner, and SHALL NOT tell contributors to relax it.

#### Scenario: A reader sees "No usable sandbox"
- **WHEN** a contributor on Ubuntu 24.04 reads the browser setup text after a launch with the sandbox enabled fails with "No usable sandbox"
- **THEN** the text tells them this comes from the machine's AppArmor setting, which its owner controls, and not from a defect in the browser suites

#### Scenario: The text claims only what was observed
- **WHEN** a reader looks for the distributions and settings the text covers
- **THEN** it names only Ubuntu 24.04 with default AppArmor as observed, and does not say any other distribution or kernel was tested

#### Scenario: No instruction weakens the machine
- **WHEN** the browser setup text is searched for commands that change kernel or AppArmor settings
- **THEN** it contains none and does not advise contributors to turn the restriction off

### Requirement: Quick-action timing diagnostics
Opt-in extension test diagnostics SHALL report monotonic elapsed milliseconds for setup, nested activation, test body, command and teardown by attempt and case. Diagnostics SHALL preserve failures, assertions and timeouts and exclude workspace contents and secrets.

#### Scenario: Timing enabled
- **WHEN** an Explain case runs with timing enabled
- **THEN** timings distinguish direct invocation from registered command dispatch and label already-active extensions

#### Scenario: Timeout
- **WHEN** a test or hook times out
- **THEN** the original failure remains visible and unfinished spans are reported as incomplete

#### Scenario: Normal run
- **WHEN** diagnostics are disabled
- **THEN** no timing records are emitted

#### Scenario: Controlled comparison
- **WHEN** a report compares CPU limits
- **THEN** it identifies the same host and build, verified quotas, throttling counters and all attempts including failures

### Requirement: Quick-action editor tests tolerate a CPU-limited host
The extension's quick-action tests that open a real editor SHALL allow at least 15 seconds for each test and hook, so a host limited to 0.5 CPU passes them. The allowance SHALL NOT remove or weaken any assertion. Quick-action logic tests that open no editor keep the default deadline.

#### Scenario: A CPU-limited host
- **WHEN** the extension suite runs on one native Linux host limited to 0.5 CPU
- **THEN** every quick-action test that opens a real editor passes and no Mocha deadline is exceeded

#### Scenario: The same coverage
- **WHEN** the suite runs after the deadline changes
- **THEN** the same tests run with the same assertions, and a hung operation still fails the run

### Requirement: Quick-action logic is checked without opening an editor
The extension's quick-action logic tests SHALL check refusals, warnings and the chat state against a stand-in editor that is not opened in VS Code. The real editor path (a real selection, real diagnostics and the registered command) SHALL remain covered by tests that open an editor.

#### Scenario: Logic cases run without an editor
- **WHEN** the extension suite runs
- **THEN** the refusal, no-selection and chat-not-filled cases run against a stand-in editor and open no editor

#### Scenario: The real editor path is still covered
- **WHEN** the extension suite runs
- **THEN** a real editor is opened for the selection capture, the Fix problems read, the editor-of-invocation lookup and the registered command, with the same assertions as before
