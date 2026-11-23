## MODIFIED Requirements

### Requirement: OpenAI-compatible adapter
The OpenAI-compatible adapter SHALL call the chat completions endpoint of a configurable base URL with streaming enabled, sending the system prompt as a leading system message. The credential SHALL be optional so local servers without authentication work, and SHALL be either a fixed value or a function that returns the current value and is asked for on every request. When a request is answered with HTTP 401 and the caller supplies a way to renew the credential, the adapter SHALL ask it once and, if it reports success, send the request once more.

#### Scenario: Request contents with a key
- **WHEN** a request with system "Be brief" and messages "Hi" runs with an API key
- **THEN** the HTTP request goes to the configured base URL's chat completions endpoint with a bearer authorization header, and the body lists a system message "Be brief" before the user message "Hi", with streaming on

#### Scenario: No API key
- **WHEN** the adapter is created without an API key
- **THEN** requests carry no authorization header

#### Scenario: Credential asked for on every request
- **GIVEN** a credential function that returns "t1" and then "t2"
- **WHEN** two requests run
- **THEN** the first carries "t1" and the second carries "t2"

#### Scenario: Renewed after a 401
- **GIVEN** a credential that can be renewed
- **WHEN** a request is answered with HTTP 401 and renewing succeeds
- **THEN** the request is sent once more with the new credential and its reply is used

#### Scenario: Second 401
- **WHEN** the repeated request is also answered with HTTP 401
- **THEN** the adapter fails with category authentication and does not try again

#### Scenario: Renewal refused
- **WHEN** a request is answered with HTTP 401 and renewing reports failure
- **THEN** the adapter fails with category authentication and sends nothing more

#### Scenario: Reply text mapping
- **WHEN** the server streams content deltas "Hel" and "lo" and then its end marker
- **THEN** the adapter yields text "Hel", text "lo", then done

#### Scenario: Server omits the end marker
- **WHEN** the server closes the stream cleanly after the last content delta without an end marker
- **THEN** the adapter yields done and does not fail

### Requirement: Normalized failures
Each adapter SHALL report failures as an error with a category of authentication, rate limit, invalid request, server, network, or unknown, plus a readable message that includes the vendor's own message when one is available. When a response body or a stream frame carries an error code, the adapter SHALL use the code as well as the status to choose the category, and SHALL keep the code on the error so the host can tell cases apart.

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

#### Scenario: Quota code with a status that is not 429
- **WHEN** the service answers with a non-success status and the error code "llm_quota_exhausted"
- **THEN** the adapter fails with category rate limit and the code "llm_quota_exhausted"

#### Scenario: Quota code inside the stream
- **WHEN** a stream frame carries the error code "llm_quota_exhausted"
- **THEN** the adapter fails with category rate limit and the code "llm_quota_exhausted"

#### Scenario: Entitlement code
- **WHEN** the service answers 403 with the error code "desktop_entitlement_required"
- **THEN** the adapter fails with category authentication and that code

### Requirement: API key protection
The adapters SHALL send the credential (an API key or a session token) only in the authentication header, SHALL NOT include it in any error message or log output, and SHALL refuse a base URL from any source that is not HTTPS unless its host is a loopback address. The credential removed from an error SHALL be the one that request used, including a credential that changed during the turn.

#### Scenario: Key not echoed in errors
- **WHEN** a request fails and the vendor response or error text contains the API key
- **THEN** the key does not appear in the reported error

#### Scenario: Token that changed is not echoed
- **GIVEN** a credential function whose value changed between two requests
- **WHEN** the second request fails and the error text contains the second value
- **THEN** that value does not appear in the reported error

#### Scenario: Plain HTTP to a remote host
- **WHEN** an adapter is created with the base URL "http://example.com/v1"
- **THEN** creation fails and no request is sent

#### Scenario: Plain HTTP to localhost
- **WHEN** an adapter is created with the base URL "http://localhost:11434/v1"
- **THEN** creation succeeds

#### Scenario: Insecure URL from the environment
- **WHEN** `OPENAI_BASE_URL` is "http://example.com/v1" and no higher-priority source is set
- **THEN** creation fails and no request is sent

## ADDED Requirements

### Requirement: Cut-off replies are reported
The OpenAI-compatible adapter SHALL tell the caller when the server ends a reply with the finish reason "length", so the host can tell the user the reply was cut. The reply text received SHALL still be yielded, and the stream SHALL still end with one done marker.

#### Scenario: Reply cut at the model's limit
- **WHEN** the server streams text and then a chunk with the finish reason "length"
- **THEN** the adapter yields the text, reports that the reply was cut, and then yields done
