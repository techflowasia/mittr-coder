# Spec Delta

## ADDED Requirements

### Requirement: Tool definitions are sent
Each adapter SHALL, when the request lists tools, offer them to the model in the vendor's format with each tool's name, description, and input description, and SHALL send no tool information when the request lists none, so text-only requests are unchanged.

#### Scenario: Request with tools
- **WHEN** a request offering the tool "read_file" (with a description and an input description) runs
- **THEN** the HTTP body offers that tool to the model in the vendor's format, with the name, description, and input description

#### Scenario: Request without tools
- **WHEN** a request with no tools and no tool history runs
- **THEN** the HTTP body is the same as a text-only request and carries no tool information

### Requirement: Tool calls arrive as complete calls
Each adapter SHALL turn the model's streamed tool calls into complete calls, each with an identifier, a tool name, and its input as structured data, assembled from however many fragments the vendor streams, and SHALL yield them in the order the model made them together with any text, followed by the done marker. A reply that ends because the model asked for tools SHALL count as a normal completion.

#### Scenario: Input streamed in fragments
- **WHEN** the vendor streams a call to "get_weather" whose input arrives as the fragments `{"city":` and `"Bangkok"}`
- **THEN** the adapter yields one call to "get_weather" with the input city "Bangkok", not the fragments

#### Scenario: Text before a call
- **WHEN** the vendor streams the text "Let me check" and then a tool call
- **THEN** the adapter yields the text, then the complete call, then done

#### Scenario: Two calls in one reply
- **WHEN** the vendor streams two tool calls in one reply
- **THEN** the adapter yields two complete calls in the order the model made them, each with its own identifier and input

#### Scenario: Reply ends because tools were requested
- **WHEN** the vendor ends the reply with its "tool use" finish reason
- **THEN** the adapter yields done and does not fail

#### Scenario: Input that is not valid data
- **WHEN** the streamed input of a call cannot be read as structured data, for example because the reply was cut off
- **THEN** the adapter still yields the call, with no usable input, and does not fail the stream, so the agent can tell the model

### Requirement: Tool history is translated
Each adapter SHALL translate the conversation's tool calls and tool results into the vendor's format, matching each result to its call, so a conversation that used tools can be continued. An assistant message with tool calls and no text SHALL be sent without requiring text. A failed tool result SHALL be sent as a result the model can read as a failure.

#### Scenario: Call and result in history
- **GIVEN** a history with a user message, an assistant message that requested "read_file", and the result of that call
- **WHEN** the next request runs
- **THEN** the HTTP body carries the user message, the assistant's request for "read_file", and a result matched to that call, in an order the vendor accepts

#### Scenario: Two calls and two results
- **GIVEN** an assistant message that requested two tools, followed by their two results
- **WHEN** the next request runs
- **THEN** both calls and both results are sent, each result matched to its own call

#### Scenario: Assistant message with no text
- **GIVEN** an assistant message that only requested a tool
- **WHEN** the next request runs
- **THEN** the request is accepted by the vendor's format rules without an empty text part

#### Scenario: Failed result
- **GIVEN** a tool result marked as failed
- **WHEN** the next request runs
- **THEN** the result is sent in a form that tells the model the call failed
