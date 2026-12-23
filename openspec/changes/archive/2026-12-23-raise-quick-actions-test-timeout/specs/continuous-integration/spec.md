## ADDED Requirements

### Requirement: Quick-action editor tests tolerate a CPU-limited host
The extension's quick-action editor tests SHALL allow at least 15 seconds for each of their tests and hooks, so a host limited to 0.5 CPU passes them. The allowance SHALL NOT remove or weaken any assertion.

#### Scenario: A CPU-limited host
- **WHEN** the extension suite runs on one native Linux host limited to 0.5 CPU
- **THEN** every quick-action test passes and no Mocha deadline is exceeded

#### Scenario: The same coverage
- **WHEN** the suite runs after the deadline changes
- **THEN** the same tests run with the same assertions, and a hung operation still fails the run
