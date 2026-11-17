# local-server Specification

## Purpose
A local HTTP server that puts one chat session behind a browser: an event stream of the controller's messages and a call to send it messages, reachable only from this computer and only with a per-start token, started by `mittr serve`. It carries the same messages as the editor's webview, so a web page can reuse the same UI.

## Requirements

### Requirement: The server is reachable only from this machine
The system SHALL listen only on the IPv4 loopback address and SHALL offer no way to listen on another address. The port SHALL be random unless the user gives one.

#### Scenario: Loopback only
- **WHEN** the server starts
- **THEN** it accepts connections on 127.0.0.1 and on no other address

### Requirement: Every API call needs the token
The system SHALL create a random token each time it starts, keep it only in memory, and require it in an `Authorization: Bearer` header on every API call. It SHALL compare the token in constant time. It SHALL give the user the address with the token in the URL fragment once, and SHALL NOT write the token to any log, file, or response.

#### Scenario: Missing token
- **WHEN** an API call has no Authorization header
- **THEN** it is answered 401 and nothing reaches the controller

#### Scenario: Wrong token
- **WHEN** an API call carries a token that is not the right one
- **THEN** it is answered 401

#### Scenario: Fragment
- **WHEN** the address is shown to the user
- **THEN** the token is in the part after the `#`, which a browser never sends to the server

### Requirement: Repeated wrong tokens lock the API
The system SHALL refuse every API call with 429 for a minute after 10 failed attempts within a minute, including a call with the right token, and the lock SHALL extend while failures continue.

#### Scenario: Guessing
- **GIVEN** 10 calls with wrong tokens
- **WHEN** a call with the right token arrives
- **THEN** it is answered 429 until the lock ends

### Requirement: Other websites cannot use the server
The system SHALL serve a request only when its `Host` is `127.0.0.1` or `localhost` with the server's port, SHALL refuse a request whose `Origin` is present and is not the server's own address (including `null`), and SHALL refuse a request whose `Sec-Fetch-Site` is present and is neither `same-origin` nor `none`, each with 403. It SHALL send no CORS header, answer no preflight, and use no cookies.

#### Scenario: Rebound host name
- **GIVEN** a request whose Host is "evil.example:PORT"
- **WHEN** it arrives
- **THEN** it is answered 403

#### Scenario: Another origin
- **GIVEN** a request with the Origin "https://evil.example"
- **WHEN** it arrives
- **THEN** it is answered 403

#### Scenario: Cross-site fetch
- **GIVEN** a request with Sec-Fetch-Site "cross-site"
- **WHEN** it arrives
- **THEN** it is answered 403

#### Scenario: Preflight
- **WHEN** an OPTIONS request arrives
- **THEN** it is answered 405 with no Access-Control header

### Requirement: Messages are checked before they reach the assistant
The system SHALL accept a message only as JSON in a request with the JSON content type, at most 256 KiB, that the strict message parser accepts, and SHALL answer 415, 413 or 400 otherwise, without repeating the input. An accepted message SHALL be handed to the controller and answered 202 without waiting for the reply to finish.

#### Scenario: Valid message
- **WHEN** a valid send message arrives with the token
- **THEN** it is answered 202 and the reply starts

#### Scenario: Not JSON content
- **WHEN** a message arrives with another content type
- **THEN** it is answered 415

#### Scenario: Too large
- **WHEN** a body is over 256 KiB
- **THEN** it is answered 413

#### Scenario: Unknown message
- **WHEN** the body is JSON that is not a known message
- **THEN** it is answered 400 and nothing reaches the controller

### Requirement: The assistant's messages stream to the browser
The system SHALL send every message the controller produces, in order, to each open event stream as a JSON data line, keep the stream alive with comments, send a fresh snapshot when a stream opens, allow at most 5 streams, and drop a stream that cannot keep up.

#### Scenario: A conversation
- **WHEN** a message is sent
- **THEN** the stream carries the streamed text, the tool events, and the states in the order the controller produced them

#### Scenario: Second client
- **GIVEN** two streams are open
- **WHEN** the controller produces a message
- **THEN** both receive it

#### Scenario: Too many streams
- **GIVEN** 5 streams are open
- **WHEN** another opens
- **THEN** it is answered 429

### Requirement: Approvals work as in the editor
The system SHALL let a request for approval or a question be answered only through a message with the token that names the request open now, as in the editor, and SHALL ignore any other. Text produced by the model SHALL NOT be able to make a request.

#### Scenario: Approve
- **GIVEN** an edit is waiting for approval
- **WHEN** a message with the token approves that request
- **THEN** the edit is made

#### Scenario: Stale request
- **WHEN** a response names a request that is not open
- **THEN** it is ignored

### Requirement: Pages and responses are served safely
The system SHALL serve only a fixed list of files (the page, its script and its style) from the folder it is given, or a built-in page without script, and answer 404 for any other path. Every response SHALL carry no-store, no-sniff, no-referrer, same-origin resource policy and frame-denial headers, and pages SHALL carry a content security policy that allows only the server's own script and style and connections to itself.

#### Scenario: Path outside the list
- **WHEN** a request asks for "/../config.json" or "/index.js.map"
- **THEN** it is answered 404

#### Scenario: Headers
- **WHEN** any response is sent
- **THEN** it has Cache-Control no-store and X-Content-Type-Options nosniff

### Requirement: One session, and the same safeguards as the terminal
The system SHALL run one session per process with the same configuration, environment keys, trust decision and controller as the terminal host: an untrusted folder has no auto-approve, no MCP servers and no saved history. It SHALL NOT include any key or the token in what it sends to the browser.

#### Scenario: Untrusted folder
- **GIVEN** a folder that is not trusted and settings that approve edits
- **WHEN** the assistant asks to edit a file
- **THEN** the request is sent to the browser to be answered

#### Scenario: No secrets
- **WHEN** the browser receives any message
- **THEN** it holds no API key and not the token

### Requirement: Stopping the server stops everything
The system SHALL, on Ctrl-C or a termination signal, stop the listener, end the event streams, stop a running reply, save the conversation when saving applies, and stop every MCP server.

#### Scenario: Termination
- **GIVEN** a reply is running and an MCP server is started
- **WHEN** the server receives SIGTERM
- **THEN** the reply stops, the conversation is saved, the server process is stopped, and the command exits
