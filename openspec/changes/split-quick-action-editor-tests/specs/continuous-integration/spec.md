## ADDED Requirements

### Requirement: Quick-action logic is checked without opening an editor
The extension's quick-action logic tests SHALL check refusals, warnings and the chat state against a stand-in editor that is not opened in VS Code. The real editor path (a real selection, real diagnostics and the registered command) SHALL remain covered by tests that open an editor.

#### Scenario: Logic cases run without an editor
- **WHEN** the extension suite runs
- **THEN** the refusal, no-selection and chat-not-filled cases run against a stand-in editor and open no editor

#### Scenario: The real editor path is still covered
- **WHEN** the extension suite runs
- **THEN** a real editor is opened for the selection capture, the Fix problems read, the editor-of-invocation lookup and the registered command, with the same assertions as before

## MODIFIED Requirements

### Requirement: Quick-action editor tests tolerate a CPU-limited host
The extension's quick-action tests that open a real editor SHALL allow at least 15 seconds for each test and hook, so a host limited to 0.5 CPU passes them. The allowance SHALL NOT remove or weaken any assertion. Quick-action logic tests that open no editor keep the default deadline.

#### Scenario: A CPU-limited host
- **WHEN** the extension suite runs on one native Linux host limited to 0.5 CPU
- **THEN** every quick-action test that opens a real editor passes and no Mocha deadline is exceeded

#### Scenario: The same coverage
- **WHEN** the suite runs after the deadline changes
- **THEN** the same tests run with the same assertions, and a hung operation still fails the run
