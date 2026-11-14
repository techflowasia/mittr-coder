# chat-agent Specification

## Purpose

Defines how the host-agnostic core runs one chat turn over a conversation: it sends the history to an LLM provider, streams the assistant reply to the host as events, lets the assistant use tools and carries their results forward, and ends cleanly on completion, cancellation, failure, or the step limit.

## Requirements

### Requirement: Stream the assistant reply as events
The system SHALL stream the assistant reply for a user message as an ordered series of events: zero or more text deltas, then one completed-message event carrying the full reply, then one done event with reason `completed`. When the assistant uses tools during the turn, each assistant message in the turn SHALL be streamed and completed in the same way, with the tool events between them, and the turn SHALL end with exactly one done event.

#### Scenario: Reply streams in order
- **WHEN** the user sends a message and the provider returns the text "Hel" then "lo"
- **THEN** the host receives two text deltas ("Hel", "lo") sharing one message id, then a completed message whose content is "Hello", then done with reason `completed`

#### Scenario: Empty reply
- **WHEN** the provider finishes without returning any text
- **THEN** the host receives a completed message with empty content and done with reason `completed`

#### Scenario: Reply that uses a tool
- **GIVEN** the assistant says "Let me look", asks for a tool, and after the result answers "Done"
- **WHEN** the user sends a message
- **THEN** the host receives the first message ("Let me look") completed, then the tool events, then the second message ("Done") streamed and completed, and one done event with reason `completed` at the very end

#### Scenario: Message that only asks for a tool
- **GIVEN** the assistant asks for a tool without any text
- **WHEN** the turn runs
- **THEN** no empty message is shown for that step, only the tool events, and the turn continues with the tool result
### Requirement: Maintain conversation history
The system SHALL keep the conversation as an ordered list of user messages, assistant messages (which may carry the tool calls they requested), and tool results, send the full list to the provider on every turn, and append the new user message, the assistant messages, and the tool results when they complete. A conversation MAY be created from an existing list of messages, which then count as earlier turns.

#### Scenario: Second turn includes the first
- **GIVEN** a completed first turn ("Hi" answered by "Hello")
- **WHEN** the user sends "Who are you?"
- **THEN** the provider receives the messages "Hi", "Hello", "Who are you?" in that order

#### Scenario: Conversation created from existing messages
- **GIVEN** a conversation created from the messages "Hi" and "Hello"
- **WHEN** the user sends "Who are you?"
- **THEN** the provider receives "Hi", "Hello", "Who are you?" in that order, and the history afterwards holds all four messages plus the new reply

#### Scenario: Tool calls and results are kept
- **GIVEN** a turn in which the assistant asked for a tool and then answered
- **WHEN** the user sends a follow-up message
- **THEN** the provider receives, in order, the earlier user message, the assistant message with its tool call, the tool result, the final answer, and the follow-up

#### Scenario: Every tool call has a result
- **WHEN** the history is sent to the provider at any time
- **THEN** each tool call in it is followed by a result for that call
### Requirement: Optional system prompt
The system SHALL pass a caller-supplied system prompt and model name to the provider on every turn, and SHALL NOT add a system prompt of its own.

#### Scenario: System prompt supplied
- **WHEN** a turn runs with system prompt "Be brief" and model "m1"
- **THEN** the provider request carries system "Be brief" and model "m1"

#### Scenario: No system prompt
- **WHEN** a turn runs without a system prompt
- **THEN** the provider request carries no system prompt

### Requirement: Cancellation
The system SHALL stop a turn when the caller's abort signal fires, stop requesting further output from the provider, and finish with a done event whose reason is `cancelled` and no error event. Work the turn had already completed (finished steps and their tool results) SHALL stay in the history.

#### Scenario: Cancel mid-reply keeps the partial text
- **GIVEN** a reply that has already streamed "Hel"
- **WHEN** the caller aborts
- **THEN** the host receives a completed message with content "Hel", then done with reason `cancelled`, and the partial reply stays in the history

#### Scenario: Cancel before any text
- **WHEN** the caller aborts before the provider returns any text
- **THEN** the host receives done with reason `cancelled`, and the history is left as it was before the turn

#### Scenario: Cancel after earlier steps completed
- **GIVEN** a turn whose first step asked for a tool and received its result
- **WHEN** the caller aborts before the next reply has any text
- **THEN** the host receives done with reason `cancelled`, and the user message, the tool call, and its result stay in the history
### Requirement: Report provider failure
The system SHALL report a provider failure as one error event with a human-readable message, followed by a done event with reason `error`. The message SHALL NOT contain the API key. Work the turn had already completed SHALL stay in the history.

#### Scenario: Failure before any text
- **WHEN** the provider fails before returning any text
- **THEN** the host receives an error event, then done with reason `error`, and the history is left as it was before the turn

#### Scenario: Failure after partial text
- **GIVEN** a reply that has already streamed "Hel"
- **WHEN** the provider fails
- **THEN** the host receives an error event, then done with reason `error`, and the partial reply "Hel" stays in the history

#### Scenario: Failure after tools ran
- **GIVEN** a turn whose first step asked for a tool and received its result
- **WHEN** the provider fails on the next request
- **THEN** the host receives an error event, then done with reason `error`, and the user message, the tool call, and its result stay in the history
### Requirement: One turn at a time
The system SHALL allow only one turn to run per conversation at a time and SHALL reject a new message while a turn is running, without changing the history.

#### Scenario: Overlapping send
- **GIVEN** a turn that is still streaming
- **WHEN** the user sends another message
- **THEN** the second send is rejected and the running turn and the history are unaffected

### Requirement: Host independence
The system SHALL run a chat turn using only an LLM provider and an event receiver, with no dependency on a specific editor, file system, terminal, or approval mechanism. When tools are used, the system SHALL reach the host only through the capabilities the host supplies to those tools, never through a specific editor or operating system.

#### Scenario: Run with fakes only
- **WHEN** a turn runs with an in-memory fake provider and an in-memory event collector
- **THEN** the turn completes and produces the expected events without any editor or network

#### Scenario: Tools run with fakes only
- **WHEN** a turn that uses the read tools runs with a fake provider and an in-memory fake file system
- **THEN** the tools return the fake file system's content and the turn completes without any editor, disk, or network
