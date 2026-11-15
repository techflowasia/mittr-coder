# Spec Delta

## ADDED Requirements

### Requirement: Report where data is sent
Each adapter SHALL report the host name of the address it sends requests to (the host, plus the port when it is not the default for the scheme), so the host application can tell the user where text would go. It SHALL NOT include the scheme, a path, a query, credentials, or the API key.

#### Scenario: Anthropic default
- **WHEN** the Anthropic adapter uses its built-in address
- **THEN** it reports "api.anthropic.com"

#### Scenario: Configured address
- **WHEN** an adapter is created with the base URL "https://gateway.example.com/v1"
- **THEN** it reports "gateway.example.com", without the scheme or the path

#### Scenario: Local server with a port
- **WHEN** the OpenAI-compatible adapter uses "http://localhost:11434/v1"
- **THEN** it reports "localhost:11434"

#### Scenario: Nothing sensitive in it
- **WHEN** the base URL contains credentials or a query
- **THEN** the reported value contains neither
