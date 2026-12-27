# mittr-sign-in Specification

## Purpose
Let a person sign in to Mittr from the editor in the browser and use the models their account may use. The capability covers the PKCE sign-in, keeping and renewing the session in secret storage, signing out, sending the token only to the chosen Mittr address, loading the model catalog, and showing gateway failures in plain words. It is available in the editor only.

## Requirements

### Requirement: Browser sign-in with PKCE
The system SHALL start sign-in by opening the system browser at the Mittr desktop start address with an S256 code challenge and a redirect address on the editor's own URI scheme, and SHALL exchange the one-time code that comes back together with the matching verifier. The verifier SHALL exist only in memory. A sign-in that is not completed within ten minutes SHALL be abandoned.

#### Scenario: Successful sign-in
- **WHEN** the user runs "Mittr Code: Sign In" and the browser returns to the editor with a code
- **THEN** the code and the verifier are exchanged and the resulting session is kept in secret storage

#### Scenario: Callback after ten minutes
- **WHEN** the callback arrives more than ten minutes after sign-in started
- **THEN** it is ignored, nothing is exchanged, and the user is told to start again

#### Scenario: Callback without a code or without a pending sign-in
- **WHEN** a callback arrives with no code, or when no sign-in was started in this window
- **THEN** nothing is exchanged and no session changes

#### Scenario: Rejected exchange
- **WHEN** the exchange fails
- **THEN** the user is told that sign-in failed, the same code is never sent again, and no session is stored

#### Scenario: Second sign-in replaces the first attempt
- **GIVEN** a sign-in that has been started and not finished
- **WHEN** the user starts sign-in again
- **THEN** only the newer attempt can be completed

### Requirement: The session stays in secret storage
The system SHALL keep the access token, the refresh token, the expiry and the display name only in the editor's secret storage. It SHALL NOT write any of them to settings, workspace files, logs, the conversation, or the webview, and SHALL NOT send any of them to the webview in part or as a hash.

#### Scenario: Status shown to the webview
- **GIVEN** a signed-in session
- **WHEN** the chat asks for provider status
- **THEN** it learns that the person is signed in and their display name, and no token material

#### Scenario: A token appears in an error
- **WHEN** a failure message contains the access token or the refresh token
- **THEN** it is removed from the message before the message is shown or logged

### Requirement: Refresh before expiry
The system SHALL refresh the session when less than 60 seconds remain before a request is sent, SHALL keep only one refresh in flight per window, and SHALL replace both tokens with the response. Before it refreshes it SHALL take a lock shared by all editor windows and SHALL read the stored session again, so that a session another window has already refreshed is used instead of being refreshed again with an old refresh token.

#### Scenario: Near expiry
- **GIVEN** an access token with 30 seconds left
- **WHEN** a request is about to be sent
- **THEN** the session is refreshed first and the request carries the new token

#### Scenario: Another window already refreshed
- **GIVEN** the stored session is newer than the one this window held
- **WHEN** this window is about to refresh
- **THEN** it uses the stored session and makes no refresh call

#### Scenario: Concurrent requests
- **WHEN** several requests need a token at the same moment
- **THEN** one refresh call is made and all of them use its result

#### Scenario: Network error during refresh
- **WHEN** a refresh fails because the network cannot be reached
- **THEN** the session is kept and the request fails with a network error

#### Scenario: Refresh refused
- **WHEN** a refresh is answered with HTTP 401
- **THEN** the session is removed and the chat shows that sign-in is needed

#### Scenario: Stale lock
- **GIVEN** a lock left behind by a window that has closed
- **WHEN** the lock is older than its timeout
- **THEN** it is taken over and the refresh goes ahead

#### Scenario: Session changed by another window
- **WHEN** another window signs in, signs out or refreshes
- **THEN** this window shows the new state without a restart

#### Scenario: Another window signs out
- **GIVEN** this window has an open chat and a signed-in session
- **WHEN** another editor window signs out
- **THEN** this window observes the latest signed-out session without a restart and removes the signed-out session's account-specific state

#### Scenario: Another window signs in
- **GIVEN** this window has an open chat and no signed-in session
- **WHEN** another editor window completes sign-in
- **THEN** this window observes the signed-in status and display name without a restart, without receiving token material

#### Scenario: Another window refreshes the session
- **GIVEN** this window has an open chat and another editor window refreshes the session
- **WHEN** the stored session changes
- **THEN** this window observes the latest session without a restart and continues to keep token material out of the webview

### Requirement: Sign out
The system SHALL provide the command "Mittr Code: Sign Out" that removes the stored session and any catalog held for it.

#### Scenario: Sign out
- **GIVEN** a signed-in session
- **WHEN** the user runs "Mittr Code: Sign Out"
- **THEN** the session is removed and the chat shows that sign-in is needed

### Requirement: The token goes only to the chosen Mittr address
The system SHALL send a Mittr token only to the address that belongs to the environment chosen in the user's own settings (`prod`, `dev` or `local`), SHALL take that choice from user settings only and never from a workspace, and SHALL NOT let any base URL setting redirect it.

#### Scenario: Workspace setting ignored
- **WHEN** a workspace sets a different environment
- **THEN** the user-level environment is used

