# llm-providers Specification

## Purpose

Defines the provider adapters that connect the chat agent to real LLM services (Anthropic and OpenAI-compatible endpoints) and present each vendor's streaming API as one provider-neutral stream with normalized errors.

## Requirements

### Requirement: Provider-neutral text stream
Each adapter SHALL turn the vendor's streaming response into an ordered stream of text chunks that ends with a single done marker, independent of how the vendor splits the data across network reads.

#### Scenario: Text split across reads
- **WHEN** a vendor event arrives split across two network reads, including in the middle of a multi-byte character
- **THEN** the adapter yields the same text as if the event had arrived whole

#### Scenario: Normal completion
- **WHEN** the vendor signals the end of the reply
- **THEN** the adapter yields all text in order and then one done marker

### Requirement: Anthropic adapter
The Anthropic adapter SHALL call the Messages API with streaming enabled, authenticating with the supplied API key, and send the model, the optional system prompt, and the conversation messages. It SHALL always send a maximum output token limit, defaulting to a built-in value when the caller gives none.

#### Scenario: Request contents
- **WHEN** a request with model "m1", system "Be brief", and messages "Hi" runs
- **THEN** the HTTP request goes to the configured base URL's messages endpoint, carries the API key and API version headers, and has a body with model "m1", system "Be brief", the message "Hi", streaming on, and a maximum token limit

#### Scenario: Reply text mapping
- **WHEN** the vendor streams text deltas "Hel" and "lo" and then its end-of-message event
- **THEN** the adapter yields text "Hel", text "lo", then done

#### Scenario: Stream ends early
- **WHEN** the connection ends before the vendor's end-of-message event
- **THEN** the adapter fails with an error instead of reporting a normal completion

### Requirement: OpenAI-compatible adapter
The OpenAI-compatible adapter SHALL call the chat completions endpoint of a configurable base URL with streaming enabled, sending the system prompt as a leading system message. The API key SHALL be optional so local servers without authentication work.

#### Scenario: Request contents with a key
- **WHEN** a request with system "Be brief" and messages "Hi" runs with an API key
- **THEN** the HTTP request goes to the configured base URL's chat completions endpoint with a bearer authorization header, and the body lists a system message "Be brief" before the user message "Hi", with streaming on

#### Scenario: No API key
- **WHEN** the adapter is created without an API key
- **THEN** requests carry no authorization header

#### Scenario: Reply text mapping
- **WHEN** the server streams content deltas "Hel" and "lo" and then its end marker
- **THEN** the adapter yields text "Hel", text "lo", then done

#### Scenario: Server omits the end marker
- **WHEN** the server closes the stream cleanly after the last content delta without an end marker
- **THEN** the adapter yields done and does not fail

### Requirement: Normalized failures
Each adapter SHALL report failures as an error with a category of authentication, rate limit, invalid request, server, network, or unknown, plus a readable message that includes the vendor's own message when one is available.

#### Scenario: Bad credentials
- **WHEN** the service answers with HTTP 401 and an error message
- **THEN** the adapter fails with category authentication and a message containing the service's message

#### Scenario: Rate limited
- **WHEN** the service answers with HTTP 429
- **THEN** the adapter fails with category rate limit

#### Scenario: Network failure
- **WHEN** the request cannot reach the service
- **THEN** the adapter fails with category network

#### Scenario: Error inside the stream
- **WHEN** the service sends an error event after the stream has started
- **THEN** the adapter fails with a categorized error and stops yielding text

### Requirement: Abort stops the request
Each adapter SHALL abort the underlying HTTP request and stop yielding output when the caller's abort signal fires, without reporting an error.

#### Scenario: Abort mid-stream
- **WHEN** the abort signal fires while the response is streaming
- **THEN** the HTTP request is aborted and the stream ends without a failure being raised for the abort

### Requirement: Base URL resolution
Each adapter SHALL resolve its base URL from these sources, first match wins: an explicit value given by the caller, then a value supplied by the host's configuration source, then the vendor's environment variable (`ANTHROPIC_BASE_URL` or `OPENAI_BASE_URL`), then a built-in default. Only the Anthropic adapter has a built-in default.

#### Scenario: Explicit value wins
- **GIVEN** an explicit base URL, a host-supplied value, and an environment variable that all differ
- **WHEN** the adapter is created
- **THEN** requests go to the explicit base URL

#### Scenario: Host configuration used when no explicit value
- **GIVEN** no explicit base URL but a host-supplied value and an environment variable
- **WHEN** the adapter is created
- **THEN** requests go to the host-supplied value

#### Scenario: Environment variable used next
- **GIVEN** no explicit or host-supplied value and `ANTHROPIC_BASE_URL` set
- **WHEN** the Anthropic adapter is created
- **THEN** requests go to the value of `ANTHROPIC_BASE_URL`

#### Scenario: Anthropic falls back to its default
- **WHEN** the Anthropic adapter is created with no value from any source
- **THEN** requests go to Anthropic's public API address

#### Scenario: OpenAI-compatible has no default
- **WHEN** the OpenAI-compatible adapter is created with no value from any source
- **THEN** creation fails with an error that names the sources checked, and no request is sent

#### Scenario: Blank values are skipped
- **GIVEN** a host-supplied value that is empty or only whitespace
- **WHEN** the adapter is created
- **THEN** that source is treated as unset and the next source is used

### Requirement: API key protection
The adapters SHALL send the API key only in the authentication header, SHALL NOT include it in any error message or log output, and SHALL refuse a base URL from any source that is not HTTPS unless its host is a loopback address.

#### Scenario: Key not echoed in errors
- **WHEN** a request fails and the vendor response or error text contains the API key
- **THEN** the key does not appear in the reported error

#### Scenario: Plain HTTP to a remote host
- **WHEN** an adapter is created with the base URL "http://example.com/v1"
- **THEN** creation fails and no request is sent

#### Scenario: Plain HTTP to localhost
- **WHEN** an adapter is created with the base URL "http://localhost:11434/v1"
- **THEN** creation succeeds

#### Scenario: Insecure URL from the environment
- **WHEN** `OPENAI_BASE_URL` is "http://example.com/v1" and no higher-priority source is set
- **THEN** creation fails and no request is sent
