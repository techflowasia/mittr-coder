# Spec Delta

## Purpose

Makes clear that the request for suggested prompts goes where the chat goes.

## ADDED Requirements

### Requirement: Side requests use the chat's provider and report the same destination
Any request the host makes to a model besides the turn itself, such as a request for suggested prompts, SHALL go through the same adapter and address as the chat and SHALL NOT use another provider, another address or another credential. The destination the host tells the user about SHALL be the one that adapter reports.

#### Scenario: Same destination
- **GIVEN** the chat uses an OpenAI-compatible adapter at "gateway.example.com"
- **WHEN** a request for suggestions is made
- **THEN** it goes to "gateway.example.com" through that adapter, with the same credential, and no other address is contacted

#### Scenario: Provider changes
- **GIVEN** a suggestion request is running
- **WHEN** the user changes the provider or the model
- **THEN** the request is stopped and its result is dropped
