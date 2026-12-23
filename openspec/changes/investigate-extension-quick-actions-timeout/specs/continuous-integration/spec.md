## ADDED Requirements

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
