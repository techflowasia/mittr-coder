# Spec Delta

## ADDED Requirements

### Requirement: Each run starts with an empty conversation
The system SHALL start every `mittr` run, one-shot or interactive, and every `mittr serve` session with an empty conversation, even when saved conversations exist for the folder. It SHALL NOT send an earlier conversation to the model unless the user opens it explicitly. Saving conversations SHALL be unaffected.

#### Scenario: One-shot after an earlier run
- **GIVEN** a trusted folder with saving on, where an earlier run was saved
- **WHEN** the user runs `mittr -p` again
- **THEN** the request sent to the model contains only the new prompt, not the earlier conversation

#### Scenario: Interactive start
- **GIVEN** a trusted folder with saved conversations
- **WHEN** the user starts `mittr` interactively
- **THEN** the session starts empty, nothing earlier is printed, and the first message is sent without the earlier conversations

#### Scenario: An earlier conversation is opened on purpose
- **GIVEN** a trusted folder with saved conversations
- **WHEN** the user opens one with `/history` and `/open`
- **THEN** that conversation is opened and continues
