# Spec Delta

## MODIFIED Requirements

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
