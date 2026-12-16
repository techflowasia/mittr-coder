## ADDED Requirements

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