#### Scenario: Other providers never get the token
- **GIVEN** a signed-in session
- **WHEN** a message is sent with the Anthropic or OpenAI-compatible provider
- **THEN** no Mittr token is sent to any address

### Requirement: Model catalog
The system SHALL load the models the signed-in person may use from the catalog after sign-in, show each model's label, and send its alias unchanged as the model name. The alias SHALL be treated as opaque.

#### Scenario: Choose a model
- **WHEN** the catalog lists alias "mittr-fast" with label "MITTR Fast"
- **THEN** the picker shows "MITTR Fast" and the request carries the model "mittr-fast"

#### Scenario: Model withdrawn
- **WHEN** a request is refused with the code "agent_not_granted"
- **THEN** the catalog is loaded again and the user is asked to choose a model

#### Scenario: Catalog cannot be loaded
- **WHEN** the catalog request fails
- **THEN** the chat says so, keeps the last known list, and stays usable

#### Scenario: Empty catalog
- **WHEN** the catalog lists no models
- **THEN** the chat says that no model is available to this person

### Requirement: Gateway failures are readable
The system SHALL turn the gateway's error codes into plain messages, SHALL detect them from the response body (and from a frame inside the stream) and not only from the status, and SHALL NOT retry a quota error.

#### Scenario: Not entitled
- **WHEN** the gateway answers 403 with the code "desktop_entitlement_required"
- **THEN** the chat says the person is not allowed to use this model

#### Scenario: Quota used up
- **WHEN** a response, or a frame inside the stream, carries the code "llm_quota_exhausted"
- **THEN** the chat shows a quota message and the request is not sent again

#### Scenario: Output cut off
- **WHEN** a reply ends with the finish reason "length"
- **THEN** the chat shows a neutral notice that the reply was cut and that the user can ask it to continue

#### Scenario: Expired token
- **WHEN** a request is answered with HTTP 401
- **THEN** the session is refreshed and the request is sent once more; if that also fails with 401, the chat shows that sign-in is needed

### Requirement: Sign-in is for the editor only
The system SHALL refuse the `mittr` provider in the terminal host and the local server with a message that sign-in is available in the editor only.

#### Scenario: Terminal option
- **WHEN** the user starts `mittr --provider mittr` or types `/model mittr/mittr-fast`
- **THEN** it is refused with that message and nothing is sent

### Requirement: Identify direct Mittr API requests
For every HTTP method on `/v1/*`, `/desktop/*` and `/auth/desktop/*` called directly by the editor's Mittr integration on its selected prod, dev or local origin, the extension SHALL send exactly one case-insensitive `X-Mittr-Client` field. Its value SHALL be the installed extension manifest `name` and `version` joined by `/`, with no user, device or workspace data. Settings SHALL NOT override it. The field SHALL NOT grant access or replace credentials.

#### Scenario: Installed release changes
- **WHEN** `mittr-coder` is upgraded from `0.12.0` to `0.12.1` and the new extension activates
- **THEN** subsequent catalog and gateway requests carry `mittr-coder/0.12.1` instead of `mittr-coder/0.12.0`

#### Scenario: Authenticate and load models
- **WHEN** the extension opens browser sign-in, exchanges the code, refreshes a token or fetches the catalog
- **THEN** exchange, refresh and catalog requests carry the field and browser navigation and callback URLs receive no client metadata

#### Scenario: Streaming and retries
- **WHEN** chat, condensing or a sub-agent uses the Mittr gateway, including a replay after token renewal
- **THEN** every attempt carries the same client value once, preserving the correct authorization for that attempt, other headers, streaming and cancellation

### Requirement: Confine the client identity to Mittr
The extension SHALL NOT add this field to unrelated requests or transmit it to an origin other than the selected Mittr origin, including through redirects.

#### Scenario: Other destinations
- **WHEN** a third-party provider uses the same API path, or a Mittr URL uses an unrelated path such as `/v10/models`
- **THEN** the extension does not attach the field

#### Scenario: Cross-origin redirect
- **WHEN** a Mittr endpoint redirects to a different origin, including another environment
- **THEN** the redirected destination receives neither client identity nor Mittr credentials

### Requirement: Provider selection persists after restart with active session
When a user has an active Mittr session and restarts or reloads the editor, the provider selection SHALL default to `mittr` if no explicit provider is configured in user or workspace settings.

#### Scenario: Restart with active session and no explicit provider
- **GIVEN** a user has signed in to Mittr and has an active session
- **AND** no provider is explicitly configured in user or workspace settings
- **WHEN** the editor restarts or reloads
- **THEN** the provider defaults to `mittr`
- **AND** the model is restored from the user's last selection or the catalog default

#### Scenario: Restart with active session and explicit provider
- **GIVEN** a user has signed in to Mittr and has an active session
- **AND** the user has explicitly configured `provider: anthropic` in their settings
- **WHEN** the editor restarts or reloads
- **THEN** the provider remains `anthropic` as explicitly configured

#### Scenario: Restart without active session
- **GIVEN** no user has signed in to Mittr or the session has expired
- **AND** no provider is explicitly configured in user or workspace settings
- **WHEN** the editor restarts or reloads
- **THEN** the provider defaults to `anthropic`
