# Spec Delta

## MODIFIED Requirements

### Requirement: Cancellation closes unfinished tool calls
The system SHALL, when the caller cancels during a turn, stop the running tool (or the wait for the user's answer) and any further steps, and SHALL record a cancelled result for every tool call that has no result, so the stored conversation is still accepted by the provider on the next message. The turn SHALL finish with done reason `cancelled` and no error.

#### Scenario: Cancel while a tool runs
- **GIVEN** the assistant asked for "search_files" and it is running
- **WHEN** the caller cancels
- **THEN** the search stops, the call is recorded with a cancelled result, the turn ends with done reason `cancelled`, and the next message is accepted by the provider

#### Scenario: Cancel while a tool ignores the cancel
- **GIVEN** a tool that does not react to the cancel and never finishes
- **WHEN** the caller cancels
- **THEN** the call is recorded with a cancelled result at once, the turn ends with done reason `cancelled`, and the turn does not wait for the tool

#### Scenario: Cancel while waiting for the user
- **GIVEN** a call is waiting for the user's approval or answer
- **WHEN** the caller cancels
- **THEN** the wait ends, the call is recorded with a cancelled result, the turn ends with done reason `cancelled`, and the next message is accepted by the provider

#### Scenario: Cancel between two requested tools
- **GIVEN** the assistant asked for two tools and the first has finished
- **WHEN** the caller cancels
- **THEN** the second call is recorded with a cancelled result without having run

#### Scenario: Cancel while waiting for the provider
- **GIVEN** a tool result was just sent and the next reply has not started
- **WHEN** the caller cancels
- **THEN** the turn ends with done reason `cancelled` and all earlier tool calls keep their results
